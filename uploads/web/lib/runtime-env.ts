// Runtime configuration injected by the server as an inline <script> in the root
// layout (see app/layout.tsx). Lets the same built image target any environment —
// the API/app origins are read at request time from container env, never baked
// into the client bundle at build time.
export type RuntimeEnv = {
  apiUrl?: string;
  appUrl?: string;
};

declare global {
  interface Window {
    __ENV__?: RuntimeEnv;
  }
}

// Reads the injected window.__ENV__ on the client; {} on the server or before
// injection. Callers fall back to their own defaults.
export function readRuntimeEnv(): RuntimeEnv {
  if (typeof window !== 'undefined' && window.__ENV__) {
    return window.__ENV__;
  }
  return {};
}

// Serializes env into an inline <script> body. `<` is escaped to < so a
// value can never terminate the <script> element (defense-in-depth; values are
// operator-set, not user input).
export function serializeRuntimeEnv(env: RuntimeEnv): string {
  return `window.__ENV__=${JSON.stringify(env).replace(/</g, '\\u003c')}`;
}

// Origin used in the CSP connect/img/media directives. Derived from the
// server-side API_URL; falls back to the local API in development.
export function resolveApiOrigin(apiUrl: string | undefined, isDev: boolean): string {
  if (apiUrl) {
    try {
      return new URL(apiUrl).origin;
    } catch {
      // malformed API_URL — treat as unset
    }
  }
  return isDev ? 'http://127.0.0.1:4000' : '';
}
