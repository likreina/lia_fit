// Общий запрос к Supabase без SDK. Ошибка несёт status и code, чтобы экран выбрал понятный текст.
export const fail = (code, status) => Object.assign(new Error(status ? `Account ${status}: ${code}` : `Account: ${code}`), {code, status});

export async function request({url, key, fetch: f = globalThis.fetch}, path, {method = 'POST', token, body, prefer} = {}) {
  const headers = {apikey: key};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';
  if (prefer) headers.Prefer = prefer;
  const r = await f(url + path, {method, headers, body: body && JSON.stringify(body), cache: 'no-store'});
  const text = await r.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch (e) { if (r.ok) throw e; }
  if (!r.ok) throw fail(json?.error_code || json?.code || 'request_failed', r.status);
  return json;
}
