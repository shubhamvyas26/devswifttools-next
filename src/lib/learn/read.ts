// Read state lives in this browser only (privacy-first: nothing is sent to the server).
// Key kept from the old hub so readers keep their ticks.
export const READ_KEY = 'dst-blog-read';
export const READ_EVENT = 'dst-blog-read';
export function loadRead(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(READ_KEY) ?? '{}'); } catch { return {}; }
}
/** Mark or unmark one path. The same store holds lessons, visited subjects and stops marked done (`stop:<id>`). */
export function setRead(path: string, on: boolean) {
  const read = loadRead();
  if (!!read[path] === on) return;
  if (on) read[path] = Date.now();
  else delete read[path];
  localStorage.setItem(READ_KEY, JSON.stringify(read));
  window.dispatchEvent(new Event(READ_EVENT));
}
export const markRead = (path: string) => setRead(path, true);
export const stopKey = (id: string) => `stop:${id}`;
