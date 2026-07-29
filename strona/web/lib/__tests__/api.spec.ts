import {
  getAccessToken,
  setAccessToken,
  clearAccessToken,
  clearRefreshToken,
  getMe,
  login,
  putUploadChunkWithProgress,
} from '../api';

const mockFetch = jest.fn();
global.fetch = mockFetch as typeof fetch;

function ok(body: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: jest.fn().mockResolvedValue(body),
    text: jest.fn().mockResolvedValue(JSON.stringify(body)),
  } as unknown as Response;
}

function err(status: number, body: unknown = {}): Response {
  return {
    ok: false,
    status,
    json: jest.fn().mockResolvedValue(body),
  } as unknown as Response;
}

describe('token localStorage helpers', () => {
  beforeEach(() => localStorage.clear());

  it('getAccessToken returns null when nothing stored', () => {
    expect(getAccessToken()).toBeNull();
  });

  it('setAccessToken stores a token and getAccessToken retrieves it', () => {
    setAccessToken('tok-abc');
    expect(getAccessToken()).toBe('tok-abc');
  });

  it('clearAccessToken removes the stored token', () => {
    setAccessToken('tok-abc');
    clearAccessToken();
    expect(getAccessToken()).toBeNull();
  });

  it('clearRefreshToken removes the legacy splot_refresh_token key', () => {
    localStorage.setItem('splot_refresh_token', 'rt-old');
    clearRefreshToken();
    expect(localStorage.getItem('splot_refresh_token')).toBeNull();
  });
});

describe('request() auth-refresh logic via getMe()', () => {
  beforeEach(() => {
    localStorage.clear();
    mockFetch.mockReset();
    setAccessToken('token-init');
  });

  it('returns parsed JSON on a 200 response', async () => {
    const payload = { user: { id: 'u1', email: 'a@b.com', name: 'A' }, workspaces: [] };
    mockFetch.mockResolvedValueOnce(ok(payload));
    await expect(getMe()).resolves.toEqual(payload);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('throws on 403 without attempting refresh', async () => {
    mockFetch.mockResolvedValueOnce(err(403, { message: 'Forbidden' }));
    await expect(getMe()).rejects.toThrow('Forbidden');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('does not throw on a successful empty (204) body', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 204,
      text: jest.fn().mockResolvedValue(''),
    } as unknown as Response);
    await expect(getMe()).resolves.toBeUndefined();
  });

  it('does not throw on a successful zero-length 200 body', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: jest.fn().mockResolvedValue(''),
    } as unknown as Response);
    await expect(getMe()).resolves.toBeUndefined();
  });

  it('throws on 500 without attempting refresh', async () => {
    mockFetch.mockResolvedValueOnce(err(500, { message: 'Internal Server Error' }));
    await expect(getMe()).rejects.toThrow();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('401 → refresh OK → retry OK → returns data and updates token', async () => {
    const payload = { user: { id: 'u1', email: 'a@b.com', name: 'A' }, workspaces: [] };
    mockFetch
      .mockResolvedValueOnce(err(401))
      .mockResolvedValueOnce(ok({ accessToken: 'new-token' }))
      .mockResolvedValueOnce(ok(payload));

    await expect(getMe()).resolves.toEqual(payload);
    expect(getAccessToken()).toBe('new-token');
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it('401 → refresh OK → retry 401 → clears token (logout)', async () => {
    mockFetch
      .mockResolvedValueOnce(err(401))
      .mockResolvedValueOnce(ok({ accessToken: 'new-token' }))
      .mockResolvedValueOnce(err(401));

    const spy = jest.spyOn(Storage.prototype, 'removeItem');
    await expect(getMe()).rejects.toThrow();
    expect(spy).toHaveBeenCalledWith('splot_access_token');
    spy.mockRestore();
  });

  it('401 → refresh 401 → clears token (logout), no retry attempted', async () => {
    mockFetch
      .mockResolvedValueOnce(err(401))
      .mockResolvedValueOnce(err(401));

    const spy = jest.spyOn(Storage.prototype, 'removeItem');
    await expect(getMe()).rejects.toThrow();
    expect(spy).toHaveBeenCalledWith('splot_access_token');
    expect(mockFetch).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  it('401 → refresh 500 → throws but does NOT clear token (transient, no logout)', async () => {
    mockFetch
      .mockResolvedValueOnce(err(401))
      .mockResolvedValueOnce(err(500, { message: 'server error' }));

    const spy = jest.spyOn(Storage.prototype, 'removeItem');
    await expect(getMe()).rejects.toThrow();
    expect(spy).not.toHaveBeenCalledWith('splot_access_token');
    expect(getAccessToken()).toBe('token-init');
    spy.mockRestore();
  });

  it('401 → refresh 403 → throws but does NOT clear token (transient, no logout)', async () => {
    mockFetch
      .mockResolvedValueOnce(err(401))
      .mockResolvedValueOnce(err(403, { message: 'forbidden' }));

    const spy = jest.spyOn(Storage.prototype, 'removeItem');
    await expect(getMe()).rejects.toThrow();
    expect(spy).not.toHaveBeenCalledWith('splot_access_token');
    expect(getAccessToken()).toBe('token-init');
    spy.mockRestore();
  });

  it('401 → refresh network error → throws but does NOT clear token (transient, no logout)', async () => {
    mockFetch
      .mockResolvedValueOnce(err(401))
      .mockRejectedValueOnce(new TypeError('fetch failed'));

    const spy = jest.spyOn(Storage.prototype, 'removeItem');
    await expect(getMe()).rejects.toThrow();
    expect(spy).not.toHaveBeenCalledWith('splot_access_token');
    expect(getAccessToken()).toBe('token-init');
    spy.mockRestore();
  });

  it('concurrent 401s share a single /auth/refresh call (no refresh stampede)', async () => {
    let refreshCount = 0;
    mockFetch.mockImplementation((url: unknown) => {
      const u = String(url);
      if (u.includes('/auth/refresh')) {
        refreshCount += 1;
        return Promise.resolve(ok({ accessToken: 'new-token' }));
      }
      // /auth/me: 401 while still on the stale token, success once refreshed
      const refreshed = getAccessToken() === 'new-token';
      return Promise.resolve(
        refreshed ? ok({ user: { id: 'u1', email: 'a@b.com', name: 'A' }, workspaces: [] }) : err(401),
      );
    });

    const [a, b] = await Promise.all([getMe(), getMe()]);
    expect(refreshCount).toBe(1);
    expect(a).toHaveProperty('user');
    expect(b).toHaveProperty('user');
    expect(getAccessToken()).toBe('new-token');
  });
});

describe('request() excluded paths — 401 skips refresh', () => {
  beforeEach(() => {
    localStorage.clear();
    mockFetch.mockReset();
    setAccessToken('token-init');
  });

  it('/auth/login 401 → throws immediately, no refresh call', async () => {
    mockFetch.mockResolvedValueOnce(err(401, { message: 'Invalid credentials' }));
    await expect(login({ email: 'x@x.com', password: 'wrong' })).rejects.toThrow('Invalid credentials');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

// ---- putUploadChunkWithProgress: 401 -> refreshSession() -> retry-once --------
//
// This path is XHR-based (not routed through the shared `request()` client), so
// it has its own 401 handling that must be exercised directly against a fake XHR.

type RecordedXhr = {
  headers: Record<string, string>;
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
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;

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

  getResponseHeader(): string | null {
    return null;
  }

  fireProgress(loaded: number): void {
    this.upload.onprogress?.({ loaded });
  }

  resolve(status: number, body = ''): void {
    this.status = status;
    this.responseText = body;
    this.onload?.();
  }

  fail(): void {
    this.onerror?.();
  }

  timeout(): void {
    this.ontimeout?.();
  }

  abort(): void {
    this.onabort?.();
  }

  toRecorded(): RecordedXhr {
    return { headers: this.headers };
  }
}

async function waitForXhr(count: number): Promise<void> {
  for (let i = 0; i < 50; i += 1) {
    if (FakeXHR.instances.length >= count) return;
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
  }
  throw new Error(`Timed out waiting for ${count} XHR instance(s); got ${FakeXHR.instances.length}`);
}

describe('putUploadChunkWithProgress: 401 -> refresh -> retry', () => {
  beforeEach(() => {
    localStorage.clear();
    mockFetch.mockReset();
    FakeXHR.instances = [];
    (global as any).XMLHttpRequest = FakeXHR;
    setAccessToken('token-init');
  });

  it('a 401 on the first PUT triggers exactly one refresh and the retry carries the new token; upload completes', async () => {
    mockFetch.mockImplementation((url: unknown, init?: RequestInit) => {
      const u = String(url);
      if (u.includes('/auth/refresh') && (init?.method ?? 'GET') === 'POST') {
        return Promise.resolve(ok({ accessToken: 'new-token' }));
      }
      throw new Error(`Unexpected fetch: ${String(init?.method)} ${u}`);
    });

    const progress: number[] = [];
    const promise = putUploadChunkWithProgress('ws1', 'up-1', 0, new Blob(['x']), (loaded) =>
      progress.push(loaded),
    );

    await waitForXhr(1);
    const first = FakeXHR.instances[0];
    expect(first.headers['Authorization']).toBe('Bearer token-init');
    first.resolve(401);

    await waitForXhr(2);
    const refreshCalls = mockFetch.mock.calls.filter(([url]: [unknown]) => String(url).includes('/auth/refresh'));
    expect(refreshCalls).toHaveLength(1);

    const retry = FakeXHR.instances[1];
    expect(retry.headers['Authorization']).toBe('Bearer new-token');
    // onProgress(0) reset happens on the retry attempt, before the retry's own bytes.
    expect(progress).toContain(0);
    retry.fireProgress(1);
    retry.resolve(200);

    await expect(promise).resolves.toBeUndefined();
    expect(FakeXHR.instances).toHaveLength(2);
  });

  it('refresh returning 401 (session-dead) surfaces a failure and does not hang or loop', async () => {
    mockFetch.mockImplementation((url: unknown, init?: RequestInit) => {
      const u = String(url);
      if (u.includes('/auth/refresh') && (init?.method ?? 'GET') === 'POST') {
        return Promise.resolve(err(401));
      }
      throw new Error(`Unexpected fetch: ${String(init?.method)} ${u}`);
    });

    const promise = putUploadChunkWithProgress('ws1', 'up-1', 0, new Blob(['x']), () => {});

    await waitForXhr(1);
    FakeXHR.instances[0].resolve(401);

    await expect(promise).rejects.toThrow();
    // No retry PUT is issued once the session is confirmed dead.
    expect(FakeXHR.instances).toHaveLength(1);
    const refreshCalls = mockFetch.mock.calls.filter(([url]: [unknown]) => String(url).includes('/auth/refresh'));
    expect(refreshCalls).toHaveLength(1);
  });

  it('refresh returning a 5xx (transient) surfaces a failure and does not hang', async () => {
    mockFetch.mockImplementation((url: unknown, init?: RequestInit) => {
      const u = String(url);
      if (u.includes('/auth/refresh') && (init?.method ?? 'GET') === 'POST') {
        return Promise.resolve(err(500, { message: 'server error' }));
      }
      throw new Error(`Unexpected fetch: ${String(init?.method)} ${u}`);
    });

    const promise = putUploadChunkWithProgress('ws1', 'up-1', 0, new Blob(['x']), () => {});

    await waitForXhr(1);
    FakeXHR.instances[0].resolve(401);

    await expect(promise).rejects.toThrow();
    expect(FakeXHR.instances).toHaveLength(1);
  });

  it('refresh rejecting with a network error (transient) surfaces a failure and does not hang', async () => {
    mockFetch.mockImplementation((url: unknown, init?: RequestInit) => {
      const u = String(url);
      if (u.includes('/auth/refresh') && (init?.method ?? 'GET') === 'POST') {
        return Promise.reject(new TypeError('fetch failed'));
      }
      throw new Error(`Unexpected fetch: ${String(init?.method)} ${u}`);
    });

    const promise = putUploadChunkWithProgress('ws1', 'up-1', 0, new Blob(['x']), () => {});

    await waitForXhr(1);
    FakeXHR.instances[0].resolve(401);

    await expect(promise).rejects.toThrow();
    expect(FakeXHR.instances).toHaveLength(1);
  });
});
