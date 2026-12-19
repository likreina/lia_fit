import {groups} from '../core.js';
import {renderDiaryHeader,renderDiaryCatalogControls} from './diary-shell-controls.js';
import {renderStrengthPanel} from './strength-panel-ui.js';

// One visual refresh. The app supplies state and route-owned actions; each panel owns its markup.
export function renderDiaryScreens({
  root,query,setHTML,strengthSort,workouts,profileName,sportSwitch,applySportContext,
  catalogGym,applyCatalog,strengthOptions,applyStrengthSelection,renderDetail,
  refreshJournal,secondary,renderActivity,lastBW,renderWellness,renderOverview,
}){
  strengthSort.refresh();
  const strengthGroups=groups(workouts());
  renderDiaryHeader({query,setHTML,workouts:workouts(),profileName:profileName(),sportSwitch});
  applySportContext();
  // A context change can synchronously change the visible exercise catalogue.
  applyCatalog(renderDiaryCatalogControls({query,setHTML,workouts:workouts(),gymF:catalogGym()}));
  const strength=renderStrengthPanel({
    query,root,setHTML,workouts:workouts(),strengthGroups,...strengthOptions(),mode:strengthSort.mode,
  });
  // Detail reads the selected program interval through the caller's range getter.
  applyStrengthSelection(strength);
  renderDetail(strength.group,strength.scopedGroup);
  refreshJournal();
  for(const refresh of secondary) refresh();
  renderActivity(lastBW());
  const tab=root.documentElement.dataset.tab;
  renderWellness(tab==='health'||tab==='recovery'?tab:'none');
  renderOverview();
}
