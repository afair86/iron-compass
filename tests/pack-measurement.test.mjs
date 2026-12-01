import test from 'node:test';
import assert from 'node:assert/strict';
import {disablePackMeasurement} from '../lib/packMeasurement.ts';

function fixture() {
  const calls=[], cookies=[];
  const browser={
    location:{hostname:'ironcompassai.com'},
    sessionStorage:{removeItem:key=>calls.push(['storage',key])},
    document:{getElementById:id=>({remove:()=>calls.push(['remove',id])}),set cookie(value){cookies.push(value);}},
    gtag:(...args)=>{assert.equal(browser['ga-disable-G-FIXTURE'],true);calls.push(args);},
  };
  return {browser,calls,cookies};
}

test('withdrawal disables the property before consent update and tag removal, and clears its assignment/cookies',()=>{
  const {browser,calls,cookies}=fixture();
  disablePackMeasurement('G-FIXTURE','pack-cta-v1',browser);
  assert.deepEqual(calls,[['consent','update',{analytics_storage:'denied'}],['remove','pack-measurement'],['storage','pack-cta-v1']]);
  assert.deepEqual(cookies,['_ga','_ga_FIXTURE'].flatMap(name=>['','; domain=ironcompassai.com','; domain=.ironcompassai.com'].map(domain=>`${name}=; Max-Age=0; path=/${domain}`)));
  disablePackMeasurement('G-FIXTURE','pack-cta-v1',browser);
  assert.equal(browser['ga-disable-G-FIXTURE'],true,'Repeated cleanup remains disabled');
});

test('unavailable storage/cookies cannot prevent property disable and script removal',()=>{
  const {browser,calls}=fixture();
  Object.defineProperty(browser,'sessionStorage',{get(){throw Error('Storage denied');}});
  Object.defineProperty(browser.document,'cookie',{set(){throw Error('Cookie denied');}});
  disablePackMeasurement('G-FIXTURE','pack-cta-v1',browser);
  assert.equal(browser['ga-disable-G-FIXTURE'],true);
  assert.deepEqual(calls[1],['remove','pack-measurement']);
});

test('missing or invalid property cannot change unrelated analytics or storage',()=>{
  const {browser,calls,cookies}=fixture();
  for(const id of ['', 'UA-123', 'G-unsafe;value'])disablePackMeasurement(id,'pack-cta-v1',browser);
  assert.deepEqual(calls,[]);assert.deepEqual(cookies,[]);
  assert.equal(Object.keys(browser).some(key=>key.startsWith('ga-disable-')),false);
});
