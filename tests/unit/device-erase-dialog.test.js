import assert from 'node:assert/strict';
import test from 'node:test';
import {bindDeviceEraseDialog} from '../../assets/js/v2/device-erase-dialog.js';

class Element extends EventTarget {
  constructor(doc, tagName) {
    super();
    Object.assign(this, {doc, tagName, children: [], attributes: new Map(), textContent: '', value: ''});
  }
  append(...nodes) { nodes.forEach(node => { node.parent = this; this.children.push(node); }); }
  setAttribute(key, value) { this.attributes.set(key, value); }
  focus() { this.doc.activeElement = this; }
  showModal() { this.open = true; }
  close() { this.open = false; this.dispatchEvent(new Event('close')); }
  remove() { this.parent.children = this.parent.children.filter(node => node !== this); }
  async click() {
    if (!this.disabled) this.dispatchEvent(new Event('click'));
    await new Promise(resolve => setImmediate(resolve));
  }
  typeWord(value) { this.value = value; this.dispatchEvent(new Event('input')); }
}

function fixture({lang = 'ru', hasPending = true, result, backup} = {}) {
  const doc = {createElement: tag => new Element(doc, tag)};
  doc.body = doc.createElement('body');
  const opener = doc.createElement('button');
  opener.isConnected = true;
  doc.body.append(opener);
  opener.focus();
  const calls = [], decisions = [];
  const open = bindDeviceEraseDialog({
    doc, locale: () => lang,
    downloadBackup: scope => { calls.push(['backup', scope]); return backup ? backup() : true; },
    erase: (scope, choices) => { calls.push(['erase', scope]); decisions.push(choices); return result ? result() : true; },
  });
  const selection = {scope: 'diary:A', diaryName: '<selected>', hasPending};
  assert.equal(open(selection), true);
  const dialog = doc.body.children.at(-1);
  const [remove, cancel, download] = [
    dialog.children.find(el => el.className === 'device-erase-actions').children[1],
    dialog.children.find(el => el.className === 'device-erase-actions').children[0],
    dialog.children.find(el => el.tagName === 'button'),
  ];
  const check = suffix => {
    const found=dialog.children.find(el=>el.htmlFor?.endsWith(suffix))?.children[0];
    found.checked=true;found.dispatchEvent(new Event('change'));
  };
  return {doc, opener, calls, decisions, dialog, open, selection, remove, cancel, download, check,
    input: dialog.children.find(el => el.tagName === 'input'), status: dialog.children.at(-1)};
}

test('scoped warning, safe initial focus, no deletion on backup or cancel', async () => {
  const {doc, opener, calls, dialog, input, remove, cancel, download} = fixture();
  assert.equal(doc.activeElement, cancel);
  assert.match(dialog.children[2].textContent, /Остальные дневники.*GitHub/);
  assert.equal(dialog.children[1].textContent, '<selected>');
  assert.match(dialog.children[3].textContent, /Неотправленные изменения будут потеряны/);
  assert.match(dialog.attributes.get('aria-describedby'), /-effect .*?-pending$/);
  assert.equal(remove.disabled, true);
  await remove.click();
  input.typeWord('Удалить');
  await remove.click();
  input.typeWord('УДАЛИТЬ');
  await download.click();
  await cancel.click();
  assert.deepEqual(calls, [['backup', 'diary:A']]);
  assert.equal(doc.activeElement, opener);
  assert.equal(dialog.open, false);
  assert.equal(doc.body.children.length, 1);
});

test('local confirmation words, exact text, and connected selected scope', async () => {
  for (const [lang, word] of [['ru-RU', 'УДАЛИТЬ'], ['en-US', 'DELETE'], ['de-DE', 'LÖSCHEN']]) {
    const {dialog, input, remove, calls, decisions, open, selection, check} = fixture({lang, hasPending: false});
    assert.doesNotMatch(dialog.attributes.get('aria-describedby'), /-pending/);
    assert.equal(open({...selection, scope: 'diary:B'}), false);
    input.typeWord(word + ' ');
    assert.equal(remove.disabled, true);
    input.typeWord(word);
    assert.equal(remove.disabled, true);
    check('-skip');
    assert.equal(remove.disabled, false);
    await remove.click();
    assert.deepEqual(calls, [['erase', 'diary:A']]);
    assert.equal(decisions[0].typed, word);
    assert.deepEqual(decisions[0].backup, {choice:'skip',explicitSkip:true});
    assert.equal(decisions[0].acceptedPending, false);
    assert.equal(dialog.open, false);
  }
});

test('pending execution rejects repeat and escape, then failure requires fresh confirmation', async () => {
  let finish;
  const {doc, calls, decisions, dialog, input, remove, cancel, download, status, check} = fixture({
    result: () => new Promise(resolve => { finish = resolve; }),
  });
  input.typeWord('УДАЛИТЬ');
  check('-skip');
  assert.equal(remove.disabled,true);
  check('-loss');
  await remove.click();
  assert.equal(decisions[0].acceptedPending,true);
  assert.equal(dialog.attributes.get('aria-busy'), 'true');
  assert.equal(input.readOnly, true);
  const escape = new Event('cancel', {cancelable: true});
  assert.equal(dialog.dispatchEvent(escape), false);
  await Promise.all([remove.click(), cancel.click(), download.click()]);
  assert.deepEqual(calls, [['erase', 'diary:A']]);
  finish(false);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(dialog.open, true);
  assert.equal(input.value, '');
  assert.equal(remove.disabled, true);
  assert.equal(doc.activeElement, input);
  assert.match(status.textContent, /Не удалось/);
  input.typeWord('УДАЛИТЬ');
  await remove.click();
  finish(true);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(dialog.open, false);
  assert.deepEqual(calls, [['erase', 'diary:A'], ['erase', 'diary:A']]);
});

test('backup rejection and an unverified scope do not erase', async () => {
  const {dialog, download, calls, status} = fixture({backup() { throw new Error('private'); }});
  await download.click();
  assert.match(status.textContent, /Не удалось скачать/);
  assert.doesNotMatch(status.textContent, /private/);
  assert.equal(dialog.open, true);
  const open = bindDeviceEraseDialog({doc: dialog.doc, locale: () => 'ru', erase: assert.fail});
  assert.equal(open({scope: 'diary:A'}), false);
  assert.equal(open({scope: null, hasPending: false}), false);
  assert.deepEqual(calls, [['backup', 'diary:A']]);
});
