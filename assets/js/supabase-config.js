// Адрес проекта Supabase и его публикуемый ключ (он открытый по замыслу: доступ ограничивают правила базы).
// Без адреса админка работает черновиком в этом браузере и на сайт ничего не отправляет.
export const SUPABASE = {url: 'https://uxszfkawurvnsxohkgrg.supabase.co', key: 'sb_publishable_nKlj1boc-u_9gb4VxIjITQ_MffaFD_j'};
// картинки из админки: открытая корзина content в хранилище Supabase
export const imageUrl = name => `${SUPABASE.url}/storage/v1/object/public/content/${name}`;
// Публичный sitekey Cloudflare Turnstile для входа в админку. Пустая строка выключает проверку от ботов.
// CAPTCHA в кабинете Supabase включать только после выпуска с заполненным ключом, иначе вход сломается.
export const TURNSTILE_SITEKEY = '0x4AAAAAAHA_lrSEHmWlu6DX';
