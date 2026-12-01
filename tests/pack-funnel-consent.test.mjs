import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as pack from '../lib/freePack.ts';
import {disablePackMeasurement} from '../lib/packMeasurement.ts';

// Exercise the actual component handlers with synthetic React/DOM/form boundaries.
// This verifies our commands, not Google delivery or browser layout.
function fixture(id='G-FIXTURE') {
  let cursor=0, cleanup, receipt='confirmation_pending';
  const state=[], scripts=new Map(), cookies=[], nodes=[];
  const document={createElement:()=>({}),getElementById:id=>scripts.get(id),head:{appendChild(s){scripts.set(s.id,{...s,remove(){scripts.delete(s.id);}});}},set cookie(v){cookies.push(v);}};
  const browser={document,location:{hostname:'localhost'},sessionStorage:{removeItem(){}},dataLayer:[]};
  const react={useState(initial){const i=cursor++;if(!(i in state))state[i]=initial;return [state[i],v=>state[i]=v];},useRef(initial){const i=cursor++;return state[i]??= {current:initial};},useEffect(fn){cleanup=fn();}};
  const jsx=(type,props)=>{const node={type,props};nodes.push(node);return node;};
  const exports={};
  const context=vm.createContext({exports,process:{env:{NEXT_PUBLIC_PACK_GA4_ID:id,NEXT_PUBLIC_PACK_EXPERIMENT_ENABLED:'false'}},window:browser,document,Date,sessionStorage:browser.sessionStorage,require(name){if(name==='react')return react;if(name==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:'fragment'};if(name==='next/link')return {default:'a'};if(name==='@/lib/freePack')return pack;if(name==='@/lib/packMeasurement')return {disablePackMeasurement:(...args)=>disablePackMeasurement(...args,browser)};if(name==='@/lib/formResponse')return {submitPublicForm:async()=>({responseOk:receipt!=='failed',body:{status:receipt}}),submissionError:ok=>ok?'':'failure'};throw Error(name);}});
  const code=ts.transpileModule(readFileSync(new URL('../app/free-pack/PackFunnel.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInContext(code,context);
  function render(){cursor=0;nodes.length=0;exports.default({emailEnabled:true,providerName:'Fixture'});}
  render();
  return {browser,scripts,cookies,render,cleanup:()=>cleanup(),receipt:v=>receipt=v,click:text=>{const n=nodes.find(n=>n.props?.children===text&&n.props.onClick);assert.ok(n,text);n.props.onClick();render();},submit:async()=>{await nodes.find(n=>n.type==='form').props.onSubmit({preventDefault(){}});render();},events:()=>browser.dataLayer.filter(x=>x[0]==='event').map(x=>[x[1],JSON.parse(JSON.stringify(x[2]))])};
}

test('no tag or events before opt-in; consent emits one exposure using Google command format',()=>{
 const f=fixture();f.click('Download the free pack');assert.equal(f.scripts.size,0);assert.equal(f.events().length,0);
 f.click('Allow optional measurement');assert.equal(f.scripts.size,1);assert.equal(f.events().length,1);
 assert.equal(Object.prototype.toString.call(f.browser.dataLayer[0]),'[object Arguments]');
 const config=f.browser.dataLayer.find(x=>x[0]==='config')[2];
 const defaults=f.browser.dataLayer.findIndex(x=>x[0]==='set');
 assert.ok(defaults>=0&&defaults<f.browser.dataLayer.findIndex(x=>x[0]==='js'),'privacy defaults precede automatic destination initialisation');
 assert.equal(f.browser.dataLayer[defaults][1].page_location,'https://ironcompassai.com/free-pack');
 assert.equal(f.browser.dataLayer[defaults][1].send_page_view,false);
 assert.equal(config.send_page_view,false);assert.equal(config.cookie_domain,'none');assert.equal(config.allow_google_signals,false);assert.equal(config.allow_ad_personalization_signals,false);
 f.click('Download the free pack');f.click('Use the free guide');f.click('Explore the app');
 assert.deepEqual(f.events().map(x=>x[0]),['pack_exposure','pack_download','pack_guide_open','pack_app_open']);
 for(const [,data] of f.events()){assert.deepEqual(Object.keys(data).sort(),['experiment_id','page_location','page_referrer','variant']);assert.equal(data.page_location,'https://ironcompassai.com/free-pack');assert.equal(data.page_referrer,'');assert.equal(data.variant,'control');}
});
test('stop and route cleanup block further events and remove tag/cookies',()=>{
 for(const leave of [false,true]){const f=fixture();f.click('Allow optional measurement');if(leave)f.cleanup();else f.click('Stop measurement');f.click('Download the free pack');assert.equal(f.events().length,1);assert.equal(f.scripts.size,0);assert.equal(f.browser['ga-disable-G-FIXTURE'],true);assert.equal(f.cookies.length,6);}
});
test('only confirmation-pending receipt emits request accepted, and only with measurement consent',async()=>{
 for(const consent of [false,true])for(const receipt of ['confirmation_pending','already_recorded','failed']){const f=fixture();if(consent)f.click('Allow optional measurement');f.receipt(receipt);await f.submit();assert.equal(f.events().filter(x=>x[0]==='pack_request_accepted').length,consent&&receipt==='confirmation_pending'?1:0);}
});
test('missing measurement ID and a fresh page never restore measurement consent',()=>{
 const f=fixture('');f.click('Download the free pack');assert.equal(f.scripts.size,0);assert.equal(f.events().length,0);
 const fresh=fixture();assert.equal(fresh.events().length,0);assert.equal(fresh.scripts.size,0);
});
