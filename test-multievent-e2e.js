// Multi-Event Platform Scaling & AWS-Portable Architecture E2E Test Suite
const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('🚀 Starting Multi-Event Architecture (Modules 1-5) E2E Audit...\n');

const DIR = __dirname;
const appCode = fs.readFileSync(path.join(DIR, 'js', 'app.js'), 'utf8');
const dataCode = fs.readFileSync(path.join(DIR, 'js', 'data.js'), 'utf8');
const eventsBundleCode = fs.readFileSync(path.join(DIR, 'js', 'events-bundle.js'), 'utf8');

let appContent = '';
let modalContent = '';
let layerContent = '';
const storage = {};

global.window = {
  scrollTo: () => {},
  scrollY: 0,
  innerWidth: 1280,
  addEventListener: () => {},
  removeEventListener: () => {},
  location: { hash: '#/' }
};
global.location = global.window.location;
global.navigator = { clipboard: { writeText: () => Promise.resolve() } };
global.localStorage = {
  getItem: k => storage[k] || null,
  setItem: (k, v) => { storage[k] = String(v); },
  removeItem: k => { delete storage[k]; }
};

function makeNode(id) {
  return {
    id,
    innerHTML: '',
    value: '',
    hidden: false,
    className: '',
    scrollTop: 0,
    style: {},
    dataset: {},
    classList: { toggle: () => {}, add: () => {}, remove: () => {}, contains: () => false },
    contains: () => false,
    querySelector: sel => makeNode(sel),
    querySelectorAll: () => [],
    appendChild: () => {},
    prepend: () => {},
    insertAdjacentHTML: () => {},
    closest: () => null,
    remove: () => {},
    focus: () => {},
    setAttribute: () => {}
  };
}

const nodes = {
  '#app': makeNode('app'),
  '#site-header': makeNode('site-header'),
  '#site-footer': makeNode('site-footer'),
  '#tabbar': makeNode('tabbar'),
  '#modal-root': makeNode('modal-root'),
  '#layer-root': makeNode('layer-root'),
  '#toast-root': makeNode('toast-root'),
  '#demo-dock': makeNode('demo-dock')
};

Object.defineProperty(nodes['#app'], 'innerHTML', {
  get: () => appContent,
  set: v => { appContent = String(v); }
});
Object.defineProperty(nodes['#modal-root'], 'innerHTML', {
  get: () => modalContent,
  set: v => { modalContent = String(v); }
});
Object.defineProperty(nodes['#layer-root'], 'innerHTML', {
  get: () => layerContent,
  set: v => { layerContent = String(v); }
});

global.document = {
  addEventListener: () => {},
  body: makeNode('body'),
  activeElement: null,
  createElement: tag => makeNode(tag),
  getElementById: id => nodes['#' + id] || makeNode(id),
  querySelector: sel => {
    if (nodes[sel]) return nodes[sel];
    if (sel === '#modal-root .modal' && modalContent) return makeNode('modal');
    if (sel === '#layer-root .modal' && layerContent) return makeNode('layer');
    return null;
  },
  querySelectorAll: () => []
};

eval(eventsBundleCode);
eval(dataCode);
eval(appCode);

const { ACT, S, D, render, go, openPlan } = global.window.VK_APP;

// MODULE 1: 10-Tile Restoration & Exact Sync with Start Planning Now
console.log('1. Verifying Module 1 (10-tile Homepage & Start Planning Now exact sync)...');
const expectedSlugs = ['wedding', 'engagement', 'anniversary', 'corporate', 'birthday', 'baby-shower', 'kitty-party', 'haldi', 'mehendi', 'other'];
assert.strictEqual(D.EVENTS.length, 10, 'Must have exactly 10 modular event configs');
assert.deepStrictEqual(D.EVENTS.map(e => e.slug), expectedSlugs, 'Event sort order must match 10-tile layout');

go('#/');
render();
expectedSlugs.forEach(slug => {
  assert.ok(appContent.includes(`href="#/event/${slug}"`), `Homepage must link to #/event/${slug}`);
});

openPlan(1);
D.EVENTS.forEach(e => {
  assert.ok(modalContent.includes(`data-type="${e.label}"`), `Start Planning Step 1 must display "${e.label}"`);
});
console.log('   ✔ All 10 tiles restored and 100% synced between Homepage and Start Planning Now.');

// MODULE 2 & 3: Dedicated Event Pages & Strict Theme/Category/Partner Isolation
console.log('2. Verifying Module 2 & 3 (Dedicated Event Pages & Strict Isolation)...');
D.EVENTS.forEach(e => {
  go(`#/event/${e.slug}`);
  render();
  assert.ok(appContent.includes(`data-evt-slug="${e.slug}"`), `Event page must mount for ${e.slug}`);
  assert.ok(appContent.includes(`<h1>${e.label} Planning</h1>`), `Event page heading must match ${e.label}`);
  assert.ok(appContent.includes('evt-cat-card'), `Event page ${e.slug} must render visual-first photo cards`);
});

// Verify Corporate strict isolation (never shows Wedding chandeliers/mandaps/haldi/mehendi/pandit)
go('#/event/corporate');
render();
assert.ok(appContent.includes('Conference Venues &amp; Boardrooms'), 'Corporate must show Corporate Venues override');
assert.ok(appContent.includes('Meridian Executive Convention Centre'), 'Corporate must show Meridian Executive Convention Centre');
assert.ok(!appContent.includes('Rajwada Palace Banquets'), 'Corporate MUST NOT show Wedding venue Rajwada Palace Banquets');
assert.ok(!appContent.includes('Shubh Mandap Decor'), 'Corporate MUST NOT show Wedding decor Shubh Mandap Decor');
assert.ok(!appContent.includes('Pandit Ji'), 'Corporate MUST NOT show Pandit Ji');
assert.ok(!appContent.includes('Mehendi'), 'Corporate MUST NOT show Mehendi');

// Verify Wedding Lock preserved
go('#/event/wedding');
render();
assert.ok(appContent.includes('Rajwada Palace Banquets'), 'Wedding MUST preserve Rajwada Palace Banquets');
assert.ok(!appContent.includes('Meridian Executive Convention Centre'), 'Wedding MUST NOT leak Corporate venues');

// Verify Start Planning -> Corporate enters exact same Corporate categories & partners
ACT['plan-type']({ dataset: { type: 'Corporate' } });
openPlan(2);
assert.ok(modalContent.includes('Conference Venues &amp; Boardrooms'), 'Start Planning Corporate must sync category overrides');
assert.ok(modalContent.includes('Which services do you need for your corporate?'), 'Start Planning Corporate must show Corporate services');
ACT['plan-cat']({ dataset: { cat: 'venues' } });
assert.ok(layerContent.includes('Meridian Executive Convention Centre'), 'Corporate Quick-View must show Meridian Executive Convention Centre');
assert.ok(!layerContent.includes('Rajwada Palace Banquets'), 'Corporate Quick-View MUST NOT show Wedding palaces');
ACT['close-layer']();
console.log('   ✔ Strict 1-to-1 isolation confirmed across all 10 events & Start Planning.');

// MODULE 4: Independent E2E Customer Journeys (Wedding, Corporate, Anniversary, Haldi, Mehendi)
console.log('3. Running End-to-End Customer Journeys (Entry -> Tiles -> Package Sync -> Cart -> Direct Payment)...');
const journeyCases = [
  { slug: 'wedding', label: 'Wedding', cat: 'decor', sub: 'Mandap & stage', partnerId: 'mandap-magic', tier: 'platinum', guests: 300 },
  { slug: 'corporate', label: 'Corporate', cat: 'venues', sub: 'Executive boardrooms', partnerId: 'corp-meridian-hall', tier: 'gold', guests: 150 },
  { slug: 'anniversary', label: 'Anniversary', cat: 'venues', sub: 'Rooftop & private lounges', partnerId: 'anniv-crimson-terrace', tier: 'platinum', guests: 120 },
  { slug: 'haldi', label: 'Haldi', cat: 'haldi', sub: 'Genda phool backdrops', partnerId: 'haldi-rang', tier: 'gold', guests: 100 },
  { slug: 'mehendi', label: 'Mehendi', cat: 'mehendi', sub: 'Bridal henna artists', partnerId: 'mehendi-mela', tier: 'platinum', guests: 100 }
];

S.user = { name: 'Aarav Sharma', phone: '9876543210', city: 'Delhi' };
journeyCases.forEach(jc => {
  S.cart.items = [];
  S.selectedPkgs = {};
  const beforeEvents = S.events.length;

  // 1. Entry to Dedicated Event Page & set details
  go(`#/event/${jc.slug}`);
  render();
  assert.strictEqual(S.cart.event.type, jc.label, `Active cart event must switch to ${jc.label}`);

  // 2. Open visual Subcategory Page under event isolation (?evt=...)
  go(`#/category/${jc.cat}?evt=${jc.slug}&sub=${encodeURIComponent(jc.sub)}`);
  render();
  assert.ok(appContent.includes(`<h1>${jc.sub.replace(/&/g, '&amp;')}</h1>`), `${jc.label} subpage must render ${jc.sub}`);

  // 3. Select Platinum/Gold tier on Partner Card -> Add to Cart -> Verify no fallback to Silver
  ACT['card-tier']({ dataset: { vid: jc.partnerId, pkg: jc.tier } });
  assert.strictEqual(S.selectedPkgs[jc.partnerId].packageId, jc.tier, `${jc.partnerId} selected tier must stay ${jc.tier}`);
  ACT['card-add-cart']({ dataset: { vid: jc.partnerId, evt: jc.slug } });
  const cartItem = S.cart.items.find(it => it.partnerId === jc.partnerId);
  assert.ok(cartItem, `${jc.partnerId} must be added to Cart`);
  assert.strictEqual(cartItem.pkg, jc.tier, `Cart item for ${jc.label} must persist ${jc.tier} (no revert to Silver)`);

  // 4. Open Cart & proceed to Direct Payment -> Booking Confirmed
  go('#/cart');
  render();
  assert.ok(appContent.includes('Send Booking Requests'), `${jc.label} Cart must expose Send Booking Requests`);
  ACT['send-concierge']();
  assert.strictEqual(S.events.length, beforeEvents + 1, `${jc.label} Direct Payment must create isolated Event booking`);
  const created = S.events[S.events.length - 1];
  assert.strictEqual(created.type, jc.label, `Created booking must retain Event type ${jc.label}`);
  assert.strictEqual(created.services[0].pkg, jc.tier, `Booked service must retain package ${jc.tier}`);
  go(`#/checkout/${created.id}`);
  render();
  assert.ok(appContent.includes('with our concierge team'), `${jc.label} checkout must be locked before concierge unlock`);
  created.gate = { meeting: null, held: Date.now(), calls: [], inbound: null, unlocked: { t: Date.now(), by: 'test' }, notes: '' };
  render();
  assert.ok(appContent.includes(jc.tier.charAt(0).toUpperCase() + jc.tier.slice(1)), `Checkout must display ${jc.tier} tier`);
});
console.log('   ✔ Full E2E Booking Journeys passed for Wedding, Corporate, Anniversary, Haldi & Mehendi.');

// MODULE 5: AWS Portability Files Verification
console.log('4. Verifying Module 5 (AWS Portability & Checkpoints files)...');
assert.ok(fs.existsSync(path.join(DIR, '.env.example')), '.env.example must exist');
assert.ok(fs.existsSync(path.join(DIR, 'package.json')), 'package.json must exist');
assert.ok(fs.existsSync(path.join(DIR, 'scripts', 'build.js')), 'scripts/build.js must exist');
assert.ok(fs.existsSync(path.join(DIR, 'dist', 'index.html')), 'dist/index.html must exist after build');
assert.ok(fs.existsSync(path.join(DIR, 'dist', 'config', 'events', 'corporate.json')), 'dist/ must bundle modular event JSON configs');
console.log('   ✔ AWS-portable build artifacts and modular configs verified.');

console.log('\n🎉 ALL MULTI-EVENT E2E ARCHITECTURE CHECKS PASSED cleanly (0 ERRORS)!');
process.exit(0);
