import test from 'node:test';
import assert from 'node:assert/strict';
import {periodVolume} from '../../assets/js/v2/recovery-facts.js';

const cycle={on:true,plen:5,periods:[{start:'2026-12-05',end:'2026-12-10'}]};
const workout=(date,w)=>({date,items:[{ex:'Жим лёжа',s:3,r:10,w}]});
const range=['2026-11-24','2026-12-21'];
const others=[workout('2026-12-01',40),workout('2026-12-15',40)];

test('объём в месячные не меньше 90% среднего остальных тренировок месяца — вывод есть', () => {
  const got=periodVolume(cycle,[workout('2026-12-05',36),workout('2026-12-09',42),...others],...range);
  assert.deepEqual(got,{start:'2026-12-05',end:'2026-12-10',n:2,min:1080,max:1260});
});

test('объём просел, мало тренировок или цикл выключен — вывода нет', () => {
  const low=[workout('2026-12-05',30),workout('2026-12-09',30),...others];
  assert.equal(periodVolume(cycle,low,...range),null);
  assert.equal(periodVolume(cycle,[workout('2026-12-05',40),...others],...range),null);
  assert.equal(periodVolume({...cycle,on:false},[workout('2026-12-05',40),workout('2026-12-09',40),...others],...range),null);
});

test('другой месяц в сравнение не входит', () => {
  const list=[workout('2026-12-05',40),workout('2026-12-09',40),workout('2026-11-28',80),workout('2026-12-01',40)];
  assert.equal(periodVolume(cycle,list,...range),null);
});
