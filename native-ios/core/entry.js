// В JavaScriptCore нет части браузерных функций, которыми пользуются модули сайта.
import {call} from './api.js';

if (!globalThis.structuredClone) globalThis.structuredClone = v => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
if (!globalThis.crypto?.randomUUID) globalThis.crypto = {randomUUID: () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'
  .replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); })};
if (!globalThis.queueMicrotask) globalThis.queueMicrotask = fn => { Promise.resolve().then(fn); };
globalThis.StrebivoCore = {call};
