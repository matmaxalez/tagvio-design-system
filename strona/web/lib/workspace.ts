const ACTIVE_WORKSPACE_KEY = 'splot_active_workspace_id';

export function getStoredActiveWorkspaceId(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(ACTIVE_WORKSPACE_KEY);
}

export function setActiveWorkspaceId(id: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ACTIVE_WORKSPACE_KEY, id);
}

/**
 * Resolves the active workspace from a user's membership list: the one stored in
 * localStorage if it still exists, otherwise the first membership (and persists that
 * fallback so subsequent reads stay consistent until the user explicitly switches).
 */
export function pickActiveWorkspace<T extends { id: string }>(workspaces: T[] | undefined): T | undefined {
  if (!workspaces || workspaces.length === 0) return undefined;
  const storedId = getStoredActiveWorkspaceId();
  const match = storedId ? workspaces.find((w) => w.id === storedId) : undefined;
  const resolved = match ?? workspaces[0];
  if (resolved && resolved.id !== storedId) {
    setActiveWorkspaceId(resolved.id);
  }
  return resolved;
}

const PALETTE: [string, string][] = [
  ['#7C3AED', '#7A53E8'],
  ['#E1306C', '#F77737'],
  ['#16A085', '#3BE0C8'],
  ['#FF0033', '#FF7A59'],
  ['#1877F2', '#42A5F5'],
  ['#8E44AD', '#C39BD3'],
];

export function workspaceColor(id: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}

export function workspaceInitials(name: string): string {
  return name.substring(0, 2).toUpperCase();
}
