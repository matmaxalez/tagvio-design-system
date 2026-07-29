import { uploadFileChunked } from '../upload';
import { setAccessToken } from '../api';

const mockFetch = jest.fn();
global.fetch = mockFetch as typeof fetch;

function jsonResponse(body: unknown, init: { status?: number; headers?: Record<string, string> } = {}): Response {
  const status = init.status ?? 200;
  const headers = new Headers(init.headers);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers,
    json: jest.fn().mockResolvedValue(body),
    text: jest.fn().mockResolvedValue(JSON.stringify(body)),
  } as unknown as Response;
}

function makeFile(size: number, name = 'video.mp4', lastModified = 1_700_000_000_000): File {
  const bytes = new Uint8Array(size);
  return new File([bytes], name, { type: 'video/mp4', lastModified });
}

function storageKey(file: File): string {
  return `splot_upload:${file.name}:${file.size}:${file.lastModified}`;
}

// ---- Fake XMLHttpRequest -----------------------------------------------------
//
// jsdom's real XHR can't be driven to fire upload.onprogress against a fake network,
// so we replace global.XMLHttpRequest with a controllable fake. Each instance records
// its request (method/url/headers/body) and lets the test script progress/load/error
// events. `FakeXHR.instances` collects every instance created so tests can drive them
// in creation order (this suite issues chunk PUTs sequentially, so that's deterministic).

type RecordedRequest = {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: unknown;
  withCredentials: boolean;
};

class FakeXHR {
  static instances: FakeXHR[] = [];

  method = '';
  url = '';
  headers: Record<string, string> = {};
  withCredentials = false;
  body: unknown;
  status = 0;
  responseText = '';

  upload: { onprogress: ((e: { loaded: number }) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  private responseHeaders: Record<string, string> = {};

  constructor() {
    FakeXHR.instances.push(this);
  }

  open(method: string, url: string): void {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(name: string, value: string): void {
    this.headers[name] = value;
  }

  send(body: unknown): void {
    this.body = body;
  }

  getResponseHeader(name: string): string | null {
    return this.responseHeaders[name.toLowerCase()] ?? null;
  }

  // ---- test-driver helpers ----

  fireProgress(loaded: number): void {
    this.upload.onprogress?.({ loaded });
  }

  resolve(status: number, opts: { body?: string; headers?: Record<string, string> } = {}): void {
    this.status = status;
    this.responseText = opts.body ?? '';
    if (opts.headers) {
      for (const [k, v] of Object.entries(opts.headers)) {
        this.responseHeaders[k.toLowerCase()] = v;
      }
    }
    this.onload?.();
  }

  fail(): void {
    this.onerror?.();
  }

  toRecorded(): RecordedRequest {
    return { method: this.method, url: this.url, headers: this.headers, body: this.body, withCredentials: this.withCredentials };
  }
}

describe('uploadFileChunked', () => {
  beforeEach(() => {
    localStorage.clear();
    mockFetch.mockReset();
    FakeXHR.instances = [];
    (global as any).XMLHttpRequest = FakeXHR;
    setAccessToken('token-init');
  });

  it('fresh file, local mode, 3 chunks: init once, 3 PUTs at 0/1/2, complete once, onProgress reaches 1', async () => {
    const chunkSize = 10;
    const file = makeFile(chunkSize * 3);
    const media = { id: 'm1', originalFilename: file.name } as any;

    mockFetch.mockImplementation((url: unknown, init?: RequestInit) => {
      const u = String(url);
      const method = init?.method ?? 'GET';
      if (u.includes('/media/upload/init') && method === 'POST') {
        return Promise.resolve(
          jsonResponse({ uploadId: 'up-1', mode: 'local', chunkSize, received: [] }),
        );
      }
      if (u.includes('/media/upload/up-1/complete') && method === 'POST') {
        return Promise.resolve(jsonResponse({ media }));
      }
      throw new Error(`Unexpected fetch: ${method} ${u}`);
    });

    const progress: number[] = [];
    const uploadPromise = uploadFileChunked('ws1', file, { onProgress: (f) => progress.push(f) });

    // Drive each chunk PUT (created lazily/sequentially) as it appears.
    for (let i = 0; i < 3; i += 1) {
      await waitForXhr(i + 1);
      const xhr = FakeXHR.instances[i];
      expect(xhr.method).toBe('PUT');
      expect(xhr.url).toContain(`/media/upload/up-1/chunk/${i}`);
      xhr.fireProgress(5);
      xhr.fireProgress(10);
      xhr.resolve(200, { body: JSON.stringify({ received: [i] }) });
    }

    const result = await uploadPromise;
    expect(result).toEqual(media);

    const initCalls = mockFetch.mock.calls.filter(([url]: [unknown]) => String(url).includes('/media/upload/init'));
    expect(initCalls).toHaveLength(1);

    expect(FakeXHR.instances).toHaveLength(3);
    const indices = FakeXHR.instances
      .map((x) => Number(x.url.match(/\/chunk\/(\d+)/)?.[1]))
      .sort((a, b) => a - b);
    expect(indices).toEqual([0, 1, 2]);

    const completeCalls = mockFetch.mock.calls.filter(
      ([url, init]: [unknown, RequestInit?]) => String(url).includes('/complete') && (init?.method ?? 'GET') === 'POST',
    );
    expect(completeCalls).toHaveLength(1);

    // Intermediate fractional progress: not just 0 and 1 — byte-level ticks in between.
    const intermediate = progress.filter((f) => f > 0 && f < 1);
    expect(intermediate.length).toBeGreaterThan(0);
    // Monotonic-ish sanity: values stay within [0,1].
    for (const f of progress) {
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThanOrEqual(1);
    }
    expect(progress[progress.length - 1]).toBe(1);
    expect(localStorage.getItem(storageKey(file))).toBeNull();
  });

  it('local-mode chunk PUT goes through the app API client (carries Authorization + credentials), not a bare fetch', async () => {
    const chunkSize = 10;
    const file = makeFile(chunkSize);
    const media = { id: 'm-auth', originalFilename: file.name } as any;

    mockFetch.mockImplementation((url: unknown, init?: RequestInit) => {
      const u = String(url);
      const method = init?.method ?? 'GET';
      if (u.includes('/media/upload/init') && method === 'POST') {
        return Promise.resolve(
          jsonResponse({ uploadId: 'up-auth', mode: 'local', chunkSize, received: [] }),
        );
      }
      if (u.includes('/media/upload/up-auth/complete') && method === 'POST') {
        return Promise.resolve(jsonResponse({ media }));
      }
      throw new Error(`Unexpected fetch: ${method} ${u}`);
    });

    const uploadPromise = uploadFileChunked('ws1', file);

    await waitForXhr(1);
    const xhr = FakeXHR.instances[0];
    expect(xhr.method).toBe('PUT');
    expect(xhr.url).toContain('/media/upload/up-auth/chunk/0');
    expect(xhr.headers['Authorization']).toBe('Bearer token-init');
    expect(xhr.withCredentials).toBe(true);
    expect(xhr.body).toBeInstanceOf(Blob);
    xhr.resolve(200, { body: JSON.stringify({ received: [0] }) });

    const result = await uploadPromise;
    expect(result).toEqual(media);
  });

  it('resumes from a saved session: getUploadStatus reports [0,1] received, only index 2 is PUT', async () => {
    const chunkSize = 10;
    const file = makeFile(chunkSize * 3);
    localStorage.setItem(storageKey(file), 'up-resume');
    const media = { id: 'm2', originalFilename: file.name } as any;

    mockFetch.mockImplementation((url: unknown, init?: RequestInit) => {
      const u = String(url);
      const method = init?.method ?? 'GET';
      if (u.includes('/media/upload/init')) {
        throw new Error('init should not be called when a resumable session exists');
      }
      if (u.includes('/media/upload/up-resume?') && method === 'GET') {
        return Promise.resolve(
          jsonResponse({
            uploadId: 'up-resume',
            mode: 'local',
            chunkSize,
            totalChunks: 3,
            received: [0, 1],
            status: 'in_progress',
          }),
        );
      }
      if (u.includes('/media/upload/up-resume/complete') && method === 'POST') {
        return Promise.resolve(jsonResponse({ media }));
      }
      throw new Error(`Unexpected fetch: ${method} ${u}`);
    });

    const uploadPromise = uploadFileChunked('ws1', file);

    await waitForXhr(1);
    expect(FakeXHR.instances).toHaveLength(1);
    const xhr = FakeXHR.instances[0];
    expect(xhr.url).toContain('/chunk/2');
    xhr.resolve(200, { body: JSON.stringify({ received: [0, 1, 2] }) });

    const result = await uploadPromise;
    expect(result).toEqual(media);
    expect(FakeXHR.instances).toHaveLength(1);
  });

  it('computes correct chunk count and last-chunk size when file size is not a multiple of chunkSize', async () => {
    const chunkSize = 10;
    const file = makeFile(chunkSize * 2 + 3); // 23 bytes -> chunks of 10, 10, 3
    const media = { id: 'm3', originalFilename: file.name } as any;

    mockFetch.mockImplementation((url: unknown, init?: RequestInit) => {
      const u = String(url);
      const method = init?.method ?? 'GET';
      if (u.includes('/media/upload/init') && method === 'POST') {
        return Promise.resolve(jsonResponse({ uploadId: 'up-3', mode: 'local', chunkSize, received: [] }));
      }
      if (u.includes('/media/upload/up-3/complete') && method === 'POST') {
        return Promise.resolve(jsonResponse({ media }));
      }
      throw new Error(`Unexpected fetch: ${method} ${u}`);
    });

    const uploadPromise = uploadFileChunked('ws1', file);

    const chunkBodySizes: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      await waitForXhr(i + 1);
      const xhr = FakeXHR.instances[i];
      chunkBodySizes.push((xhr.body as Blob).size);
      xhr.resolve(200, { body: JSON.stringify({ received: [i] }) });
    }

    await uploadPromise;

    expect(chunkBodySizes).toHaveLength(3);
    expect(chunkBodySizes[0]).toBe(10);
    expect(chunkBodySizes[1]).toBe(10);
    expect(chunkBodySizes[2]).toBe(3);
  });
});

// Waits (via microtask flushing) until at least `count` FakeXHR instances have
// been created, since chunk PUTs are issued asynchronously/sequentially by the
// code under test.
async function waitForXhr(count: number): Promise<void> {
  for (let i = 0; i < 50; i += 1) {
    if (FakeXHR.instances.length >= count) return;
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
  }
  throw new Error(`Timed out waiting for ${count} XHR instance(s); got ${FakeXHR.instances.length}`);
}
