import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sportMetricGoalProgress,validSportMetricGoal} from '../../assets/js/sport-goals.js';
import {changesForSport,sportSettings} from '../../assets/js/sport-settings.js';
import {applyOps,applyRemoteOps} from '../../assets/js/core.js';
import {backupOk} from '../../assets/js/backup-validate.js';

test('SP-12: exact goal boundary counts only a recorded hold for the same movement in the same sport',()=>{
  const goal={type:'hold',movement:'Планка',seconds:45};
  const hold=(sport,name,s)=>({sport,blocks:[{kind:'holds',items:[{name,s}]}]});
  const data=[hold('yoga','планка',44),hold('yoga','МОСТ',90),hold('pilates','Планка',90)];
  assert.equal(validSportMetricGoal('yoga',goal),true);
  assert.deepEqual(sportMetricGoalProgress(data,'yoga',goal),{value:44,target:45,done:false});
  assert.deepEqual(sportMetricGoalProgress([...data,hold('yoga',' Планка ',45)],'yoga',goal),{value:45,target:45,done:true});
});
test('SP-12: rounds require the recorded kind, duration and rest; no estimate is used',()=>{
  const goal={type:'rounds',kind:'box',count:5,work:180,rest:45};
  const round=(kind,n,work=180,rest=45)=>({sport:'combat',kind,blocks:[{kind:'rounds',n,work,rest}]});
  const earlier=[round('box',4),round('box',10,120),round('box',12,180,60),round('mma',6)];
  assert.deepEqual(sportMetricGoalProgress(earlier,'combat',goal),{value:4,target:5,done:false});
  assert.equal(sportMetricGoalProgress([...earlier,round('box',5)],'combat',goal).done,true);
});
test('SP-13: disabling a sport retains past answers and independent concurrent fields, even through backup',()=>{
  const profile={sports:[{id:'strength',freq:4,coach:true},{id:'run',freq:3,goal:'5 км за 25:00'}]};
  const st={v:2,workouts:[],body:[],profile};
  const goalChange={t:'sport-settings',changes:changesForSport(profile,'run',{goal:'10 км без остановки'})};
  const after=applyOps(st,[{t:'sport-settings',remove:['run'],add:['yoga']},{t:'sport-settings',changes:changesForSport(profile,'strength',{freq:2})}]);
  const merged=applyRemoteOps(after,[goalChange]);
  assert.equal(merged.profile.sports.some(x=>x.id==='run'),false);
  assert.equal(sportSettings(merged.profile,'run').goal,'10 км без остановки');
  assert.equal(sportSettings(merged.profile,'run').freq,3);
  assert.equal(sportSettings(merged.profile,'strength').freq,2);
  const restored=JSON.parse(JSON.stringify(merged));
  assert.equal(backupOk(restored),true);
  assert.equal(applyOps(restored,[{t:'sport-settings',add:['run']}]).profile.sports.find(x=>x.id==='run').goal,'10 км без остановки');
});
