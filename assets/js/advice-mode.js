// Device preference; the profile storage adapter isolates lia_* per diary.
const KEY = 'lia_advice_mode';
export function adviceMode() {
  try { return localStorage.getItem(KEY) === 'progress' ? 'progress' : 'realistic'; }
  catch { return 'realistic'; }
}
export function saveAdviceMode(value) {
  if (value !== 'realistic' && value !== 'progress') return false;
  try { localStorage.setItem(KEY, value); return true; }
  catch { return false; }
}
