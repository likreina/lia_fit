// Q16 point-in-time check. This is not a startup fence and must not be used
// alone to authorize a storage operation.
export function onlyDiaryWindow({worker = globalThis.navigator?.serviceWorker,
  channel = () => new MessageChannel(), timeout = 500, build, nonce} = {}){
  const versioned = build !== undefined || nonce !== undefined;
  return new Promise(resolve => {
    const controller = worker?.controller;
    if (!controller || !Number.isFinite(timeout) || timeout <= 0) return resolve(false);
    if (versioned && (typeof build !== 'string' || !/^[a-f0-9]{10}$/.test(build) ||
      typeof nonce !== 'string' || !/^[a-f0-9-]{36}$/.test(nonce))) return resolve(false);
    const type = versioned ? 'device-census-v2' : 'device-census-v1';
    let ports, timer, done = false;
    const finish = value => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { ports?.port1.close(); ports?.port2.close(); } catch { /* already detached */ }
      resolve(value === true);
    };
    try {
      ports = channel();
      ports.port1.onmessage = event => finish(worker.controller === controller &&
        event.data?.type === type && event.data.exclusive === true &&
        (!versioned || event.data.build === build && event.data.nonce === nonce));
      ports.port1.onmessageerror = () => finish(false);
      timer = setTimeout(() => finish(false), timeout);
      controller.postMessage(versioned ? {type,build,nonce} : {type},[ports.port2]);
    } catch { finish(false); }
  });
}
