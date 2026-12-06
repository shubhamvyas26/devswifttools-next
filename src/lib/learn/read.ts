// Read state lives in this browser only (privacy-first: nothing is sent to the server).
// Key kept from the old hub so readers keep their ticks.
export const READ_KEY = 'dst-blog-read';
export const READ_EVENT = 'dst-blog-read';
export function loadRead(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(READ_KEY) ?? '{}'); } catch { return {}; }
}
export function markRead(path: string) {
  const read = loadRead();
  if (read[path]) return;
  read[path] = Date.now();
  localStorage.setItem(READ_KEY, JSON.stringify(read));
  window.dispatchEvent(new Event(READ_EVENT));
}
