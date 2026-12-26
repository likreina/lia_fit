// Отдельные страницы сайта (калькулятор, сравнения): меню на телефоне — как на главной, и запоминание языка.
const menu = document.getElementById('menu'), btn = document.getElementById('menuBtn');
btn.addEventListener('click', () => btn.setAttribute('aria-expanded', String(menu.classList.toggle('on'))));
for (const a of document.querySelectorAll('a[data-lang-link]')) a.addEventListener('click', () => {
  try { localStorage.setItem('lia_lang', a.dataset.langLink); } catch (e) { /* приватный режим */ }
});
