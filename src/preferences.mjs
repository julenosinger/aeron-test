const prefix = 'aureon.v1.';
/** @type {Map<string,string>} */
const memory = new Map();

/** @param {string} key */
export function get(key) {
 if (memory.has(key)) return memory.get(key) ?? null;
 try { return globalThis.localStorage.getItem(prefix + key); }
 catch { return null; }
}

/** @param {string} key @param {string} value */
export function put(key, value) {
 try {
  globalThis.localStorage.setItem(prefix + key, value);
  memory.delete(key);
 } catch {
  // An unavailable or full storage area must not undo a preference in this tab.
  memory.set(key, value);
 }
}
