// Окно «Профиль сообщества»: правка своего профиля и вид «как меня видят».
import {SPORTS, SPORTS_PICK, EXP} from '../session.js';
import {explain} from '../admin/login.js';
import {PHOTO_PREFIX} from '../account/community.js';

const ROLE_NAMES = {athlete: 'Спортсмен', coach: 'Тренер', client: 'Клиент зала'};
const ERRORS = {
  short_nick: 'Имя — от 3 знаков.',
  nick_taken: 'Это имя уже занято.',
  bad_photo: 'Не получилось прочитать фото. Возьми другое.',
};

// Квадрат 256 px из середины снимка. Перерисовка на холсте убирает из файла место съёмки и прочие метки.
async function avatar(file) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch (e) { throw Object.assign(new Error('photo'), {code: 'bad_photo'}); }
  const side = Math.min(bmp.width, bmp.height), c = document.createElement('canvas');
  c.width = c.height = 256;
  c.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 256, 256);
  bmp.close?.();
  return c.toDataURL('image/jpeg', .8);
}

export function createCommunityPanel({query: $, tr, openOv, closeOv, community, roles}) {
  let photo = '', myRoles = [], busy = false, ready = false;
  const say = text => { $('#cpmsg').textContent = text ? tr(text) : ''; };
  // под полем имени: подсказка, а после отказа — сама ошибка на её месте
  const nickHint = error => {
    const el = $('#cpnickhint');
    el.textContent = tr(error || 'От 3 до 24 знаков');
    el.classList.toggle('flag', !!error);
    el.setAttribute('role', error ? 'alert' : 'note');
    $('#cpnick').setAttribute('aria-invalid', String(!!error));
  };
  const chip = (group, id, name, on) => `<button type="button" class="chip" data-cp${group}="${id}" aria-pressed="${on}">${tr(name)}</button>`;
  const picked = group => [...document.querySelectorAll(`[data-cp${group}][aria-pressed=true]`)].map(b => b.getAttribute(`data-cp${group}`));

  function setPhoto(value) {
    photo = value.startsWith(PHOTO_PREFIX) ? value : '';
    for (const img of [$('#cpphoto'), $('#cpvphoto')]) { img.hidden = !photo; if (photo) img.src = photo; else img.removeAttribute('src'); }
    $('#cpnophoto').hidden = !photo;
  }
  function fill(p) {
    $('#cpnick').value = p?.nick ?? '';
    $('#cpcity').value = p?.city ?? '';
    $('#cpabout').value = p?.about ?? '';
    $('#cpgoals').value = p?.goals ?? '';
    $('#cpvisible').checked = !!p?.visible;
    $('#cpsports').innerHTML = SPORTS_PICK.map(s => chip('sport', s.id, s.n, !!p?.sports.includes(s.id))).join('');
    $('#cpexp').innerHTML = EXP.map(([id, name]) => chip('exp', id, name, p?.exp === id)).join('');
    setPhoto(p?.photo ?? '');
  }
  const read = () => ({nick: $('#cpnick').value, city: $('#cpcity').value, about: $('#cpabout').value, goals: $('#cpgoals').value,
    exp: picked('exp')[0] ?? '', sports: picked('sport'), photo, visible: $('#cpvisible').checked});

  function view(on) {
    say(''); nickHint();
    $('#cpedit').hidden = on; $('#cpview').hidden = !on;
    $('#cpsave').hidden = on; $('#cplook').textContent = tr(on ? 'Вернуться к правке' : 'Как меня видят');
    if (!on) return;
    const p = read();
    $('#cpvnick').textContent = p.nick.trim() || '—';
    const line = (id, text) => { const el = $(id); el.textContent = text; el.hidden = !text; };
    line('#cpvmeta', [p.city.trim(), ...myRoles.map(r => tr(ROLE_NAMES[r]))].filter(Boolean).join(' · '));
    line('#cpvsports', [...p.sports.map(id => tr(SPORTS.find(s => s.id === id)?.n ?? '')), tr(EXP.find(x => x[0] === p.exp)?.[1] ?? '')].filter(Boolean).join(' · '));
    line('#cpvabout', p.about.trim());
    line('#cpvgoals', p.goals.trim());
    $('#cpvgoalsh').hidden = !p.goals.trim();
    $('#cpvhidden').hidden = p.visible;
  }

  async function run(fn) {
    if (busy) return;
    busy = true; say(''); nickHint(); $('#cpsave').disabled = true;
    try { await fn(); } catch (e) {
      // ошибку имени внизу длинной формы не видно: она встаёт под самим полем
      if (e.code === 'short_nick' || e.code === 'nick_taken') { const f = $('#cpnick'); nickHint(ERRORS[e.code]); f.focus({preventScroll: true}); f.scrollIntoView({block: 'center'}); }
      else say(ERRORS[e.code] || explain(e, true));
    }
    finally { busy = false; $('#cpsave').disabled = !ready; }
  }
  async function open() {
    // пока профиль не прочитан, сохранять нельзя: пустая форма затёрла бы сохранённое
    ready = false; fill(null); view(false); openOv($('#cpv'));
    await run(async () => {
      fill(await community.load());
      myRoles = (await roles.load().catch(() => null)) ?? [];
      ready = true;
    });
  }

  function bind(button) {
    button.onclick = open;
    $('#cpform').addEventListener('submit', e => {
      e.preventDefault();
      if (ready && !$('#cpsave').hidden) run(async () => { await community.save(read()); closeOv($('#cpv')); });
    });
    $('#cpform').addEventListener('click', e => {
      const b = e.target.closest('[data-cpsport],[data-cpexp]');
      if (!b) return;
      const on = b.getAttribute('aria-pressed') !== 'true';
      if (b.dataset.cpexp) for (const x of document.querySelectorAll('[data-cpexp]')) x.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-pressed', String(on));
    });
    $('#cpnick').oninput = () => nickHint();
    $('#cpfile').onchange = e => {
      const [file] = e.target.files;
      e.target.value = '';
      if (file) run(async () => setPhoto(await avatar(file)));
    };
    $('#cpnophoto').onclick = () => setPhoto('');
    $('#cplook').onclick = () => view($('#cpview').hidden);
  }
  return {bind, open};
}
