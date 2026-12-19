import test from 'node:test';
import assert from 'node:assert/strict';
import {planDeviceErase} from '../../assets/js/device-erase-plan.js';

test('Q16 selected custom diary plan preserves other namespaces and separates recovery queue last',()=>{
  const p={profile:'p-1',channel:'stable'};
  const entries=[
    ['local','p-1:lia_pend'],['local','p-1:lia_draft'],['local','p-1:lia_fit_v1'],
    ['local','p-1:lia_fit_v1'],['local','p-1:lia_tok'],['local','p-2:lia_fit_v1'],
    ['local','lia_fit_v1'],['local','t:lia_fit_v1'],['local','tb:lia_fit_v1'],
    ['local','p-1:lia_unknown'],
    ['record','strebivo-diary','snapshots','lia_fit-data/data-p-1.json'],
    ['record','strebivo-diary','snapshots','restore-undo:lia_fit-data/data-p-1.json'],
    ['record','strebivo-diary','snapshots','pending:lia_fit-data/data-p-1.json:r12345678-1234-1234-1234-123456789012'],
    ['record','strebivo-diary','snapshots','lia_fit-data/data-p-2.json'],
    ['record','lia','kv','live:p-1'],['record','lia','kv','live:main'],
    ['media','lia_photos_p-1','photos'],['media','lia_photos_p-1','videos'],
    ['media','lia_photos_p-2','photos'],['media','lia_photos','videos']
  ];
  const plan=planDeviceErase(p,entries);
  assert.deepEqual(Object.keys(plan),['snapshots','live-drafts','media','profile-state','queue-and-recovery']);
  assert.deepEqual(plan.snapshots,[entries[10]]);
  assert.deepEqual(plan['live-drafts'],[entries[1],entries[14]]);
  assert.deepEqual(plan.media,[entries[16],entries[17]]);
  assert.deepEqual(plan['profile-state'],[entries[2]]);
  assert.deepEqual(plan['queue-and-recovery'],[entries[0],entries[11],entries[12]]);
});
test('Q16 refuses ambiguous TEST storage, invalid scopes and malformed inventory',()=>{
  assert.equal(planDeviceErase({profile:'test',channel:'test',testStorage:'isolated'},[]),null);
  assert.equal(planDeviceErase({profile:'demo',channel:'stable'},[]),null);
  assert.equal(planDeviceErase({profile:'main',channel:'stable'},[['local','lia_fit_v1','extra']]),null);
  assert.equal(planDeviceErase({profile:'main',channel:'stable'},[['not-an-entry']]),null);
});
