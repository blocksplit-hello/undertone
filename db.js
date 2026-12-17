// Entries live in IndexedDB on this device only.
let opening;
const open = () => opening ??= new Promise((ok, no) => {
  const r = indexedDB.open('undertone', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('entries', { keyPath: 'id' });
  r.onsuccess = () => { r.result.onclose = () => { opening = null; }; ok(r.result); };
  r.onerror = () => { opening = null; no(r.error); };
});
async function run(mode, fn) {
  const db = await open();
  return new Promise((ok, no) => {
    const tx = db.transaction('entries', mode), req = fn(tx.objectStore('entries'));
    tx.oncomplete = () => ok(req?.result);
    tx.onerror = tx.onabort = () => no(tx.error);
  });
}
export const all = () => run('readonly', s => s.getAll());
export const put = list => run('readwrite', s => { for (const e of list) s.put(e); });
export const remove = id => run('readwrite', s => s.delete(id));
export const clear = () => run('readwrite', s => s.clear());

// Small settings and the unsaved draft
export const pref = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('undertone.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('undertone.' + k, JSON.stringify(v)); } catch { /* storage full or blocked */ } },
  del(k) { try { localStorage.removeItem('undertone.' + k); } catch { /* ignore */ } },
};
