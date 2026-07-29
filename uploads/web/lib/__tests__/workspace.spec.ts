import {
  getStoredActiveWorkspaceId,
  setActiveWorkspaceId,
  pickActiveWorkspace,
  workspaceColor,
  workspaceInitials,
} from '../workspace';

describe('getStoredActiveWorkspaceId / setActiveWorkspaceId', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns null when nothing is stored', () => {
    expect(getStoredActiveWorkspaceId()).toBeNull();
  });

  it('returns the stored ID after setActiveWorkspaceId', () => {
    setActiveWorkspaceId('ws-123');
    expect(getStoredActiveWorkspaceId()).toBe('ws-123');
  });

  it('overwrites a previously stored ID', () => {
    setActiveWorkspaceId('ws-old');
    setActiveWorkspaceId('ws-new');
    expect(getStoredActiveWorkspaceId()).toBe('ws-new');
  });
});

describe('pickActiveWorkspace', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns undefined for an empty list', () => {
    expect(pickActiveWorkspace([])).toBeUndefined();
  });

  it('returns undefined when workspaces is undefined', () => {
    expect(pickActiveWorkspace(undefined)).toBeUndefined();
  });

  it('returns the first workspace and persists it when localStorage is empty', () => {
    const workspaces = [{ id: 'ws-1' }, { id: 'ws-2' }];
    const result = pickActiveWorkspace(workspaces);
    expect(result).toEqual({ id: 'ws-1' });
    expect(getStoredActiveWorkspaceId()).toBe('ws-1');
  });

  it('returns the stored workspace when its ID matches a membership', () => {
    setActiveWorkspaceId('ws-2');
    const workspaces = [{ id: 'ws-1' }, { id: 'ws-2' }];
    const result = pickActiveWorkspace(workspaces);
    expect(result).toEqual({ id: 'ws-2' });
    // stored ID unchanged — already correct
    expect(getStoredActiveWorkspaceId()).toBe('ws-2');
  });

  it('falls back to the first workspace when stored ID is no longer in the list, and updates localStorage', () => {
    setActiveWorkspaceId('ws-removed');
    const workspaces = [{ id: 'ws-1' }, { id: 'ws-2' }];
    const result = pickActiveWorkspace(workspaces);
    expect(result).toEqual({ id: 'ws-1' });
    expect(getStoredActiveWorkspaceId()).toBe('ws-1');
  });

  it('does not overwrite localStorage when the stored ID already matches the resolved workspace', () => {
    setActiveWorkspaceId('ws-1');
    const setItemSpy = jest.spyOn(Storage.prototype, 'setItem');
    pickActiveWorkspace([{ id: 'ws-1' }]);
    expect(setItemSpy).not.toHaveBeenCalled();
    setItemSpy.mockRestore();
  });
});

describe('workspaceColor', () => {
  it('returns a tuple of two hex color strings', () => {
    const [from, to] = workspaceColor('ws-abc');
    expect(from).toMatch(/^#[0-9A-F]{6}$/i);
    expect(to).toMatch(/^#[0-9A-F]{6}$/i);
  });

  it('returns the same colors for the same ID (deterministic)', () => {
    expect(workspaceColor('ws-abc')).toEqual(workspaceColor('ws-abc'));
  });

  it('returns different colors for different IDs (hash distributes)', () => {
    // Not guaranteed for all pairs, but holds for these well-separated IDs
    expect(workspaceColor('aaaa')).not.toEqual(workspaceColor('zzzz'));
  });
});

describe('workspaceInitials', () => {
  it('returns the first two characters uppercased', () => {
    expect(workspaceInitials('Aktualnosci')).toBe('AK');
  });

  it('returns a single character when the name is one character', () => {
    expect(workspaceInitials('X')).toBe('X');
  });

  it('returns an empty string for an empty name', () => {
    expect(workspaceInitials('')).toBe('');
  });
});
