// «Поделиться тренировкой»: системное меню на телефоне (Web Share), иначе — копия текста в буфер обмена
import {fmt, dLong, prsOf, live} from './core.js';

export function workoutText(w, W = []) {
  const lines = (w.items || []).map(i => `• ${i.ex} — ${i.s}×${i.r}${i.w > 0 ? ` · ${fmt(i.w)} кг` : ''}`);
  const ton = (w.items || []).reduce((t, i) => t + (i.w > 0 ? i.w * i.s * i.r : 0), 0);
  const prs = W.length ? prsOf(live(W), w) : [];
  return [`Тренировка ${dLong(w.date)}${w.gym ? ' · ' + w.gym : ''}${w.dur ? ` · ${w.dur} мин` : ''}`, ...lines,
    ton ? `Тоннаж: ${fmt(Math.round(ton))} кг` : '', prs.length ? `🏆 Рекорды: ${prs.map(p => p.ex).join(', ')}` : ''].filter(Boolean).join('\n');
}

export async function shareWorkout(w, W, flash) {
  const text = workoutText(w, W);
  if (navigator.share) {
    try { await navigator.share({title: 'Моя тренировка', text}); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
  }
  try { await navigator.clipboard.writeText(text); flash('Текст тренировки скопирован — вставь его в сообщение'); return 'copied'; } catch (e) { flash('Не получилось скопировать'); return 'fail'; }
}
