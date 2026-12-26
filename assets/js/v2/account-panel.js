// Окно «Аккаунт»: вход, перенос дневника, код восстановления. Решения о данных — в account/diary-account.js.
import {SUPABASE, TURNSTILE_SITEKEY} from '../supabase-config.js';
import {createAuth} from '../account/auth.js';
import {createCloudDiary} from '../account/cloud-diary.js';
import {createDiaryAccount, DK} from '../account/diary-account.js';
import {explain, captchaGate} from '../admin/login.js';
import {reconcile, seal, localStamp} from '../vault.js';

const ERRORS = {
  bad_code: 'Код не подошёл. Проверь, что он переписан целиком.',
  conflict: 'В аккаунте уже есть дневник. Закрой окно и открой снова.',
  verify_failed: 'Дневник в аккаунте не совпал с отправленным. Перенос не завершён, всё осталось как было.',
  vault_locked: 'Личные данные не расшифровались этим ключом GitHub. Перенос остановлен, чтобы их не потерять.',
  unsynced: 'Сначала дождись «Сохранено»: есть неотправленные изменения.',
};

export function createAccountPanel({query: $, ls, tr, openOv, closeOv, t: fill, getPersistence, getState, available, space, github, reload = () => location.reload()}) {
  const enabled = available && !!SUPABASE.url;
  let auth = null, account = null;
  if (enabled) {
    auth = createAuth({...SUPABASE, fetch: (...a) => fetch(...a), storage: localStorage});
    account = createDiaryAccount({auth, storage: localStorage, cloud: createCloudDiary({...SUPABASE, fetch: (...a) => fetch(...a), auth, space})});
  }
  const on = enabled && account.on();
  // Кто не вошёл, видит только экран входа. Дневник прячется стилем (account.css), а не окном:
  // такой экран нельзя закрыть крестиком, Escape или кнопкой «Назад». Защита самих данных — на сервере.
  const signedIn = () => { const u = auth.user(); return !!u && (!account.on() || u.id === ls.get('lia_acc')); };
  const locked = enabled && !signedIn();
  if (locked) document.documentElement.classList.add('locked');
  // без ключа GitHub переносить нечего: дневник в аккаунте просто создаётся
  const fresh = () => !getPersistence()?.token;
  let step = 'in', move = null, busy = false, token = '', state = TURNSTILE_SITEKEY ? 'wait' : 'off', widget = null, loaded = false;

  const say = text => { $('#acmsg').textContent = text ? tr(text) : ''; };
  const GO = {in: 'Войти', move: 'Перенести дневник', code: 'Перенести', unlock: 'Открыть дневник', on: 'Готово', fresh: 'Готово'};
  const TITLE = {in: 'Вход в дневник', move: 'Перенос дневника', code: 'Код восстановления', unlock: 'Открыть дневник', on: 'Аккаунт', fresh: 'Код восстановления'};
  function show(next) {
    step = next;
    const first = fresh();
    $('#acvt').textContent = tr(next === 'move' && first ? 'Первый вход' : TITLE[next]);
    $('#acmoveold').hidden = first;
    $('#acmovenew').hidden = !first;
    const user = auth.user();
    $('#acin').hidden = step !== 'in';
    $('#acmove').hidden = step !== 'move';
    $('#accode').hidden = !['code', 'fresh'].includes(step);
    $('#acunlock').hidden = step !== 'unlock';
    $('#acon').hidden = step !== 'on';
    $('#acwho').textContent = user ? fill('Вход: {0}', user.email) : '';
    $('#acout').hidden = !user;
    $('#acnew').hidden = step !== 'on';
    $('#acgo').textContent = tr(first && step === 'move' ? 'Создать дневник' : first && step === 'code' ? 'Создать' : GO[step]);
    $('#acsaved').checked = false;
    $('#acshow').checked = false; $('#acpass').type = 'password';
    $('#acgo').disabled = step === 'code' || step === 'fresh';
  }
  // какой шаг нужен вошедшему человеку
  async function next() {
    if (!auth.user()) return show('in');
    if (on && account.user()?.id === ls.get('lia_acc')) return show('on');
    show((await account.exists()) ? 'unlock' : 'move');
  }

  const captchaFailed = () => { state = 'failed'; token = ''; };
  function loadCaptcha() {
    if (loaded || !TURNSTILE_SITEKEY) return;
    loaded = true;
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onload = () => {
      try {
        widget = window.turnstile.render('#accaptcha', {sitekey: TURNSTILE_SITEKEY,
          callback: x => { token = x; state = 'ready'; },
          'expired-callback': () => { token = ''; state = 'wait'; },
          'error-callback': () => { captchaFailed(); return true; }});
      } catch (e) { captchaFailed(); }
    };
    script.onerror = captchaFailed;
    document.head.append(script);
  }

  // Свежий полный дневник для переноса: из GitHub, если ключ есть, иначе с этого устройства.
  async function source(key) {
    const p = getPersistence();
    let diary = getState();
    if (p.token) {
      await p.sync();
      if (p.pendingCount || p.localFailed) throw Object.assign(new Error('unsynced'), {code: 'unsynced'});
      diary = (await github.getRemote(p.token)).data;
    }
    const old = diary.profile?.vault;
    // сначала личные поля должны оказаться на устройстве в свежем виде
    if (old?.c && (!p.token || (await reconcile(p.token, old))?.failed)) throw Object.assign(new Error('vault'), {code: 'vault_locked'});
    const profile = {...diary.profile};
    delete profile.vault;
    if (localStamp()) profile.vault = await seal(key);
    return {...diary, profile};
  }

  const act = {
    async in() {
      if (!$('#acmail').value.trim() || !$('#acpass').value) return say('Введи почту и пароль.');
      const gate = captchaGate(state, token);
      if (!gate.send) return say(gate.message);
      try {
        await auth.signInPassword($('#acmail').value, $('#acpass').value, gate.token);
      } catch (e) {
        // выделяем, чтобы новый ввод заменил прежний, а не дописался к нему
        $('#acpass').select();
        throw e;
      } finally {
        if (widget != null && state !== 'failed') { token = ''; state = 'wait'; window.turnstile.reset(widget); }
      }
      $('#acpass').value = '';
      // на уже перенесённом устройстве после входа остаётся только отправить накопленное
      if (on && auth.user().id === ls.get('lia_acc')) return reload();
      await next();
    },
    async move() {
      move = account.prepareMove();
      $('#accodev').textContent = move.code;
      show('code');
    },
    async code() {
      await move.upload(await source(move.key));
      ls.del('lia_rsha');
      reload();
    },
    async unlock() {
      await account.unlock($('#ackey').value);
      // личные поля из аккаунта главнее того, что успели ввести на новом устройстве
      ls.del('lia_vts'); ls.del('lia_rsha');
      reload();
    },
    async on() { closeOv($('#acv')); },
    async fresh() { closeOv($('#acv')); },
  };

  async function run(fn) {
    if (busy) return;
    busy = true; say(''); $('#acgo').disabled = true;
    try { await fn(); } catch (e) {
      say(ERRORS[e.code] || explain(e, step !== 'in'));
      if (e.status === 401 || e.refreshLost) show('in');
    } finally {
      busy = false;
      $('#acgo').disabled = (step === 'code' || step === 'fresh') && !$('#acsaved').checked;
    }
  }
  function open() {
    say(''); openOv($('#acv')); loadCaptcha();
    show(auth.user() ? (on ? 'on' : 'move') : 'in');
    run(next);
  }

  function gate() {
    $('#acv').classList.add('on');
    loadCaptcha();
    show('in');
    run(next);
  }

  function bind() {
    if (!enabled) return;
    if (locked) gate();
    $('#accrow').hidden = false;
    const direct = $('#profacc');
    direct.hidden = false; direct.onclick = open;
    if (on) direct.textContent = tr('Аккаунт');
    // ссылка «Войти» снаружи приложения: app/?login
    if (!locked && !on && new URLSearchParams(location.search).has('login')) queueMicrotask(open);
    if (on) $('#accopen').textContent = tr('Аккаунт');
    // без ключа GitHub переносить нечего: это просто вход
    else if (!getPersistence().token) $('#accopen').textContent = tr('Войти в аккаунт');
    $('#accopen').onclick = () => { closeOv($('#sv')); open(); };
    $('#acform').addEventListener('submit', e => { e.preventDefault(); run(act[step]); });
    $('#acshow').onchange = e => { $('#acpass').type = e.target.checked ? 'text' : 'password'; };
    $('#acsaved').onchange = e => { $('#acgo').disabled = !e.target.checked; };
    $('#acout').onclick = () => run(async () => {
      await auth.signOut(); move = null;
      // после выхода из открытого дневника он снова закрывается экраном входа
      if (!locked) return reload();
      loadCaptcha(); show('in');
    });
    $('#acnew').onclick = () => run(async () => { $('#accodev').textContent = await account.renewCode(); show('fresh'); });
  }

  return {
    on, open, bind,
    offered: () => enabled && !on && !getPersistence()?.token,
    remote: on ? {getRemote: account.getRemote, putRemote: account.putRemote, tokenKey: DK,
      messages: {auth: 'Войди в аккаунт снова. Изменения пока на устройстве.', offline: 'Сохранено на устройстве. Аккаунт недоступен.'}} : null,
  };
}
