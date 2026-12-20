import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHoldDuration,formatHoldDuration} from '../../assets/js/hold-duration.js';

test('Hold input stores exact seconds and rejects invalid clock components',()=>{
  assert.equal(parseHoldDuration('01:30'),90);
  assert.equal(parseHoldDuration('90'),90);
  for(const value of ['01:60','-1','1.5','0:5','9999:00',''])assert.equal(parseHoldDuration(value),null);
  assert.equal(formatHoldDuration(33),'00:33');
  assert.equal(formatHoldDuration(90),'01:30');
  assert.equal(formatHoldDuration(''),'');
});
