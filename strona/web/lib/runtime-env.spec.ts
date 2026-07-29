import { readRuntimeEnv, serializeRuntimeEnv, resolveApiOrigin } from './runtime-env';

describe('runtime-env', () => {
  afterEach(() => {
    delete (window as { __ENV__?: unknown }).__ENV__;
  });

  it('serializeRuntimeEnv emits a window.__ENV__ assignment', () => {
    expect(serializeRuntimeEnv({ apiUrl: 'https://api.tagv.io', appUrl: 'https://app.tagv.io' }))
      .toBe('window.__ENV__={"apiUrl":"https://api.tagv.io","appUrl":"https://app.tagv.io"}');
  });

  it('serializeRuntimeEnv escapes < so a value cannot terminate the script', () => {
    expect(serializeRuntimeEnv({ apiUrl: 'https://x/</script>' }))
      .toBe('window.__ENV__={"apiUrl":"https://x/\\u003c/script>"}');
  });

  it('readRuntimeEnv returns {} when window.__ENV__ is absent', () => {
    expect(readRuntimeEnv()).toEqual({});
  });

  it('readRuntimeEnv returns the injected env', () => {
    (window as { __ENV__?: unknown }).__ENV__ = { apiUrl: 'https://api.tagv.io' };
    expect(readRuntimeEnv()).toEqual({ apiUrl: 'https://api.tagv.io' });
  });

  it('resolveApiOrigin returns the origin of a valid url', () => {
    expect(resolveApiOrigin('https://api.tagv.io/api', false)).toBe('https://api.tagv.io');
  });

  it('resolveApiOrigin falls back to local API in dev when unset', () => {
    expect(resolveApiOrigin(undefined, true)).toBe('http://127.0.0.1:4000');
  });

  it('resolveApiOrigin returns empty string in prod when unset', () => {
    expect(resolveApiOrigin(undefined, false)).toBe('');
  });
});
