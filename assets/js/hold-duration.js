// A timed set stores whole seconds. The legacy numeric entry still works.
export const MAX_HOLD_SECONDS = 86399;
export function parseHoldDuration(value) {
  const text = String(value ?? '').trim();
  const clock = /^(\d{1,4}):([0-5]\d)$/.exec(text);
  const seconds = clock ? Number(clock[1])*60+Number(clock[2]) : /^\d{1,5}$/.test(text) ? Number(text) : NaN;
  return Number.isSafeInteger(seconds) && seconds>=0 && seconds<=MAX_HOLD_SECONDS ? seconds : null;
}
export function formatHoldDuration(value) {
  const seconds = parseHoldDuration(value);
  if(seconds==null)return '';
  return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
