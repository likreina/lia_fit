// Confirmed snapshots, undo points and staged replacements. The queue stores references.
export const largeDiary=(key,state)=>snapshotRequest(key,state,false);
// Only dispose of a temporary replacement after its queue reference has been retired.
export const releaseReplacement=(key,id)=>snapshotRequest('pending:'+key+':'+id,undefined,true);
function snapshotRequest(key,state,remove){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('strebivo-diary',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('snapshots');
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result, tx=db.transaction('snapshots',state||remove?'readwrite':'readonly');
      const store=tx.objectStore('snapshots'), req=remove?store.delete(key):state?store.put(state,key):store.get(key);
      tx.oncomplete=()=>{db.close();resolve(req.result)};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
}
