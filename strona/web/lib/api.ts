import { readRuntimeEnv } from './runtime-env';

export type AuthUser = {
  id: string;
  email: string;
  name: string;
};

export type Workspace = {
  id: string;
  name: string;
  slug: string;
  defaultTimezone: string;
  defaultLocale?: string | null;
  role: string;
  isClientWorkspace?: boolean;
  aiModel?: string | null;
  hasOpenRouterKey?: boolean;
  hasApprovalSlackWebhook?: boolean;
  hasApprovalDiscordWebhook?: boolean;
  requireTwoFactorForAdmins?: boolean;
  utmSourceTemplate?: string | null;
  utmMediumTemplate?: string | null;
  utmCampaignTemplate?: string | null;
};

export type WorkspaceWebhook = {
  id: string;
  url: string;
  events: string[];
  active: boolean;
  createdAt: string;
  secret?: string;
};

export type RssFeed = {
  id: string;
  url: string;
  name: string;
  active: boolean;
  lastFetchedAt: string | null;
  importedCount: number;
  createdAt: string;
};

export type WorkspaceMember = {
  id: string;
  role: string;
  status: string;
  user: AuthUser;
};

export type WorkspaceInvitation = {
  id: string;
  email: string;
  role: string;
  status: string;
  expiresAt: string;
  token?: string;
};

export type AuthResponse = {
  user?: AuthUser;
  accessToken?: string;
  refreshToken?: string;
  requiresTwoFactor?: boolean;
  preAuthToken?: string;
};

export type MeResponse = {
  user: AuthUser;
  workspaces: Workspace[];
};

export type WorkspaceMembersResponse = {
  members: WorkspaceMember[];
  invitations: WorkspaceInvitation[];
};

const TOKEN_KEY = 'splot_access_token';

// Error carrying the HTTP status so callers can distinguish a genuine auth failure (401)
// from a transient server error (5xx) or an app-level error (4xx) and react accordingly
// instead of treating every failed request as a reason to log the user out.
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

// True only for a genuine authentication failure (401). Pages should redirect to /login
// for this, but show an inline error for transient 5xx / app-level 4xx — bouncing an
// authenticated user to login because a secondary endpoint had a hiccup is a bug.
export function isAuthError(err: unknown): boolean {
  return err instanceof ApiError && err.status === 401;
}

function getApiUrl(): string {
  const configured = readRuntimeEnv().apiUrl;
  if (configured) {
    return configured;
  }

  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.app.github.dev')) {
    return `${window.location.protocol}//${window.location.host.replace('-3000.', '-4000.')}`;
  }

  return 'http://127.0.0.1:4000';
}

export function endpoint(path: string): string {
  return `${getApiUrl().replace(/\/$/, '')}/api${path}`;
}

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }

  return window.localStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearAccessToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

// Cleans up legacy refresh tokens that older clients stored in localStorage.
// The refresh token is now stored exclusively in an HttpOnly cookie set by the backend.
export function clearRefreshToken(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem('splot_refresh_token');
  }
}

type RefreshOutcome =
  | { status: 'refreshed'; accessToken: string }
  | { status: 'session-dead' } // refresh endpoint returned 401 → session is gone, log out
  | { status: 'transient' }; // 5xx/403/network during refresh → do NOT log out

// Single-flight guard: when several requests 401 concurrently (e.g. the dashboard
// layout fires getMe + getSocialAccounts in parallel after the access token expired),
// they must share ONE /auth/refresh call. The backend rotates the refresh-token cookie
// on every refresh, so firing N parallel refreshes would let the first succeed and the
// rest race against an already-consumed token, get a 401, and log the user out mid-session.
let inflightRefresh: Promise<RefreshOutcome> | null = null;

function refreshSession(): Promise<RefreshOutcome> {
  if (!inflightRefresh) {
    inflightRefresh = (async (): Promise<RefreshOutcome> => {
      try {
        const refreshRes = await fetch(endpoint('/auth/refresh'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          // Refresh token is sent via HttpOnly cookie (splot_rt); body is empty
          body: JSON.stringify({}),
          credentials: 'include',
        });
        if (refreshRes.ok) {
          const data = (await refreshRes.json()) as { accessToken: string };
          setAccessToken(data.accessToken);
          return { status: 'refreshed', accessToken: data.accessToken };
        }
        if (refreshRes.status === 401) {
          return { status: 'session-dead' };
        }
        // 403/5xx on the refresh endpoint = transient server error; don't logout
        return { status: 'transient' };
      } catch (err) {
        // Network error during refresh = transient; don't logout
        console.error('Failed to auto-refresh session:', err);
        return { status: 'transient' };
      } finally {
        inflightRefresh = null;
      }
    })();
  }
  return inflightRefresh;
}

// True for a raw binary body (a chunked-upload PUT sends a Blob slice of the file).
// Such a body must NOT be JSON-typed — the backend reads it as raw bytes (`c.Body()`),
// so we leave Content-Type unset and pass the body through unmodified.
function isBinaryBody(body: RequestInit['body']): boolean {
  if (typeof Blob !== 'undefined' && body instanceof Blob) return true;
  if (typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer) return true;
  return ArrayBuffer.isView(body as ArrayBufferView | null);
}

function isJsonEncodableBody(body: RequestInit['body']): boolean {
  return !(body instanceof FormData) && !isBinaryBody(body);
}

async function request<TResponse>(path: string, options: RequestInit = {}): Promise<TResponse> {
  const token = getAccessToken();
  const headers = new Headers(options.headers);
  if (isJsonEncodableBody(options.body)) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(endpoint(path), {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    if (
      response.status === 401 &&
      typeof window !== 'undefined' &&
      path !== '/auth/refresh' &&
      path !== '/auth/login' &&
      path !== '/auth/2fa/verify'
    ) {
      let appError: Error | null = null;
      let shouldLogout = false;

      const outcome = await refreshSession();
      if (outcome.status === 'refreshed') {
        const retryHeaders = new Headers(options.headers);
        if (isJsonEncodableBody(options.body)) {
          retryHeaders.set('Content-Type', 'application/json');
        }
        retryHeaders.set('Authorization', `Bearer ${outcome.accessToken}`);
        const retryResponse = await fetch(endpoint(path), {
          ...options,
          headers: retryHeaders,
          credentials: 'include',
        });
        // Only redirect to login if the retry itself is 401 (token still rejected after refresh)
        // A 403/500 is an app-level error — don't log the user out for it
        if (retryResponse.status !== 401) {
          if (retryResponse.ok) {
            return parseJsonBody<TResponse>(retryResponse);
          }
          appError = new ApiError(await readErrorMessage(retryResponse), retryResponse.status);
        } else {
          shouldLogout = true;
        }
      } else if (outcome.status === 'session-dead') {
        // Refresh token explicitly rejected — session is dead, logout
        shouldLogout = true;
      }
      // outcome.status === 'transient' → fall through and throw the original error; no logout

      if (appError) throw appError;
      if (shouldLogout) {
        clearAccessToken();
        clearRefreshToken();
        window.location.href = '/login';
      }
    }

    const message = await readErrorMessage(response);
    throw new ApiError(message, response.status);
  }

  return parseJsonBody<TResponse>(response);
}

// Parse a successful response body as JSON, tolerating an empty body (e.g. 204 No Content
// or a zero-length 200). Calling response.json() on an empty body throws "Unexpected end
// of JSON input", which would surface as a spurious error on an action that actually
// succeeded. Returns undefined for an empty body.
async function parseJsonBody<TResponse>(response: Response): Promise<TResponse> {
  if (response.status === 204) {
    return undefined as TResponse;
  }
  const text = await response.text();
  if (!text) {
    return undefined as TResponse;
  }
  return JSON.parse(text) as TResponse;
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string | string[]; error?: string };
    const message = body.message ?? body.error;

    return Array.isArray(message) ? message.join(', ') : message ?? 'Request failed.';
  } catch {
    return 'Request failed.';
  }
}

export async function register(input: { email: string; password: string; name: string }): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function login(input: { email: string; password: string }): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function getMe(): Promise<MeResponse> {
  return request<MeResponse>('/auth/me');
}

// Persists the user's preferred language so outbound emails (password reset,
// invitation, weekly report) are localized. Best-effort: callers ignore errors.
export async function updateMyLocale(locale: string): Promise<void> {
  await request<{ ok: boolean }>('/auth/me/locale', {
    method: 'PATCH',
    body: JSON.stringify({ locale }),
  });
}

export async function createWorkspace(input: {
  name: string;
  defaultTimezone: string;
}): Promise<{ workspace: Workspace }> {
  return request<{ workspace: Workspace }>('/workspaces', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function getWorkspaces(): Promise<{ workspaces: Workspace[] }> {
  return request<{ workspaces: Workspace[] }>('/workspaces');
}

export async function exportWorkspaceTemplate(workspaceId: string): Promise<{ template: Record<string, unknown> }> {
  return request<{ template: Record<string, unknown> }>(`/workspaces/${workspaceId}/export-template`);
}

export async function createWorkspaceFromTemplate(input: {
  name: string;
  template: Record<string, unknown>;
}): Promise<{ workspace: Workspace; note: string }> {
  return request<{ workspace: Workspace; note: string }>('/workspaces/from-template', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export type ManagedWorkspaceStats = {
  postsThisWeek: number;
  pendingApprovals: number;
  scheduledErrors: number;
};

export type ManagedWorkspace = {
  relationId: string;
  clientWorkspaceId: string;
  clientName: string;
  clientSlug: string;
  role: string;
  billingMode: 'per_workspace' | 'pooled';
  createdAt: string;
  stats: ManagedWorkspaceStats;
};

export async function getManagedWorkspaces(agencyWorkspaceId: string): Promise<{ managedWorkspaces: ManagedWorkspace[] }> {
  return request<{ managedWorkspaces: ManagedWorkspace[] }>(`/workspaces/${agencyWorkspaceId}/managed-workspaces`);
}

export async function linkClientWorkspace(agencyWorkspaceId: string, clientWorkspaceId: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/workspaces/${agencyWorkspaceId}/managed-workspaces`, {
    method: 'POST',
    body: JSON.stringify({ clientWorkspaceId }),
  });
}

export async function unlinkClientWorkspace(agencyWorkspaceId: string, clientWorkspaceId: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/workspaces/${agencyWorkspaceId}/managed-workspaces/${clientWorkspaceId}`, {
    method: 'DELETE',
  });
}

export async function updateManagedWorkspaceBillingMode(
  agencyWorkspaceId: string,
  clientWorkspaceId: string,
  billingMode: 'per_workspace' | 'pooled',
): Promise<{ billingMode: string }> {
  return request<{ billingMode: string }>(`/workspaces/${agencyWorkspaceId}/managed-workspaces/${clientWorkspaceId}`, {
    method: 'PATCH',
    body: JSON.stringify({ billingMode }),
  });
}

export async function getWorkspaceMembers(workspaceId: string): Promise<WorkspaceMembersResponse> {
  return request<WorkspaceMembersResponse>(`/workspaces/${workspaceId}/members`);
}

export async function inviteWorkspaceMember(input: {
  workspaceId: string;
  email: string;
  role: string;
}): Promise<{ invitation: WorkspaceInvitation }> {
  return request<{ invitation: WorkspaceInvitation }>(`/workspaces/${input.workspaceId}/invitations`, {
    method: 'POST',
    body: JSON.stringify({
      email: input.email,
      role: input.role,
    }),
  });
}

export async function updateWorkspaceMember(input: {
  workspaceId: string;
  memberId: string;
  role?: string;
  status?: string;
}): Promise<{ member: WorkspaceMember }> {
  return request<{ member: WorkspaceMember }>(`/workspaces/${input.workspaceId}/members/${input.memberId}`, {
    method: 'PATCH',
    body: JSON.stringify({
      role: input.role,
      status: input.status,
    }),
  });
}

export async function removeWorkspaceMember(input: {
  workspaceId: string;
  memberId: string;
}): Promise<{ member: WorkspaceMember }> {
  return request<{ member: WorkspaceMember }>(`/workspaces/${input.workspaceId}/members/${input.memberId}`, {
    method: 'DELETE',
  });
}

export type InvitationPreview = {
  id: string;
  email: string;
  role: string;
  workspaceName: string;
};

export async function previewInvitation(token: string): Promise<InvitationPreview> {
  return request<InvitationPreview>(`/workspaces/invitations/preview?token=${encodeURIComponent(token)}`);
}

export async function acceptInvitation(token: string): Promise<{ workspace: Workspace }> {
  return request<{ workspace: Workspace }>('/workspaces/invitations/accept', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export type SocialAccount = {
  id: string;
  platform: string;
  name: string;
  avatarUrl: string | null;
  profileUrl: string;
  accountType: string;
  status: string;
  lastSyncAt: string | null;
  scopes: string[];
  createdAt: string;
  tokenExpiresAt?: string;
  lastError?: string | null;
  connectedBy?: string;
};

export async function getSocialAccounts(workspaceId: string): Promise<{ accounts: SocialAccount[] }> {
  return request<{ accounts: SocialAccount[] }>(`/social-accounts?workspaceId=${workspaceId}`);
}

export async function getSocialAccountDetails(workspaceId: string, accountId: string): Promise<{ account: SocialAccount }> {
  return request<{ account: SocialAccount }>(`/social-accounts/${accountId}?workspaceId=${workspaceId}`);
}

export type PinterestBoard = { id: string; name: string; privacy?: string };

export async function getPinterestBoards(
  workspaceId: string,
  accountId: string,
): Promise<{ boards: PinterestBoard[] }> {
  return request<{ boards: PinterestBoard[] }>(
    `/social-accounts/${accountId}/pinterest/boards?workspaceId=${workspaceId}`,
  );
}

export async function connectSocialAccount(workspaceId: string, platform: string): Promise<{ url: string }> {
  return request<{ url: string }>(`/social-accounts/connect/${platform}?workspaceId=${workspaceId}`, {
    method: 'POST',
  });
}

export async function disconnectSocialAccount(workspaceId: string, accountId: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/social-accounts/${accountId}?workspaceId=${workspaceId}`, {
    method: 'DELETE',
  });
}

export async function getSocialAccountDiagnostics(workspaceId: string, accountId: string): Promise<any> {
  return request<any>(`/social-accounts/${accountId}/diagnostics?workspaceId=${workspaceId}`);
}

export interface PlatformDiagnostic {
  platform: string;
  mode: 'live' | 'mock';
  captionMaxLength: number;
  connectedAccounts: number;
  accountsNeedingReauth: number;
  totalAccounts: number;
}

export async function getPlatformDiagnostics(workspaceId: string): Promise<PlatformDiagnostic[]> {
  return request<PlatformDiagnostic[]>(`/social-accounts/platforms/diagnostics?workspaceId=${workspaceId}`);
}

export async function reauthorizeSocialAccount(workspaceId: string, accountId: string): Promise<{ url: string }> {
  return request<{ url: string }>(`/social-accounts/${accountId}/reauthorize?workspaceId=${workspaceId}`, {
    method: 'POST',
  });
}

export async function fetchExternalMedia(
  workspaceId: string,
  url: string,
  filename?: string,
): Promise<{ asset: MediaAsset }> {
  return request<{ asset: MediaAsset }>(`/media/fetch-external?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify({ url, filename }),
  });
}


export type MediaAsset = {
  id: string;
  type: string;
  originalFilename: string;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  status: string;
  fileUrl: string;
  thumbnailUrl: string | null;
  altText?: string | null;
  folder?: string | null;
  tags?: string[];
  createdAt: string;
};

export async function getMedia(
  workspaceId: string,
  type?: string,
  search?: string,
  folder?: string,
  tag?: string,
): Promise<{ media: MediaAsset[] }> {
  const params = new URLSearchParams({ workspaceId });
  if (type) params.append('type', type);
  if (search) params.append('search', search);
  if (folder) params.append('folder', folder);
  if (tag) params.append('tag', tag);
  return request<{ media: MediaAsset[] }>(`/media?${params.toString()}`);
}

export async function listMediaFolders(workspaceId: string): Promise<{ folders: string[] }> {
  return request<{ folders: string[] }>(`/media/folders?workspaceId=${workspaceId}`);
}

// updateMediaAsset sets an asset's folder, tags, and/or alt text. Pass folder: ''
// to move the asset back to "unfiled".
export async function updateMediaAsset(
  workspaceId: string,
  id: string,
  patch: { folder?: string; tags?: string[]; altText?: string },
): Promise<{ media: MediaAsset }> {
  return request<{ media: MediaAsset }>(`/media/${id}?workspaceId=${workspaceId}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function getMediaDetails(workspaceId: string, id: string): Promise<{ media: MediaAsset }> {
  return request<{ media: MediaAsset }>(`/media/${id}?workspaceId=${workspaceId}`);
}

export async function deleteMedia(workspaceId: string, id: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/media/${id}?workspaceId=${workspaceId}`, {
    method: 'DELETE',
  });
}

// ---- Chunked / resumable upload ------------------------------------------

export type UploadMode = 'local' | 's3';

export type InitUploadResponse = {
  uploadId: string;
  mode: UploadMode;
  chunkSize: number;
  received: number[];
};

export type UploadStatusResponse = {
  uploadId: string;
  mode: UploadMode;
  chunkSize: number;
  totalChunks: number;
  received: number[];
  status: string;
};

export type UploadPartUrlResponse = {
  url: string;
  expiresIn: number;
};

export type UploadPart = { index: number; etag: string };

export async function initUpload(
  workspaceId: string,
  input: { filename: string; mimeType: string; size: number },
): Promise<InitUploadResponse> {
  return request<InitUploadResponse>(`/media/upload/init?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function getUploadStatus(workspaceId: string, uploadId: string): Promise<UploadStatusResponse> {
  return request<UploadStatusResponse>(`/media/upload/${uploadId}?workspaceId=${workspaceId}`);
}

export async function getUploadPartUrl(
  workspaceId: string,
  uploadId: string,
  index: number,
): Promise<UploadPartUrlResponse> {
  return request<UploadPartUrlResponse>(
    `/media/upload/${uploadId}/part/${index}/url?workspaceId=${workspaceId}`,
  );
}

// LOCAL-mode chunk PUT with byte-level progress, for smooth (not per-chunk) progress
// bars. `fetch` cannot report upload progress, so this uses XMLHttpRequest directly —
// but preserves the same single-flight 401 -> refreshSession() -> retry-once behavior
// that `request()` gives every other authenticated call, so a token expiring mid-upload
// doesn't fail the chunk. `onProgress` is called with cumulative bytes uploaded for THIS
// chunk (reset to 0 on the 401 retry so callers don't double-count).
export function putUploadChunkWithProgress(
  workspaceId: string,
  uploadId: string,
  index: number,
  blob: Blob,
  onProgress: (loaded: number) => void,
): Promise<void> {
  const url = endpoint(`/media/upload/${uploadId}/chunk/${index}?workspaceId=${workspaceId}`);

  function sendOnce(token: string | null): Promise<{ status: number; xhr: XMLHttpRequest }> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', url, true);
      xhr.withCredentials = true;
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }
      xhr.upload.onprogress = (e: ProgressEvent) => {
        onProgress(e.loaded);
      };
      xhr.onload = () => resolve({ status: xhr.status, xhr });
      xhr.onerror = () => reject(new Error('Network error during chunk upload'));
      // Neither a timeout nor a client-side abort fires onload/onerror — without
      // these handlers the promise would never settle and the chunk retry/backoff
      // loop in upload.ts would hang forever on a stalled connection.
      xhr.ontimeout = () => reject(new Error('Timed out during chunk upload'));
      xhr.onabort = () => reject(new Error('Chunk upload aborted'));
      xhr.send(blob);
    });
  }

  return (async () => {
    const first = await sendOnce(getAccessToken());
    if (first.status === 401) {
      const outcome = await refreshSession();
      if (outcome.status === 'refreshed') {
        onProgress(0); // reset: retrying the same chunk from byte 0
        const retry = await sendOnce(outcome.accessToken);
        if (retry.status >= 200 && retry.status < 300) {
          return;
        }
        throw new ApiError(await readErrorMessage(xhrAsResponse(retry.xhr)), retry.status);
      }
      throw new ApiError(await readErrorMessage(xhrAsResponse(first.xhr)), first.status);
    }
    if (first.status < 200 || first.status >= 300) {
      throw new ApiError(await readErrorMessage(xhrAsResponse(first.xhr)), first.status);
    }
  })();
}

// Adapts an XHR's response body into the minimal shape readErrorMessage() needs
// (a `json()` method), so the same error-message parsing logic can be reused.
function xhrAsResponse(xhr: XMLHttpRequest): Response {
  return {
    json: async () => {
      try {
        return JSON.parse(xhr.responseText);
      } catch {
        return {};
      }
    },
  } as unknown as Response;
}

export async function completeUpload(
  workspaceId: string,
  uploadId: string,
  parts?: UploadPart[],
): Promise<{ media: MediaAsset }> {
  return request<{ media: MediaAsset }>(`/media/upload/${uploadId}/complete?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(parts ? { parts } : {}),
  });
}

export async function abortUpload(workspaceId: string, uploadId: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/media/upload/${uploadId}/abort?workspaceId=${workspaceId}`, {
    method: 'POST',
  });
}

export async function createPostFromMedia(workspaceId: string, id: string): Promise<{ content: any }> {
  return request<{ content: any }>(`/media/${id}/create-post?workspaceId=${workspaceId}`, {
    method: 'POST',
  });
}

export type PlatformPostVariant = {
  id: string;
  contentItemId: string;
  socialAccountId: string;
  platform: string;
  postType: string;
  caption: string | null;
  title: string | null;
  description: string | null;
  firstComment?: string | null;
  hashtags: string[];
  thumbnailAssetId: string | null;
  platformSettings: any;
  validationStatus: string;
  validationErrors: string[];
  createdAt: string;
  updatedAt: string;
  socialAccount?: {
    id: string;
    name: string;
    platform: string;
    status?: string;
  };
};

export type ContentItem = {
  id: string;
  workspaceId: string;
  title: string;
  description: string | null;
  contentType: string;
  status: string;
  primaryMediaAssetId: string | null;
  tags: string[];
  createdBy: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  primaryMediaAsset?: MediaAsset | null;
  variants: PlatformPostVariant[];
  creator?: AuthUser;
  approvals?: PostApproval[];
  labels?: ContentLabel[];
};

export type ContentLabel = {
  id: string;
  name: string;
  color: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ContentNote = {
  id: string;
  contentItemId: string;
  body: string;
  author?: AuthUser;
  createdAt: string;
  updatedAt: string;
};

export type PostApproval = {
  id: string;
  contentItemId: string;
  reviewerId: string | null;
  status: 'approved' | 'rejected' | 'commented';
  comment: string | null;
  createdAt: string;
  approvalType?: 'manager' | 'client' | 'client_comment';
  clientName?: string | null;
  reviewer?: AuthUser | null;
};

export async function getContentItems(workspaceId: string, labelId?: string): Promise<{ content: ContentItem[] }> {
  const params = new URLSearchParams({ workspaceId });
  if (labelId) params.append('labelId', labelId);
  return request<{ content: ContentItem[] }>(`/content?${params.toString()}`);
}

// ── content labels (pillars) ──────────────────────────────────────────────
export async function listContentLabels(workspaceId: string): Promise<{ labels: ContentLabel[] }> {
  return request<{ labels: ContentLabel[] }>(`/content/labels?workspaceId=${workspaceId}`);
}

export async function createContentLabel(
  workspaceId: string,
  input: { name: string; color?: string },
): Promise<{ label: ContentLabel }> {
  return request(`/content/labels?workspaceId=${workspaceId}`, { method: 'POST', body: JSON.stringify(input) });
}

export async function updateContentLabel(
  workspaceId: string,
  labelId: string,
  input: { name?: string; color?: string },
): Promise<{ label: ContentLabel }> {
  return request(`/content/labels/${labelId}?workspaceId=${workspaceId}`, { method: 'PATCH', body: JSON.stringify(input) });
}

export async function deleteContentLabel(workspaceId: string, labelId: string): Promise<{ success: boolean }> {
  return request(`/content/labels/${labelId}?workspaceId=${workspaceId}`, { method: 'DELETE' });
}

// setContentItemLabels replaces a content item's labels with the given set.
export async function setContentItemLabels(
  workspaceId: string,
  contentId: string,
  labelIds: string[],
): Promise<{ labels: ContentLabel[] }> {
  return request(`/content/${contentId}/labels?workspaceId=${workspaceId}`, { method: 'PUT', body: JSON.stringify({ labelIds }) });
}

// ── internal notes ────────────────────────────────────────────────────────
export async function listContentNotes(workspaceId: string, contentId: string): Promise<{ notes: ContentNote[] }> {
  return request<{ notes: ContentNote[] }>(`/content/${contentId}/notes?workspaceId=${workspaceId}`);
}

export async function createContentNote(
  workspaceId: string,
  contentId: string,
  body: string,
): Promise<{ note: ContentNote }> {
  return request(`/content/${contentId}/notes?workspaceId=${workspaceId}`, { method: 'POST', body: JSON.stringify({ body }) });
}

export async function deleteContentNote(workspaceId: string, contentId: string, noteId: string): Promise<{ success: boolean }> {
  return request(`/content/${contentId}/notes/${noteId}?workspaceId=${workspaceId}`, { method: 'DELETE' });
}

export async function createContentItem(
  workspaceId: string,
  input: {
    title: string;
    description?: string;
    contentType: string;
    primaryMediaAssetId?: string;
    tags?: string[];
    labelIds?: string[];
  }
): Promise<{ content: ContentItem }> {
  return request<{ content: ContentItem }>(`/content?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export type ComposeVariantInput = {
  socialAccountId: string;
  platform: string;
  postType: string;
  title?: string;
  description?: string;
  caption?: string;
  firstComment?: string;
  hashtags?: string[];
  platformSettings?: Record<string, any>;
};

export type ComposeDispatchResult = {
  variantId: string;
  status: 'scheduled' | 'skipped';
  scheduledAt?: string;
  reason?: string;
};

export async function composeContent(
  workspaceId: string,
  dto: {
    title: string;
    description?: string;
    contentType: string;
    primaryMediaAssetId?: string;
    tags?: string[];
    variants: ComposeVariantInput[];
    action: 'draft' | 'now' | 'schedule' | 'queue';
    scheduledAt?: string;
    timezone?: string;
    repost?: { intervalDays: number; maxRuns?: number | null } | null;
  }
): Promise<{ content: ContentItem; dispatched: ComposeDispatchResult[] }> {
  return request(`/content/compose?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(dto),
  });
}

export type PostTemplate = {
  id: string;
  workspaceId: string;
  name: string;
  contentType: string;
  title: string | null;
  description: string | null;
  caption: string | null;
  hashtags: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type PostTemplateInput = {
  name: string;
  contentType: string;
  title?: string;
  description?: string;
  caption?: string;
  hashtags?: string[];
};

export async function getTemplates(workspaceId: string): Promise<{ templates: PostTemplate[] }> {
  return request(`/templates?workspaceId=${workspaceId}`);
}

export async function createTemplate(workspaceId: string, input: PostTemplateInput): Promise<{ template: PostTemplate }> {
  return request(`/templates?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function deleteTemplate(workspaceId: string, id: string): Promise<{ success: boolean }> {
  return request(`/templates/${id}?workspaceId=${workspaceId}`, {
    method: 'DELETE',
  });
}

export async function getContentItemDetails(workspaceId: string, id: string): Promise<{ content: ContentItem }> {
  return request<{ content: ContentItem }>(`/content/${id}?workspaceId=${workspaceId}`);
}

export async function getPendingApprovals(workspaceId: string): Promise<{ content: ContentItem[] }> {
  return request<{ content: ContentItem[] }>(`/content/approvals/pending?workspaceId=${workspaceId}`);
}

export async function sendContentForApproval(workspaceId: string, id: string): Promise<{ content: ContentItem }> {
  return request<{ content: ContentItem }>(`/content/${id}/send-approval?workspaceId=${workspaceId}`, {
    method: 'POST',
  });
}

export async function approveContent(
  workspaceId: string,
  id: string,
  comment?: string,
): Promise<{ content: ContentItem }> {
  return request<{ content: ContentItem }>(`/content/${id}/approve?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify({ comment }),
  });
}

export async function rejectContent(
  workspaceId: string,
  id: string,
  comment?: string,
): Promise<{ content: ContentItem }> {
  return request<{ content: ContentItem }>(`/content/${id}/reject?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify({ comment }),
  });
}

export async function updateContentItem(
  workspaceId: string,
  id: string,
  input: {
    title?: string;
    description?: string;
    contentType?: string;
    primaryMediaAssetId?: string;
    tags?: string[];
    labelIds?: string[];
    status?: string;
  }
): Promise<{ content: ContentItem }> {
  return request<{ content: ContentItem }>(`/content/${id}?workspaceId=${workspaceId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteContentItem(workspaceId: string, id: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/content/${id}?workspaceId=${workspaceId}`, {
    method: 'DELETE',
  });
}

// duplicateContentItem clones a content item and its variants into a fresh draft.
export async function duplicateContentItem(workspaceId: string, id: string): Promise<{ content: unknown }> {
  return request<{ content: unknown }>(`/content/${id}/duplicate?workspaceId=${workspaceId}`, {
    method: 'POST',
  });
}

export async function moveContentItem(
  workspaceId: string,
  id: string,
  targetWorkspaceId: string,
): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/content/${id}/move?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify({ targetWorkspaceId }),
  });
}

export async function createPlatformVariant(
  workspaceId: string,
  contentItemId: string,
  input: {
    socialAccountId: string;
    platform: string;
    postType: string;
    title?: string;
    description?: string;
    caption?: string;
    hashtags?: string[];
    platformSettings?: any;
  }
): Promise<{ variant: PlatformPostVariant }> {
  return request<{ variant: PlatformPostVariant }>(`/content/${contentItemId}/variants?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updatePlatformVariant(
  workspaceId: string,
  contentItemId: string,
  variantId: string,
  input: {
    title?: string;
    description?: string;
    caption?: string;
    hashtags?: string[];
    platformSettings?: any;
  }
): Promise<{ variant: PlatformPostVariant }> {
  return request<{ variant: PlatformPostVariant }>(
    `/content/${contentItemId}/variants/${variantId}?workspaceId=${workspaceId}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    }
  );
}

export async function deletePlatformVariant(
  workspaceId: string,
  contentItemId: string,
  variantId: string
): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(
    `/content/${contentItemId}/variants/${variantId}?workspaceId=${workspaceId}`,
    {
      method: 'DELETE',
    }
  );
}

export async function validateContentItem(
  workspaceId: string,
  id: string
): Promise<{ isValid: boolean; errors: { variantId?: string; field?: string; message: string }[] }> {
  return request<{ isValid: boolean; errors: { variantId?: string; field?: string; message: string }[] }>(
    `/content/${id}/validate?workspaceId=${workspaceId}`,
    {
      method: 'POST',
    }
  );
}

export type ContentSuggestions = {
  title: string;
  description: string;
  caption: string;
  hashtags: string[];
};

export type BrandVoice = {
  id: string;
  workspaceId: string;
  name: string;
  toneDescription: string;
  targetAudience: string;
  forbiddenWords: string[];
  examplePosts: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type BrandVoiceInput = {
  name: string;
  toneDescription: string;
  targetAudience: string;
  forbiddenWords?: string[];
  examplePosts?: string[];
  active?: boolean;
};

export async function generateContentSuggestions(
  workspaceId: string,
  input: {
    title?: string;
    description?: string;
    platform?: string;
    contentType?: string;
    tags?: string[];
    tone?: 'professional' | 'energetic' | 'friendly';
  }
): Promise<{ suggestions: ContentSuggestions }> {
  return request<{ suggestions: ContentSuggestions }>(`/ai/content-suggestions?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export type VariantFixSuggestions = {
  fixedFields: { title?: string; description?: string; caption?: string };
  unresolved: string[];
  message?: string;
};

export async function suggestVariantFixes(
  workspaceId: string,
  contentItemId: string,
  variantId: string,
): Promise<VariantFixSuggestions> {
  return request<VariantFixSuggestions>(`/ai/suggest-fixes?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify({ contentItemId, variantId }),
  });
}

export type ScheduledPost = {
  id: string;
  workspaceId: string;
  contentItemId: string;
  platformVariantId: string;
  socialAccountId: string;
  platform: string;
  scheduledAt: string;
  timezone: string;
  status: string;
  publishAttempts: number;
  lastAttemptAt: string | null;
  nextRetryAt: string | null;
  publishedAt: string | null;
  externalPostId: string | null;
  externalUrl: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  contentItem?: {
    title: string;
    contentType: string;
  };
  platformVariant?: {
    postType: string;
    title: string | null;
    caption: string | null;
  };
  socialAccount?: {
    name: string;
    platform: string;
  };
};

export async function getScheduledPosts(workspaceId: string): Promise<{ posts: ScheduledPost[] }> {
  return request<{ posts: ScheduledPost[] }>(`/scheduled-posts?workspaceId=${workspaceId}`);
}

export async function schedulePost(
  workspaceId: string,
  input: {
    contentItemId: string;
    platformVariantId: string;
    scheduledAt: string;
    timezone?: string;
  }
): Promise<{ scheduledPost: ScheduledPost }> {
  return request<{ scheduledPost: ScheduledPost }>(`/scheduled-posts?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function getScheduledPostDetails(workspaceId: string, id: string): Promise<{ post: ScheduledPost }> {
  return request<{ post: ScheduledPost }>(`/scheduled-posts/${id}?workspaceId=${workspaceId}`);
}

export async function updateScheduledPost(
  workspaceId: string,
  id: string,
  input: {
    scheduledAt: string;
    timezone?: string;
  }
): Promise<{ scheduledPost: ScheduledPost }> {
  return request<{ scheduledPost: ScheduledPost }>(`/scheduled-posts/${id}?workspaceId=${workspaceId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function rescheduleScheduledPost(
  workspaceId: string,
  id: string,
  input: {
    scheduledAt: string;
    timezone?: string;
  }
): Promise<{ scheduledPost: ScheduledPost }> {
  return request<{ scheduledPost: ScheduledPost }>(`/scheduled-posts/${id}/reschedule?workspaceId=${workspaceId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function getBrandVoices(workspaceId: string): Promise<{ brandVoices: BrandVoice[] }> {
  return request<{ brandVoices: BrandVoice[] }>(`/ai/brand-voices?workspaceId=${workspaceId}`);
}

export async function createBrandVoice(workspaceId: string, input: BrandVoiceInput): Promise<{ brandVoice: BrandVoice }> {
  return request<{ brandVoice: BrandVoice }>(`/ai/brand-voices?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateBrandVoice(
  workspaceId: string,
  id: string,
  input: Partial<BrandVoiceInput>,
): Promise<{ brandVoice: BrandVoice }> {
  return request<{ brandVoice: BrandVoice }>(`/ai/brand-voices/${id}?workspaceId=${workspaceId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function generateAiImage(
  workspaceId: string,
  input: { prompt: string; size?: '1024x1024' | '1024x1792' | '1792x1024' },
): Promise<{ asset: MediaAsset }> {
  return request<{ asset: MediaAsset }>(`/ai/generate-image?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function bulkGenerateContent(
  workspaceId: string,
  input: { contentItemIds: string[]; type: 'caption' | 'tags' | 'both' },
): Promise<{ results: Array<{ contentItemId: string; success: boolean; error?: string }> }> {
  return request(`/ai/bulk-generate?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function suggestOptimalTime(
  workspaceId: string,
  input: { platform?: string },
): Promise<{ suggestedAt: string; confidence: number; sampleSize: number }> {
  return request(`/ai/suggest-optimal-time?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export type RepurposeDraft = {
  platform: string;
  title: string;
  description: string;
  caption: string;
  hashtags: string[];
};

export async function repurposeContent(
  workspaceId: string,
  input: { source: 'url' | 'text'; content: string },
): Promise<{ drafts: RepurposeDraft[] }> {
  return request(`/ai/repurpose?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function generateContentPlan(
  workspaceId: string,
  input: { startDate: string; themes: string[]; postsPerWeek: number },
): Promise<{ contentItemIds: string[]; created: number }> {
  return request(`/ai/content-plan?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export type RewriteMode = 'rephrase' | 'shorten' | 'expand' | 'improve';

// rewriteContent rewrites text via the AI model (requires an OpenRouter key on the
// workspace/server; metered). Applies the active brand voice server-side.
export async function rewriteContent(
  workspaceId: string,
  input: { text: string; mode?: RewriteMode; tone?: string; platform?: string; language?: string },
): Promise<{ text: string }> {
  return request(`/ai/rewrite?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

// translateContent translates text into targetLanguage via the AI model (requires
// an OpenRouter key; metered), preserving emojis, mentions, and URLs.
export async function translateContent(
  workspaceId: string,
  input: { text: string; targetLanguage: string; preserveHashtags?: boolean },
): Promise<{ text: string; targetLanguage: string }> {
  return request(`/ai/translate?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function generateMediaAltText(
  workspaceId: string,
  mediaAssetId: string,
): Promise<{ altText: string }> {
  return request(`/ai/media/${mediaAssetId}/alt-text?workspaceId=${workspaceId}`, {
    method: 'POST',
  });
}

export async function cancelScheduledPost(workspaceId: string, id: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/scheduled-posts/${id}/cancel?workspaceId=${workspaceId}`, {
    method: 'POST',
  });
}

export async function retryScheduledPost(workspaceId: string, id: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/scheduled-posts/${id}/retry?workspaceId=${workspaceId}`, {
    method: 'POST',
  });
}

export async function publishScheduledPostNow(workspaceId: string, id: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/scheduled-posts/${id}/publish-now?workspaceId=${workspaceId}`, {
    method: 'POST',
  });
}

export type EvergreenRule = {
  id: string;
  workspaceId: string;
  contentItemId: string;
  platformVariantId: string;
  socialAccountId: string;
  platform: string;
  intervalDays: number;
  nextRunAt: string;
  timezone: string;
  status: string;
  maxRuns: number | null;
  runsCreated: number;
  lastRunAt: string | null;
  pausedAt: string | null;
  createdAt: string;
  updatedAt: string;
  contentItem?: { id: string; title: string; status: string; contentType: string };
  platformVariant?: { id: string; title: string | null; caption: string | null; postType: string };
  socialAccount?: { id: string; name: string; platform: string; status: string };
};

export async function getEvergreenRules(workspaceId: string): Promise<{ rules: EvergreenRule[] }> {
  return request<{ rules: EvergreenRule[] }>(`/evergreen-rules?workspaceId=${workspaceId}`);
}

export async function createEvergreenRule(
  workspaceId: string,
  input: {
    contentItemId: string;
    platformVariantId: string;
    intervalDays: number;
    nextRunAt: string;
    timezone?: string;
    maxRuns?: number | null;
  }
): Promise<{ rule: EvergreenRule }> {
  return request<{ rule: EvergreenRule }>(`/evergreen-rules?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function pauseEvergreenRule(workspaceId: string, id: string): Promise<{ rule: EvergreenRule }> {
  return request<{ rule: EvergreenRule }>(`/evergreen-rules/${id}/pause?workspaceId=${workspaceId}`, {
    method: 'POST',
  });
}

export async function resumeEvergreenRule(workspaceId: string, id: string): Promise<{ rule: EvergreenRule }> {
  return request<{ rule: EvergreenRule }>(`/evergreen-rules/${id}/resume?workspaceId=${workspaceId}`, {
    method: 'POST',
  });
}

export async function archiveEvergreenRule(workspaceId: string, id: string): Promise<{ rule: EvergreenRule }> {
  return request<{ rule: EvergreenRule }>(`/evergreen-rules/${id}?workspaceId=${workspaceId}`, {
    method: 'DELETE',
  });
}

export type EvergreenRuleHistoryEntry = {
  id: string;
  action: string;
  before: unknown;
  after: unknown;
  createdAt: string;
};

export async function getEvergreenRuleHistory(workspaceId: string, id: string): Promise<{ history: EvergreenRuleHistoryEntry[] }> {
  return request<{ history: EvergreenRuleHistoryEntry[] }>(`/evergreen-rules/${id}/history?workspaceId=${workspaceId}`);
}

export type QueueSlot = {
  id: string;
  socialAccountId: string;
  dayOfWeek: number;
  time: string;
  timezone: string;
  createdAt: string;
  socialAccount?: { id: string; name: string; platform: string };
};

export async function getQueueSlots(workspaceId: string): Promise<{ slots: QueueSlot[] }> {
  return request<{ slots: QueueSlot[] }>(`/queue-slots?workspaceId=${workspaceId}`);
}

export async function addQueueSlot(
  workspaceId: string,
  input: { socialAccountId: string; dayOfWeek: number; time: string },
): Promise<{ slot: QueueSlot }> {
  return request<{ slot: QueueSlot }>(`/queue-slots?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function removeQueueSlot(workspaceId: string, id: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/queue-slots/${id}?workspaceId=${workspaceId}`, {
    method: 'DELETE',
  });
}

export type CalendarPost = {
  id: string;
  contentItemId: string;
  platform: string;
  socialAccountName: string;
  title: string;
  scheduledAt: string;
  timezone: string;
  status: string;
};

export async function getCalendar(
  workspaceId: string,
  filters: {
    from?: string;
    to?: string;
    platform?: string;
    status?: string;
    socialAccountId?: string;
  } = {}
): Promise<{ posts: CalendarPost[] }> {
  const params = new URLSearchParams({ workspaceId });
  if (filters.from) params.append('from', filters.from);
  if (filters.to) params.append('to', filters.to);
  if (filters.platform) params.append('platform', filters.platform);
  if (filters.status) params.append('status', filters.status);
  if (filters.socialAccountId) params.append('socialAccountId', filters.socialAccountId);

  return request<{ posts: CalendarPost[] }>(`/calendar?${params.toString()}`);
}

export type SharedCalendar = {
  id: string;
  name: string;
  active: boolean;
  expiresAt: string | null;
  passwordProtected?: boolean;
  createdAt: string;
  token?: string;
};

export async function getSharedCalendars(workspaceId: string): Promise<{ shares: SharedCalendar[] }> {
  return request<{ shares: SharedCalendar[] }>(`/workspaces/${workspaceId}/shares`);
}

export async function createSharedCalendar(
  workspaceId: string,
  input: { name: string; password?: string; expiresAt?: string },
): Promise<{ share: SharedCalendar }> {
  return request<{ share: SharedCalendar }>(`/workspaces/${workspaceId}/shares`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function revokeSharedCalendar(workspaceId: string, id: string): Promise<{ share: SharedCalendar }> {
  return request<{ share: SharedCalendar }>(`/workspaces/${workspaceId}/shares/${id}/revoke`, {
    method: 'PATCH',
  });
}

export type PublicCalendarResponse = {
  share: { id: string; name: string; workspaceName: string };
  posts: ScheduledPost[];
  pendingApprovals: ContentItem[];
};

export async function getPublicCalendar(token: string, password?: string): Promise<PublicCalendarResponse> {
  const params = new URLSearchParams({ token });
  if (password) params.set('password', password);
  return request<PublicCalendarResponse>(`/public/calendar?${params.toString()}`);
}

export async function approvePublicContent(
  token: string,
  postId: string,
  comment?: string,
  password?: string,
): Promise<{ content: ContentItem }> {
  const params = new URLSearchParams({ token });
  if (password) params.set('password', password);
  return request<{ content: ContentItem }>(`/public/calendar/approve/${postId}?${params.toString()}`, {
    method: 'POST',
    body: JSON.stringify({ comment }),
  });
}

export async function rejectPublicContent(
  token: string,
  postId: string,
  comment?: string,
  password?: string,
): Promise<{ content: ContentItem }> {
  const params = new URLSearchParams({ token });
  if (password) params.set('password', password);
  return request<{ content: ContentItem }>(`/public/calendar/reject/${postId}?${params.toString()}`, {
    method: 'POST',
    body: JSON.stringify({ comment }),
  });
}

export async function addPublicComment(
  token: string,
  postId: string,
  input: { clientName: string; comment: string; password?: string },
): Promise<{ success: boolean }> {
  const params = new URLSearchParams({ token });
  if (input.password) params.set('password', input.password);
  return request<{ success: boolean }>(`/public/calendar/comment/${postId}?${params.toString()}`, {
    method: 'POST',
    body: JSON.stringify({ clientName: input.clientName, comment: input.comment }),
  });
}

export async function getApprovalHistory(
  workspaceId: string,
  contentItemId: string,
): Promise<{ approvals: PostApproval[] }> {
  return request<{ approvals: PostApproval[] }>(
    `/content/${contentItemId}/approval-history?workspaceId=${workspaceId}`,
  );
}

export async function quickScheduleContent(
  workspaceId: string,
  contentItemId: string,
  input: { action: 'queue' | 'now' | 'schedule'; scheduledAt?: string; timezone?: string },
): Promise<{ dispatched: { variantId: string; status: string; scheduledAt?: string }[] }> {
  return request(`/content/${contentItemId}/quick-schedule?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function deleteSharedCalendar(workspaceId: string, id: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/workspaces/${workspaceId}/shares/${id}`, {
    method: 'DELETE',
  });
}

export type DashboardData = {
  workspace: {
    id: string;
    name: string;
  };
  upcoming_posts: {
    id: string;
    scheduledAt: string;
    timezone: string;
    platform: string;
    socialAccountName: string;
    title: string;
    status: string;
  }[];
  publishing_errors: {
    id: string;
    title: string;
    platform: string;
    socialAccountName: string;
    errorCode: string | null;
    errorMessage: string | null;
    lastAttemptAt: string;
  }[];
  connected_accounts: {
    id: string;
    platform: string;
    name: string;
    status: string;
    lastSyncAt: string | null;
  }[];
  recent_media: {
    id: string;
    originalFilename: string;
    type: string;
    fileUrl: string;
    thumbnailUrl: string | null;
    createdAt: string;
  }[];
  onboarding_checklist: {
    workspace_created: boolean;
    social_account_connected: boolean;
    media_uploaded: boolean;
    first_post_created: boolean;
    first_post_scheduled: boolean;
  };
};

export async function getDashboard(workspaceId: string): Promise<DashboardData> {
  return request<DashboardData>(`/dashboard?workspaceId=${workspaceId}`);
}

// ---- Audit Logs ------------------------------------------------------------

export type AuditLogEntry = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  createdAt: string;
  user: { id: string; name: string; email: string } | null;
};

export type AuditLogsResponse = {
  total: number;
  offset: number;
  limit: number;
  logs: AuditLogEntry[];
};

export async function getAuditLogs(
  workspaceId: string,
  params?: { limit?: number; offset?: number; action?: string; entityType?: string },
): Promise<AuditLogsResponse> {
  const qs = new URLSearchParams();
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.offset) qs.set('offset', String(params.offset));
  if (params?.action) qs.set('action', params.action);
  if (params?.entityType) qs.set('entityType', params.entityType);
  return request<AuditLogsResponse>(`/workspaces/${workspaceId}/audit-logs?${qs.toString()}`);
}

export async function updateWorkspace(
  id: string,
  data: {
    name?: string;
    defaultTimezone?: string;
    defaultLocale?: string;
    openRouterApiKey?: string;
    aiModel?: string;
    approvalSlackWebhookUrl?: string;
    approvalDiscordWebhookUrl?: string;
    requireTwoFactorForAdmins?: boolean;
    utmSourceTemplate?: string;
    utmMediumTemplate?: string;
    utmCampaignTemplate?: string;
  }
): Promise<{ workspace: Workspace }> {
  return request<{ workspace: Workspace }>(`/workspaces/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function getWorkspaceDetails(workspaceId: string): Promise<{ workspace: Workspace }> {
  return request<{ workspace: Workspace }>(`/workspaces/${workspaceId}`);
}

export interface RolePermissionInfo {
  key: string;
  group: string;
}

export interface RolePermissionsResponse {
  permissions: RolePermissionInfo[];
  defaults: Record<string, Record<string, boolean>>;
  matrix: Record<string, Record<string, boolean>>;
}

export interface MyPermissionsResponse {
  role: string;
  permissions: string[];
}

export async function getRolePermissions(workspaceId: string): Promise<RolePermissionsResponse> {
  return request<RolePermissionsResponse>(`/workspaces/${workspaceId}/role-permissions`);
}

export async function updateRolePermissions(
  workspaceId: string,
  role: string,
  permissions: Record<string, boolean>,
): Promise<RolePermissionsResponse> {
  return request<RolePermissionsResponse>(`/workspaces/${workspaceId}/role-permissions/${role}`, {
    method: 'PUT',
    body: JSON.stringify({ permissions }),
  });
}

export async function resetRolePermissions(workspaceId: string, role: string): Promise<RolePermissionsResponse> {
  return request<RolePermissionsResponse>(`/workspaces/${workspaceId}/role-permissions/${role}`, {
    method: 'DELETE',
  });
}

export async function getMyPermissions(workspaceId: string): Promise<MyPermissionsResponse> {
  return request<MyPermissionsResponse>(`/workspaces/${workspaceId}/my-permissions`);
}


export async function updateProfile(data: { name?: string }): Promise<{ user: any }> {
  return request<{ user: any }>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function changePassword(data: { currentPassword: string; newPassword: string }): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>('/auth/me/password', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export type UserSessionSummary = {
  id: string;
  createdAt: string;
  expiresAt: string;
  userAgent: string | null;
  ipAddress: string | null;
};

export async function listSessions(): Promise<{ sessions: UserSessionSummary[] }> {
  return request<{ sessions: UserSessionSummary[] }>('/auth/sessions');
}

export async function revokeSession(id: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>(`/auth/sessions/${id}`, { method: 'DELETE' });
}

export async function revokeAllSessions(): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>('/auth/sessions', { method: 'DELETE' });
}

export async function deleteAccount(password: string): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>('/auth/account', {
    method: 'DELETE',
    body: JSON.stringify({ password }),
  });
}

export type AnalyticsData = {
  period: string;
  days: number;
  totals: {
    published: number;
    failed: number;
    scheduled: number;
    drafts: number;
  };
  by_platform: Record<string, { published: number; failed: number }>;
  by_day: { date: string; published: number; failed: number }[];
  top_content: {
    id: string;
    title: string;
    platform: string;
    socialAccountName: string;
    publishedAt: string | null;
    externalUrl: string | null;
  }[];
  accounts: {
    id: string;
    platform: string;
    name: string;
    avatarUrl: string | null;
    followerCount: number | null;
    metricsSyncedAt: string | null;
  }[];
};

export async function getAnalytics(workspaceId: string, period?: string): Promise<AnalyticsData> {
  const params = new URLSearchParams({ workspaceId });
  if (period) params.append('period', period);
  return request<AnalyticsData>(`/analytics?${params.toString()}`);
}

export async function syncSocialAccountMetrics(workspaceId: string, accountId: string): Promise<{ id: string; followerCount: number | null; metricsSyncedAt: string | null; error?: string }> {
  return request(`/social-accounts/${accountId}/sync-metrics?workspaceId=${workspaceId}`, {
    method: 'POST',
  });
}

export type SocialAccountHistory = {
  platform: string;
  handle: string;
  history: { date: string; followers: number }[];
};

export async function getSocialAccountHistory(workspaceId: string, accountId: string): Promise<SocialAccountHistory> {
  return request<SocialAccountHistory>(`/socialblade/accounts/${accountId}/history?workspaceId=${workspaceId}`);
}

export type TrackedProfile = {
  id: string;
  workspaceId: string;
  platform: string;
  handle: string;
  label: string | null;
  isOwn: boolean;
  createdAt: string;
  snapshots: { id: string; date: string; followers: number }[];
};

export async function getTrackedProfiles(workspaceId: string): Promise<{ trackedProfiles: TrackedProfile[] }> {
  return request<{ trackedProfiles: TrackedProfile[] }>(`/competitors?workspaceId=${workspaceId}`);
}

export async function addTrackedProfile(
  workspaceId: string,
  input: { platform: string; handle: string; label?: string; isOwn?: boolean },
): Promise<{ trackedProfile: TrackedProfile }> {
  return request<{ trackedProfile: TrackedProfile }>(`/competitors?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function removeTrackedProfile(workspaceId: string, id: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/competitors/${id}?workspaceId=${workspaceId}`, {
    method: 'DELETE',
  });
}

export type Comment = {
  id: string;
  workspaceId: string;
  socialAccountId: string;
  platform: string;
  externalCommentId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  text: string;
  status: 'unread' | 'read' | 'replied';
  publishedAt: string;
  replyText: string | null;
  repliedAt: string | null;
  sentimentLabel: 'positive' | 'neutral' | 'negative' | null;
  sentimentScore: number | null;
  socialAccount?: { id: string; name: string; platform: string };
};

export async function getComments(
  workspaceId: string,
  filters?: { status?: string; socialAccountId?: string },
): Promise<{ comments: Comment[] }> {
  const params = new URLSearchParams({ workspaceId });
  if (filters?.status) params.append('status', filters.status);
  if (filters?.socialAccountId) params.append('socialAccountId', filters.socialAccountId);
  return request<{ comments: Comment[] }>(`/comments?${params.toString()}`);
}

export async function syncComments(workspaceId: string, socialAccountId: string): Promise<{ synced: number; errors: string[] }> {
  return request(`/comments/sync?workspaceId=${workspaceId}&socialAccountId=${socialAccountId}`, {
    method: 'POST',
  });
}

export async function markCommentRead(workspaceId: string, id: string): Promise<{ comment: Comment }> {
  return request<{ comment: Comment }>(`/comments/${id}/read?workspaceId=${workspaceId}`, {
    method: 'PATCH',
  });
}

export async function replyToCommentApi(workspaceId: string, id: string, text: string): Promise<{ comment: Comment }> {
  return request<{ comment: Comment }>(`/comments/${id}/reply?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

export async function suggestCommentReply(workspaceId: string, commentId: string): Promise<{ suggestion: string }> {
  return request<{ suggestion: string }>(`/ai/suggest-reply?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify({ commentId }),
  });
}

export async function testApprovalWebhook(
  workspaceId: string,
  target: 'slack' | 'discord',
): Promise<{ success: boolean; message: string }> {
  return request<{ success: boolean; message: string }>(`/workspaces/${workspaceId}/approval-webhooks/test`, {
    method: 'POST',
    body: JSON.stringify({ target }),
  });
}

export async function downloadAuditLogsCsv(
  workspaceId: string,
  filters: { action?: string; entityType?: string } = {},
): Promise<void> {
  const token = getAccessToken();
  const headers = new Headers();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const params = new URLSearchParams();
  if (filters.action) params.set('action', filters.action);
  if (filters.entityType) params.set('entityType', filters.entityType);
  const query = params.toString();

  const response = await fetch(endpoint(`/workspaces/${workspaceId}/audit-logs/export${query ? `?${query}` : ''}`), { headers });
  if (!response.ok) {
    throw new Error('Nie udało się wygenerować eksportu CSV.');
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `audit-log-${workspaceId}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function getCompetitorsComparison(workspaceId: string): Promise<{ profiles: TrackedProfile[] }> {
  return request<{ profiles: TrackedProfile[] }>(`/competitors/compare?workspaceId=${workspaceId}`);
}

export async function downloadCompetitorsCsv(workspaceId: string): Promise<void> {
  const token = getAccessToken();
  const headers = new Headers();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(endpoint(`/competitors/export.csv?workspaceId=${workspaceId}`), { headers });
  if (!response.ok) {
    throw new Error('Nie udało się wygenerować eksportu CSV.');
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'competitors.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function downloadAnalyticsCsv(workspaceId: string, period = '30d'): Promise<void> {
  const token = getAccessToken();
  const headers = new Headers();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(endpoint(`/analytics/export.csv?workspaceId=${workspaceId}&period=${period}`), { headers });
  if (!response.ok) {
    throw new Error('Nie udało się wygenerować eksportu CSV.');
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'analytics.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function syncTrackedProfile(
  workspaceId: string,
  id: string,
): Promise<{ id: string; followers: number | null; date: string | null; error?: string }> {
  return request(`/competitors/${id}/sync?workspaceId=${workspaceId}`, {
    method: 'POST',
  });
}

// ---- Notifications & Auth Reset ---------------------------------------------

export type NotificationType = 'info' | 'warning' | 'error';

export type AppNotification = {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  createdAt: string;
};

export async function getNotifications(workspaceId: string): Promise<{ notifications: AppNotification[] }> {
  return request<{ notifications: AppNotification[] }>(`/workspaces/${workspaceId}/notifications`);
}

export async function markAllNotificationsRead(workspaceId: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/workspaces/${workspaceId}/notifications/read`, {
    method: 'PATCH',
  });
}

export async function markNotificationRead(workspaceId: string, notificationId: string): Promise<{ notification: AppNotification }> {
  return request<{ notification: AppNotification }>(`/workspaces/${workspaceId}/notifications/${notificationId}/read`, {
    method: 'PATCH',
  });
}

export async function deleteNotification(workspaceId: string, notificationId: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/workspaces/${workspaceId}/notifications/${notificationId}`, {
    method: 'DELETE',
  });
}

export async function clearReadNotifications(workspaceId: string): Promise<{ count: number; success: boolean }> {
  return request<{ count: number; success: boolean }>(`/workspaces/${workspaceId}/notifications/read`, {
    method: 'DELETE',
  });
}

export async function listOutboundWebhooks(workspaceId: string): Promise<{ webhooks: WorkspaceWebhook[] }> {
  return request<{ webhooks: WorkspaceWebhook[] }>(`/workspaces/${workspaceId}/outbound-webhooks`);
}

export async function createOutboundWebhook(
  workspaceId: string,
  input: { url: string; events: string[] },
): Promise<{ webhook: WorkspaceWebhook }> {
  return request<{ webhook: WorkspaceWebhook }>(`/workspaces/${workspaceId}/outbound-webhooks`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function deleteOutboundWebhook(workspaceId: string, id: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/workspaces/${workspaceId}/outbound-webhooks/${id}`, {
    method: 'DELETE',
  });
}

export async function testOutboundWebhook(workspaceId: string, id: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/workspaces/${workspaceId}/outbound-webhooks/${id}/test`, {
    method: 'POST',
  });
}

export async function listRssFeeds(workspaceId: string): Promise<{ feeds: RssFeed[] }> {
  return request<{ feeds: RssFeed[] }>(`/workspaces/${workspaceId}/rss-feeds`);
}

export async function createRssFeed(
  workspaceId: string,
  input: { url: string; name: string },
): Promise<{ feed: RssFeed }> {
  return request<{ feed: RssFeed }>(`/workspaces/${workspaceId}/rss-feeds`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function deleteRssFeed(workspaceId: string, id: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/workspaces/${workspaceId}/rss-feeds/${id}`, {
    method: 'DELETE',
  });
}

export async function importRssFeedNow(workspaceId: string, id: string): Promise<{ importedCount: number }> {
  return request<{ importedCount: number }>(`/workspaces/${workspaceId}/rss-feeds/${id}/import`, {
    method: 'POST',
  });
}

export async function savePushSubscription(
  workspaceId: string,
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
): Promise<{ subscription: unknown }> {
  return request<{ subscription: unknown }>(`/workspaces/${workspaceId}/notifications/push-subscriptions`, {
    method: 'POST',
    body: JSON.stringify(subscription),
  });
}

export async function removePushSubscription(workspaceId: string, endpoint: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>(`/workspaces/${workspaceId}/notifications/push-subscriptions`, {
    method: 'DELETE',
    body: JSON.stringify({ endpoint }),
  });
}

export async function bulkCancelScheduledPosts(workspaceId: string, ids: string[]): Promise<{ cancelled: number; success: boolean }> {
  return request<{ cancelled: number; success: boolean }>(`/scheduled-posts/bulk-cancel?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
}

export type BulkScheduleItem = {
  contentItemId: string;
  platformVariantId: string;
  scheduledAt: string;
  timezone?: string;
};

export type BulkScheduleResult = {
  index: number;
  contentItemId: string;
  platformVariantId: string;
  scheduledPostId?: string;
  success: boolean;
  error?: string;
};

// bulkSchedulePosts schedules many existing variants at once (the shape a CSV
// import produces). Items are independent — a failure on one is reported per-item,
// not fatal.
export async function bulkSchedulePosts(
  workspaceId: string,
  items: BulkScheduleItem[],
): Promise<{ scheduled: number; total: number; results: BulkScheduleResult[] }> {
  return request(`/scheduled-posts/bulk?workspaceId=${workspaceId}`, {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
}

export async function forgotPassword(email: string): Promise<{ success: boolean }> {
  return request<{ success: boolean }>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(input: { token: string; password: string }): Promise<{ success: boolean }> {
  return request<{ success: boolean }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function logout(): Promise<{ ok: boolean }> {
  clearAccessToken();
  clearRefreshToken();
  try {
    // Cookie is sent automatically; body token kept for legacy compatibility
    return await request<{ ok: boolean }>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  } catch {
    return { ok: false };
  }
}

// ─── Phase 6: Analytics, Social Listening, Reports ─────────────────────────────

export type EngagementAnalytics = {
  trend: { date: string; engagementRate: number }[];
  bestPosts: {
    scheduledPostId: string;
    title: string;
    platform: string;
    publishedAt: string | null;
    engagementRate: number;
    views: number;
    likes: number;
  }[];
  platforms: { platform: string; posts: number; avgEngagementRate: number; totalViews: number }[];
};

export type BestTimeSlot = { weekday: number; hour: number; avgEngagementRate: number; sampleSize: number };

export type BestTimeToPost = { slots: BestTimeSlot[]; recommended: BestTimeSlot[] };

export type SocialListeningSummary = {
  total: number;
  breakdown: { positive: number; neutral: number; negative: number };
  flagged: { id: string; authorName: string; text: string; publishedAt: string; sentimentScore: number | null }[];
};

export type ReportRun = {
  id: string;
  workspaceId: string;
  periodStart: string;
  periodEnd: string;
  status: 'pending' | 'completed' | 'failed';
  fileUrl: string | null;
  recipientEmails: string[];
  errorMessage: string | null;
  createdAt: string;
};

export async function getEngagementAnalytics(workspaceId: string, period: string = '30d', platform?: string): Promise<EngagementAnalytics> {
  const params = new URLSearchParams({ workspaceId, period });
  if (platform) params.append('platform', platform);
  return request<EngagementAnalytics>(`/analytics/engagement?${params.toString()}`);
}

export async function getBestTimeToPost(workspaceId: string, platform?: string): Promise<BestTimeToPost> {
  const params = new URLSearchParams({ workspaceId });
  if (platform) params.append('platform', platform);
  return request<BestTimeToPost>(`/analytics/best-time?${params.toString()}`);
}

export async function getSocialListening(workspaceId: string): Promise<SocialListeningSummary> {
  return request<SocialListeningSummary>(`/analytics/social-listening?workspaceId=${workspaceId}`);
}

export async function syncPostMetrics(workspaceId: string): Promise<{ synced: number }> {
  return request(`/analytics/sync-metrics?workspaceId=${workspaceId}`, { method: 'POST' });
}

export async function getReports(workspaceId: string): Promise<{ reports: ReportRun[] }> {
  return request<{ reports: ReportRun[] }>(`/reports?workspaceId=${workspaceId}`);
}

export async function generateReport(
  workspaceId: string,
  period: 'weekly' | 'monthly' = 'weekly',
): Promise<{ report: ReportRun }> {
  return request<{ report: ReportRun }>(`/reports/generate?workspaceId=${workspaceId}&period=${period}`, { method: 'POST' });
}

export async function setup2fa(): Promise<{ qrCodeDataUrl: string; manualEntryKey: string }> {
  return request('/auth/2fa/setup', { method: 'POST' });
}

export async function enable2fa(code: string): Promise<{ recoveryCodes: string[] }> {
  return request('/auth/2fa/enable', { method: 'POST', body: JSON.stringify({ code }) });
}

export async function disable2fa(code: string): Promise<{ success: boolean }> {
  return request('/auth/2fa/disable', { method: 'DELETE', body: JSON.stringify({ code }) });
}

export async function verify2fa(preAuthToken: string, code: string): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/2fa/verify', { method: 'POST', body: JSON.stringify({ preAuthToken, code }) });
}

export interface BillingStatus {
  planCode: string;
  planName: string;
  usage: {
    members: { used: number; limit: number };
    socialAccounts: { used: number; limit: number };
    storageMb: { used: number; limit: number };
    aiGenerations: { used: number; limit: number };
    scheduledPosts: { used: number; limit: number };
  };
  billingCycleEnd: string | null;
  /** Per-feature availability for the workspace's plan (feature key → enabled). */
  entitlements?: Record<string, boolean>;
  paymentMethod: { brand: string; last4: string } | null;
}

export async function getBillingStatus(workspaceId: string): Promise<{ status: BillingStatus }> {
  return request<{ status: BillingStatus }>(`/workspaces/${workspaceId}/billing`);
}

export type AgencyBillingSummary = {
  workspaces: Array<BillingStatus & { workspaceId: string; workspaceName: string }>;
  totals: {
    aiGenerationsUsed: number;
    scheduledPostsUsed: number;
    membersTotal: number;
    socialAccountsTotal: number;
  };
};

export async function getAgencyBillingSummary(workspaceId: string): Promise<AgencyBillingSummary> {
  return request<AgencyBillingSummary>(`/workspaces/${workspaceId}/billing/agency-summary`);
}

export interface BillingPlan {
  code: string;
  name: string;
  maxMembers: number;
  maxSocialAccounts: number;
  maxStorageMb: number;
  maxAiGenerations: number;
  maxScheduledPosts: number;
  reportsEnabled: boolean;
}

export async function getBillingPlans(): Promise<{ plans: BillingPlan[] }> {
  return request<{ plans: BillingPlan[] }>('/billing/plans');
}

export async function createCheckoutSession(
  workspaceId: string,
  planCode: string,
  successUrl: string,
  cancelUrl: string,
): Promise<{ url: string }> {
  return request<{ url: string }>(`/workspaces/${workspaceId}/billing/checkout-session`, {
    method: 'POST',
    body: JSON.stringify({ planCode, successUrl, cancelUrl }),
  });
}

export async function createPortalSession(workspaceId: string, returnUrl: string): Promise<{ url: string }> {
  return request<{ url: string }>(`/workspaces/${workspaceId}/billing/portal-session`, {
    method: 'POST',
    body: JSON.stringify({ returnUrl }),
  });
}


