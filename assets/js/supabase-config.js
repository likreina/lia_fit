// Адрес проекта Supabase и его публикуемый ключ (он открытый по замыслу: доступ ограничивают правила базы).
// Без адреса админка работает черновиком в этом браузере и на сайт ничего не отправляет.
export const SUPABASE = {url: 'https://uxszfkawurvnsxohkgrg.supabase.co', key: 'sb_publishable_nKlj1boc-u_9gb4VxIjITQ_MffaFD_j'};
// Публичный sitekey Cloudflare Turnstile для входа в админку. Пусто — проверки от ботов нет.
// CAPTCHA в кабинете Supabase включать только после выпуска с заполненным ключом, иначе вход сломается.
export const TURNSTILE_SITEKEY = '';
