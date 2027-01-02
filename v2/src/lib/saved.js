// Shared with the first version, which stores the visitor's region under the same key. Storage can be blocked.
export const savedRegion = {
  get: () => { try { return localStorage.getItem('duchamp.region'); } catch { return null; } },
  set: name => { try { localStorage.setItem('duchamp.region', name); } catch { /* not saved */ } },
};
