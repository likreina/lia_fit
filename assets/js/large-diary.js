// Confirmed base only. Pending edits remain in the existing profile-specific queue.
export function largeDiary(key,state){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('strebivo-diary',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('snapshots');
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result, tx=db.transaction('snapshots',state?'readwrite':'readonly');
      const store=tx.objectStore('snapshots'), req=state?store.put(state,key):store.get(key);
      tx.oncomplete=()=>{db.close();resolve(req.result)};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
}
