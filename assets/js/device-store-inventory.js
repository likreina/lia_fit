// Q16 draft: classify *names* against an exact stable/TEST storage layout.
// No storage access (including reads), I/O, network, or erase authorization.
const PRIVATE_LOCAL=new Set([
  'lia_fit_v1','lia_fit_v1_body','lia_fit_v1_mus','lia_fit_v1_mc','lia_fit_v1_nut','lia_large',
  'lia_pend','lia_rsha','lia_restore_tx','lia_restore_undo','lia_vts',
  'lia_dk','lia_acc','lia_roles','lia_name','lia_cycle','lia_well','lia_health','lia_supps','lia_draft','lia_live','lia_actlive',
]);
const PROFILE_PREFS=new Set([
  'lia_onb','lia_disc','lia_ctx','lia_diary_mode','lia_today_visibility','lia_addburn','lia_gpt','lia_gpf',
  'lia_gper','lia_gfloc','lia_bper','lia_live_view','lia_pgmore','lia_rest','lia_restauto','lia_rests','lia_steps',
  'lia_jtools','lia_advice_mode',
]);
// lia_account — вход в аккаунт, lia_content — кэш текстов с сервера, lia_admin_draft — черновик
// правок админки (#255, #257). Не данные дневника: очистка устройства их не трогает, как и lia_tok.
const PROTECTED=new Set(['lia_tok','lia_lang','lia_theme','lia_profile','lia_profiles','lia_gymcache','lia_offcache','lia_room_probe',
  'lia_account','lia_content','lia_admin_draft','lia_items','lia_admin_items']);
// Отметки счётчика посещений (hit.js): не данные дневника.
const hitKey=/^lia_hit_(main|test)_(app|landing)$/;
const UUID='[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const roundKey=new RegExp('^lia_sport_round_'+UUID+'$');
const staging=new RegExp('^pending:(.+):(r'+UUID+')$');
const customId=/^p-[a-z0-9]+$/;
const fileName=/^lia_fit-data\/data(?:-test|-p-[a-z0-9]+)?\.json$/;
const liveKey=/^live:(?:main|test|p-[a-z0-9]+|T:test)$/;
const mediaChars=/^lia_photos(?:_test|_tbuild|_p-[a-z0-9]+)?$/;
const localName=/^(?:(t:|tb:|p-[a-z0-9]+:))?(lia_[a-z0-9_-]+)$/;
const unknown='unknown';
const protectedName='protected';
const currentData='current-profile-data';
const currentPreference='current-profile-preference';
const otherProfile='other-profile-or-channel';

function locations(scope){
  if(!scope||typeof scope!=='object'||typeof scope.profile!=='string') return null;
  const {channel,profile,testStorage}=scope;
  if(channel==='test'){
    if(profile!=='test'||!['isolated','separate-origin'].includes(testStorage)) return null;
    return {prefix:testStorage==='isolated'?'tb:':'t:', diary:'lia_fit-qa-data/data.json',live:'live:T:test',media:'lia_photos_tbuild'};
  }
  if(channel!=='stable'||testStorage!==undefined||!['main','test'].includes(profile)&&!customId.test(profile)) return null;
  const prefix=profile==='main'?'':profile==='test'?'t:':profile+':';
  const file=profile==='main'?'data.json':`data-${profile}.json`;
  return {prefix,diary:'lia_fit-data/'+file, live:'live:'+profile,media:profile==='main'?'lia_photos':'lia_photos_'+profile};
}
function knownDiary(name){
  return name==='lia_fit-qa-data/data.json'||fileName.test(name);
}
function snapshotName(key){
  if(typeof key!=='string') return null;
  const match=staging.exec(key);
  if(match) return knownDiary(match[1])?match[1]:null;
  const candidate=key.startsWith('restore-undo:')?key.slice('restore-undo:'.length):key;
  return knownDiary(candidate)?candidate:null;
}

/** Callers pass verified layout and names only, never objects containing values. */
export function deviceStoreInventory(scope){
  const own=locations(scope);
  return Object.freeze({
    supported:own!==null,
    classifyLocalStorage(name){
      if(!own||typeof name!=='string') return unknown;
      const parsed=localName.exec(name);
      if(!parsed) return unknown;
      const [,prefix='',key]=parsed;
      if(PROTECTED.has(key)||hitKey.test(key)) return protectedName;
      const data=PRIVATE_LOCAL.has(key)||roundKey.test(key), preference=PROFILE_PREFS.has(key);
      if(!data&&!preference) return unknown;
      return prefix===own.prefix?(data?currentData:currentPreference):otherProfile;
    },
    classifyIndexedDbKey(database,store,key){
      if(!own||typeof key!=='string') return unknown;
      if(database==='strebivo-diary'&&store==='snapshots'){
        const diary=snapshotName(key);
        return !diary?unknown:diary===own.diary?currentData:otherProfile;
      }
      if(database==='lia'&&store==='kv'&&liveKey.test(key)) return key===own.live?currentData:otherProfile;
      return unknown;
    },
    classifyMediaStore(database,store){
      if(!own||typeof database!=='string'||!mediaChars.test(database)||!['photos','videos'].includes(store)) return unknown;
      return database===own.media?currentData:otherProfile;
    },
  });
}
