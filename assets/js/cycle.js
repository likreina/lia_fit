// Учёт цикла — по желанию и только на этом устройстве (localStorage, не уходит в data.json).
// Фазы — приблизительная модель по средней длине; ориентир, а не медицинский прогноз.
export function phaseOf(start, len, today) {
  if (!start || !(len >= 21 && len <= 40)) return null;
  const d = Math.floor((Date.parse(today) - Date.parse(start)) / 864e5);
  if (d < 0) return null;
  const day = d % len + 1, ov = len - 14;
  const phase = day <= 5 ? 'menses' : day < ov - 1 ? 'follicular' : day <= ov + 1 ? 'ovulation' : 'luteal';
  const names = {menses: 'менструация', follicular: 'фолликулярная фаза', ovulation: 'около овуляции', luteal: 'лютеиновая фаза'};
  const notes = {
    menses: 'Ориентируйся на самочувствие: можно снизить объём, если есть дискомфорт.',
    follicular: 'Многим в эти дни легче даются тяжёлые подходы — подходящее время для рекордов.',
    ovulation: 'Самочувствие обычно хорошее; следи за техникой в тяжёлых подходах.',
    luteal: 'Аппетит и вес на весах могут расти из-за воды — это нормально, смотри тренд за месяц.',
  };
  return {day, len, phase, name: names[phase], note: notes[phase]};
}
