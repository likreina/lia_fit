// Вход в админку без DOM: какой текст показать при ошибке и можно ли отправлять форму.

// e.status и e.code — из account/request.js (код ошибки Supabase Auth в error_code)
export function explain(e, signedIn = false) {
  if (e?.code === 'captcha_failed') return 'Проверка от ботов не прошла. Пройди её ещё раз и нажми «Войти».';
  if (e?.status === 429) return 'Слишком много попыток входа. Подожди пару минут и попробуй снова.';
  if (e?.status === 400 && !signedIn) return 'Неверная почта или пароль.';
  if (e?.status === 401 || e?.code === 'signed_out') return 'Вход закончился. Войди ещё раз.';
  if (e?.status === 403) return 'У этой учётной записи нет прав на правку.';
  return 'Не получилось связаться с базой. Проверь интернет и попробуй ещё раз.';
}

// Проверку от ботов решает сервер (CAPTCHA в Supabase Auth), страница её только показывает.
// state: 'off' — ключа нет; 'wait' — виджет грузится; 'ready' — есть ответ; 'failed' — виджет не загрузился
// или не работает на этом адресе. При 'failed' форма уходит без ответа: если сервер требует проверку,
// он откажет с captcha_failed, а если не требует — вход не должен ломаться из-за виджета.
export function captchaGate(state, token) {
  if (state === 'wait' && !token) return {send: false, message: 'Дождись проверки от ботов и нажми «Войти» ещё раз.'};
  return {send: true, token: state === 'ready' ? token || undefined : undefined};
}
