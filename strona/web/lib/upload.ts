import {
  ApiError,
  completeUpload,
  getUploadPartUrl,
  getUploadStatus,
  initUpload,
  putUploadChunkWithProgress,
  type MediaAsset,
  type UploadMode,
  type UploadPart,
} from './api';

const MAX_CHUNK_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 300;

type UploadFileChunkedOptions = {
  onProgress?: (fraction: number) => void;
};

function sessionStorageKey(file: File): string {
  return `splot_upload:${file.name}:${file.size}:${file.lastModified}`;
}

function loadSavedUploadId(file: File): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(sessionStorageKey(file));
}

function saveUploadId(file: File, uploadId: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(sessionStorageKey(file), uploadId);
}

function clearSavedUploadId(file: File): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(sessionStorageKey(file));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function chunkCount(size: number, chunkSize: number): number {
  return Math.max(1, Math.ceil(size / chunkSize));
}

function sliceChunk(file: File, index: number, chunkSize: number): Blob {
  const start = index * chunkSize;
  const end = Math.min(start + chunkSize, file.size);
  return file.slice(start, end);
}

// Is this a stale-session response? Backend 404s a session that never existed
// or has already terminated (completed/aborted); a 410 signals it expired.
function isStaleSessionStatus(status: number): boolean {
  return status === 404 || status === 410;
}

async function putChunkLocal(
  workspaceId: string,
  uploadId: string,
  index: number,
  blob: Blob,
  onBytes: (loaded: number) => void,
): Promise<void> {
  // Goes through the shared app API client (XHR-based, byte-progress-aware) so a
  // token that expires mid-upload transparently refreshes and retries instead of
  // failing the chunk (and thus the whole upload) after 3 attempts.
  try {
    await putUploadChunkWithProgress(workspaceId, uploadId, index, blob, onBytes);
  } catch (err) {
    if (err instanceof ApiError) {
      throw new StaleOrHttpError(err.status);
    }
    throw err;
  }
}

function putChunkS3(
  workspaceId: string,
  uploadId: string,
  index: number,
  blob: Blob,
  onBytes: (loaded: number) => void,
): Promise<UploadPart> {
  return getUploadPartUrl(workspaceId, uploadId, index).then(
    ({ url }) =>
      new Promise<UploadPart>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', url, true);
        // Presigned URL — must NOT carry the app's Authorization header.
        xhr.upload.onprogress = (e: ProgressEvent) => {
          onBytes(e.loaded);
        };
        xhr.onload = () => {
          if (xhr.status < 200 || xhr.status >= 300) {
            reject(new StaleOrHttpError(xhr.status));
            return;
          }
          const rawEtag = xhr.getResponseHeader('ETag') ?? xhr.getResponseHeader('etag') ?? '';
          const etag = rawEtag.replace(/^"|"$/g, '');
          resolve({ index, etag });
        };
        xhr.onerror = () => reject(new Error('Network error during chunk upload'));
        // Neither a timeout nor a client-side abort fires onload/onerror — without
        // these handlers the promise would never settle and putChunkWithRetry's
        // retry/backoff loop would hang forever on a stalled connection.
        xhr.ontimeout = () => reject(new Error('Timed out during chunk upload'));
        xhr.onabort = () => reject(new Error('Chunk upload aborted'));
        xhr.send(blob);
      }),
  );
}

class StaleOrHttpError extends Error {
  status: number;
  constructor(status: number) {
    super(`Upload chunk request failed with status ${status}`);
    this.status = status;
  }
}

async function putChunkWithRetry(
  mode: UploadMode,
  workspaceId: string,
  uploadId: string,
  index: number,
  blob: Blob,
  onBytes: (loaded: number) => void,
): Promise<UploadPart | undefined> {
  let lastError: unknown;
  for (let attempt = 0; attempt < MAX_CHUNK_RETRIES; attempt += 1) {
    // Reset this chunk's in-flight byte counter on every attempt (including the
    // first) so a retry never double-counts bytes reported by a prior, failed attempt.
    onBytes(0);
    try {
      if (mode === 's3') {
        return await putChunkS3(workspaceId, uploadId, index, blob, onBytes);
      }
      await putChunkLocal(workspaceId, uploadId, index, blob, onBytes);
      return undefined;
    } catch (err) {
      lastError = err;
      if (err instanceof StaleOrHttpError && isStaleSessionStatus(err.status)) {
        // Not retryable — let the caller restart the whole session.
        throw err;
      }
      if (attempt < MAX_CHUNK_RETRIES - 1) {
        await sleep(RETRY_BASE_DELAY_MS * 2 ** attempt);
      }
    }
  }
  throw lastError;
}

type UploadSession = {
  uploadId: string;
  mode: UploadMode;
  chunkSize: number;
  received: Set<number>;
};

async function startOrResumeSession(workspaceId: string, file: File): Promise<UploadSession> {
  const savedUploadId = loadSavedUploadId(file);
  if (savedUploadId) {
    try {
      const status = await getUploadStatus(workspaceId, savedUploadId);
      return {
        uploadId: status.uploadId,
        mode: status.mode,
        chunkSize: status.chunkSize,
        received: new Set(status.received),
      };
    } catch (err) {
      // Stale/expired/unknown session (404/410 or any other failure to resume) —
      // fall through and start a fresh one.
      clearSavedUploadId(file);
    }
  }

  const init = await initUpload(workspaceId, {
    filename: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
  });
  saveUploadId(file, init.uploadId);
  return {
    uploadId: init.uploadId,
    mode: init.mode,
    chunkSize: init.chunkSize,
    received: new Set(init.received),
  };
}

/**
 * Uploads a file to the backend using the resumable chunked-upload protocol.
 *
 * Resumability is keyed off `splot_upload:${filename}:${size}:${lastModified}`
 * in localStorage, which stores the in-progress uploadId. On a fresh call the
 * function checks for a saved id; if present it fetches the session's status
 * (mode/chunkSize/received) and only uploads the missing chunk indices. If the
 * saved session turns out to be gone (404) or expired (410), it clears the
 * saved id and starts over with a fresh `initUpload`.
 *
 * Chunks are uploaded sequentially, each with up to 3 attempts (exponential
 * backoff). In "local" mode chunks are PUT directly to the API; in "s3" mode
 * each chunk is PUT to a presigned URL and its ETag is captured for the
 * final `completeUpload` call.
 *
 * `onProgress` reports smooth byte-level progress — (completed-chunk bytes +
 * in-flight bytes of the chunk currently uploading) / file.size — via
 * `XMLHttpRequest.upload.onprogress`, rather than jumping only once per whole
 * chunk. Already-received (resumed) chunks count as completed bytes up-front.
 */
export async function uploadFileChunked(
  workspaceId: string,
  file: File,
  opts: UploadFileChunkedOptions = {},
): Promise<MediaAsset> {
  const { onProgress } = opts;

  let session = await startOrResumeSession(workspaceId, file);
  const totalChunks = chunkCount(file.size, session.chunkSize);
  const parts: UploadPart[] = [];

  // Byte-level progress: fraction = (bytes from already-completed chunks + bytes
  // in flight for the current chunk) / file.size, clamped to [0,1]. `completedBytes`
  // is a running accumulator (computed once up front for a resumed session, then
  // incremented by each chunk's size as it completes) rather than being recomputed
  // from scratch on every progress tick — the latter is O(n) per tick and O(n^2)
  // overall as the number of received chunks grows.
  let completedBytes = 0;
  for (const idx of session.received) {
    completedBytes += sliceChunk(file, idx, session.chunkSize).size;
  }

  const reportProgress = (inFlightBytes: number) => {
    if (!onProgress) return;
    const fraction = file.size === 0 ? 1 : (completedBytes + inFlightBytes) / file.size;
    onProgress(Math.min(1, Math.max(0, fraction)));
  };

  reportProgress(0);

  let index = 0;
  while (index < totalChunks) {
    if (session.received.has(index)) {
      index += 1;
      continue;
    }

    const blob = sliceChunk(file, index, session.chunkSize);
    try {
      const part = await putChunkWithRetry(
        session.mode,
        workspaceId,
        session.uploadId,
        index,
        blob,
        (loaded) => reportProgress(loaded),
      );
      if (part) parts.push(part);
      session.received.add(index);
      completedBytes += blob.size;
      reportProgress(0);
      index += 1;
    } catch (err) {
      if (err instanceof StaleOrHttpError && isStaleSessionStatus(err.status)) {
        // Session died mid-flight — restart clean and re-drive from scratch.
        clearSavedUploadId(file);
        session = await startOrResumeSession(workspaceId, file);
        parts.length = 0;
        index = 0;
        completedBytes = 0;
        for (const idx of session.received) {
          completedBytes += sliceChunk(file, idx, session.chunkSize).size;
        }
        continue;
      }
      throw err;
    }
  }

  const { media } = await completeUpload(
    workspaceId,
    session.uploadId,
    session.mode === 's3' ? parts.sort((a, b) => a.index - b.index) : undefined,
  );
  clearSavedUploadId(file);
  if (onProgress) onProgress(1);
  return media;
}
