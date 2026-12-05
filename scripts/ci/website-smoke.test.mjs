import assert from 'node:assert/strict';
import test from 'node:test';
import { attributes, checkPage, checkUpstream, sitemapPaths, checkLaunchedApp, internalDestinations, checkInternalDestinations } from './website-smoke.mjs';

const html = '<html><head><title>Iron Compass</title><meta content="Useful guidance" name="description"><link href="https://ironcompassai.com/" rel="canonical"><script type="application/ld+json">{"@type":"WebPage"}</script></head><body><h1>One clear heading</h1></body></html>';
test('HTML attributes support both quote styles', () => {
  assert.deepEqual(attributes('<link href="x" rel=\'canonical\'>'), { href: 'x', rel: 'canonical' });
});
test('Valid public HTML passes', () => assert.doesNotThrow(() => checkPage(html, '/')));
test('Rendered SEO drafting instructions fail while script payload text is ignored', () => {
  for (const text of ['One keyword-rich heading for clarity', 'One keyword-rich heading for the approach']) {
    assert.throws(() => checkPage(html.replace('</body>', `<h2>${text}</h2></body>`), '/'), /SEO drafting/);
    assert.doesNotThrow(() => checkPage(html.replace('</body>', `<script>${JSON.stringify(text)}</script></body>`), '/'));
  }
});

test('Internal navigation extraction excludes private routes and query values', () => {
  const anchors = ['#section', '/app/auth', '/api/pack/confirm?token=private', 'mailto:help@example.invalid', 'https://example.invalid/', '/guide?private=x#section', '../other', 'https://ironcompassai.com/contact'];
  assert.deepEqual([...internalDestinations(anchors.map(href => `<a href="${href}">Link</a>`).join(''), '/blog/example')], ['/guide', '/other', '/contact']);
});

test('Internal navigation detects an injected broken destination and redirect cycle', async () => {
  const pages = new Map([['/', '<a href="/missing">Broken</a>']]);
  await assert.rejects(checkInternalDestinations(pages, async () => ({ response: new Response('', {status:404}) })), /broken internal destination/);
  await assert.rejects(checkInternalDestinations(pages, async () => ({ response: new Response('', {status:308,headers:{location:'/missing'}}) })), /redirect cycle/);
});

test('Internal navigation checks once and stops at known routes or app boundaries', async () => {
  const pages = new Map([['/', '<a href="/contact">Contact</a><a href="/contact">Again</a><a href="/start">Start</a><a href="/known">Known</a>'], ['/known','']]);
  const requests=[];
  const count=await checkInternalDestinations(pages,async target=>{
    requests.push(target);
    return {response:new Response('',target==='/start'?{status:308,headers:{location:'/app/auth?fixture=1'}}:{status:200})};
  });
  assert.equal(count,2); assert.deepEqual(requests,['/contact','/start']);
});
test('Missing or repeated H1 fails', () => {
  assert.throws(() => checkPage(html.replace('<h1>One clear heading</h1>', ''), '/'), /one H1/);
  assert.throws(() => checkPage(html.replace('</body>', '<h1>Duplicate</h1></body>'), '/'), /one H1/);
});
test('Incorrect canonical host or noindex fails', () => {
  assert.throws(() => checkPage(html.replace('https://ironcompassai.com/', 'https://example.com/'), '/'), /canonical host/);
  assert.throws(() => checkPage(html.replace('</head>', '<meta name="robots" content="noindex"></head>'), '/'), /noindex/);
});

test('Each page must canonicalise to its own path rather than merely the right host', () => {
  assert.throws(() => checkPage(html, '/pricing'), /canonical path/);
  const pricing = html.replace('https://ironcompassai.com/', 'https://ironcompassai.com/pricing');
  assert.doesNotThrow(() => checkPage(pricing, '/pricing'));
  assert.doesNotThrow(() => checkPage(pricing, '/pricing/?source=fixture'));
});

test('Root-domain and start destinations cannot silently resolve under /blog',()=>{
  for(const href of ['domains/purpose','domains/finance-provision','start','start#common-questions']){
    assert.throws(()=>checkPage(html.replace('</body>',`<a href="${href}">Guide</a></body>`),'/'),/incorrectly relative/);
  }
  assert.doesNotThrow(()=>checkPage(html.replace('</body>','<a href="/domains/purpose-direction">Guide</a><a href="/start">Start</a></body>'),'/'));
});
test('Malformed structured data fails', () => assert.throws(() => checkPage(html.replace('{"@type":"WebPage"}', '{invalid}'), '/')));
test('Sitemap returns local paths and rejects external, empty and duplicate entries', () => {
  assert.deepEqual(sitemapPaths('<loc>https://ironcompassai.com/a?x=1&amp;y=2</loc>'), ['/a?x=1&y=2']);
  assert.throws(() => sitemapPaths('<loc>https://example.com/</loc>'), /External/);
  assert.throws(() => sitemapPaths('<urlset/>'), /1-500/);
  assert.throws(() => sitemapPaths('<loc>https://ironcompassai.com/</loc><loc>https://ironcompassai.com/</loc>'), /Duplicate/);
});
test('App rewrite check accepts both manifest formats and rejects live upstreams', () => {
  const rules = ['/app', '/app/:path*'].map((source) => ({ source, destination: `http://127.0.0.1:4311${source}` }));
  assert.doesNotThrow(() => checkUpstream({ rewrites: rules }));
  assert.doesNotThrow(() => checkUpstream({ rewrites: { beforeFiles: [], afterFiles: rules, fallback: [] } }));
  assert.throws(() => checkUpstream({ rewrites: [] }), /two app rewrites/);
  assert.throws(() => checkUpstream({ rewrites: rules.map((rule) => ({ ...rule, destination: 'https://ironcompassai.com/app' })) }), /synthetic/);
});

test('launch acceptance checks real listing, platform, prices and stale messaging',()=>{
 const url='https://apps.apple.com/app/iron-compass-ai/id6822813707';
 const software={'@type':'SoftwareApplication',operatingSystem:['Web','iOS'],downloadUrl:url,offers:[
  {name:'Free',price:'0',priceCurrency:'AUD'}, {name:'Core monthly',price:'19.99',priceCurrency:'AUD'},
  {name:'Core yearly',price:'199',priceCurrency:'AUD'}, {name:'Elite monthly',price:'34.99',priceCurrency:'AUD'},
  {name:'Elite yearly',price:'349',priceCurrency:'AUD'}]};
 const rendered=`<a href="${url}" aria-label="Download Iron Compass AI on the App Store">Badge</a><script type="application/ld+json">${JSON.stringify({'@graph':[software]})}</script>`;
 assert.doesNotThrow(()=>checkLaunchedApp(rendered,'/pricing'));
 const home=rendered.replace(JSON.stringify(software), JSON.stringify({'@type':'WebPage'}));
 const overview=rendered.replace(JSON.stringify(software), JSON.stringify({...software,offers:{'@type':'Offer',name:'Free',price:'0',priceCurrency:'AUD',url:'https://ironcompassai.com/pricing'}}))+'<a>Start free</a>';
 assert.doesNotThrow(()=>checkLaunchedApp(home,'/'));
 assert.doesNotThrow(()=>checkLaunchedApp(overview,'/download'));
 assert.throws(()=>checkLaunchedApp(overview.replace('Start free','Begin'),'/download'),/Free offer must be visible/);
 assert.throws(()=>checkLaunchedApp(rendered,'/download'),/visible free entry/);
 assert.throws(()=>checkLaunchedApp(rendered,'/'),/WebPage|rich-result/);
 assert.throws(()=>checkLaunchedApp(home+'<p>Core A$19.99</p>','/'),/price amounts/);
 for(const [before,after] of [['id6822813707','id123'],['apps.apple.com','example.com'],['iOS','Android'],['19.99','12'],['34.99','29']])assert.throws(()=>checkLaunchedApp(rendered.replaceAll(before,after),'/pricing'));
 assert.throws(()=>checkLaunchedApp(rendered+'<p>Apple review pending</p>','/'));
 assert.throws(()=>checkLaunchedApp(rendered.replace(/<a.*?<\/a>/,''),'/pricing'));
 assert.throws(()=>checkLaunchedApp(rendered.replace(/<script.*?<\/script>/,''),'/pricing'));
});

test('domain software schema omits offers whose prices are not visible',()=>{
 const domain=html.replace('https://ironcompassai.com/','https://ironcompassai.com/domains/discipline').replace('{"@type":"WebPage"}',JSON.stringify({'@graph':[{'@type':'SoftwareApplication'}]}));
 assert.doesNotThrow(()=>checkPage(domain,'/domains/discipline'));
 assert.throws(()=>checkPage(domain.replace('"SoftwareApplication"','"SoftwareApplication","offers":[{"price":"19.99"}]'),'/domains/discipline'),/non-visible priced offers/);
});
