import assert from 'node:assert/strict';
import test from 'node:test';
import {spark} from '../../assets/js/v2/sparkline.js';

const path=(html,cls)=>html.match(new RegExp('<path d="([^"]*)" class="'+cls+'"'))[1];

test('overview sparkline breaks both stroke and fill across missing dates',()=>{
  const html=spark([1,2,null,3,4]);
  assert.equal(path(html,'sl'),'M0.0 36.0L30.0 26.0M90.0 16.0L120.0 6.0');
  assert.equal(path(html,'sa'),'M0.0 36.0L30.0 26.0L30 40L0 40ZM90.0 16.0L120.0 6.0L120 40L90 40Z');
});

test('sparkline represents isolated records as points and preserves real zeroes',()=>{
  const html=spark([0,null,4,null]);
  assert.equal(path(html,'sl'),'');
  assert.match(html,/<circle cx="0" cy="36" r="2"/);
  assert.match(html,/<circle cx="80" cy="6" r="3"/);
  assert.equal(spark([null,0]),'');
});
