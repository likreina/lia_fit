import test from 'node:test';
import assert from 'node:assert/strict';
import {activeMs,intervalAt,intervalPosition,intervalValue} from '../../assets/js/sections/workout/interval-timer.js';

const cfg={work:30,rest:15,n:3};

test('интервалы: работа, отдых и смена раунда', () => {
  assert.deepEqual(intervalAt(cfg,0),{phase:'work',round:1,left:30,span:30,total:120});
  assert.equal(intervalAt(cfg,30).phase,'rest');
  assert.equal(intervalAt(cfg,44).left,1);
  assert.deepEqual([intervalAt(cfg,45).round,intervalAt(cfg,45).phase],[2,'work']);
});

test('интервалы: после последнего раунда отдыха нет', () => {
  assert.equal(intervalAt(cfg,119).phase,'work');
  assert.equal(intervalAt(cfg,120).phase,'done');
  assert.equal(intervalAt({work:20,rest:0,n:2},20).round,2);
});

test('интервалы: пауза не идёт в зачёт, пропуск двигает отсчёт, но не длительность', () => {
  const live={t0:1000,iv:{off:5000,paused:0,skip:30}};
  assert.equal(activeMs(live,16000),10000);
  assert.equal(intervalPosition(live,16000),40);
  assert.equal(activeMs({...live,iv:{...live.iv,paused:11000}},99000),5000);
});

test('интервалы: пустые и неверные настройки заменяются прежним значением', () => {
  assert.equal(intervalValue('work',''),30);
  assert.equal(intervalValue('n','500',8),8);
  assert.equal(intervalValue('rest','0'),0);
});
