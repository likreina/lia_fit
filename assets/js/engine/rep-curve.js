// Общая кривая нагрузки по повторам. Допуск к оценке 1ПМ задаётся отдельно.
export const repFactor = reps => {
  const r = Math.min(reps, 50);
  return r <= 20 ? 36 / (37 - r) : 36 / 17 + (r - 20) / 30;
};

// Рабочий эквивалент при одном числе повторов, не оценка максимума.
export function loadAtReps(w, from, to) {
  if (!(Number.isFinite(w) && w > 0) || ![from,to].every(r => Number.isInteger(r) && r >= 1 && r <= 50)) return null;
  return w * repFactor(from) / repFactor(to);
}
