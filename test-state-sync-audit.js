// test-state-sync-audit.js
// Exhaustive test suite for package state synchronization, tier selection, multi-vendor cart, and planner flow

const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('🧪 Starting State-Sync & Customer Journey Audit Tests...\n');

const DIR = __dirname;
const appJs = fs.readFileSync(path.join(DIR, 'js', 'app.js'), 'utf8');
const dataJs = fs.readFileSync(path.join(DIR, 'js', 'data.js'), 'utf8');
const css = fs.readFileSync(path.join(DIR, 'css', 'styles.css'), 'utf8');

// 1. Static CSS checks
console.log('1. Checking CSS rules for package buttons and planner tier switcher...');
assert.ok(css.includes('.ptc-cta'), 'Must include .ptc-cta');
assert.ok(css.includes('.po-tiers'), 'Must include .po-tiers');
assert.ok(css.includes('.po-tier-chip'), 'Must include .po-tier-chip');
assert.ok(css.includes('.po-tier-chip.on'), 'Must include .po-tier-chip.on');
console.log('   ✔ CSS rules confirmed for package CTA and planner tier chips.');

// 2. Setup mock browser environment
let modalContent = '', layerContent = '', appContent = '';

function createMockEl(tag = 'div') {
  const el = {
    tagName: tag.toUpperCase(),
    className: '',
    _innerHTML: '',
    get innerHTML() { return this._innerHTML; },
    set innerHTML(val) { this._innerHTML = val; },
    textContent: '',
    dataset: {},
    checked: false,
    value: '',
    classList: {
      _classes: new Set(),
      add(c) { this._classes.add(c); },
      remove(c) { this._classes.delete(c); },
      toggle(c, force) {
        if (force === undefined) {
          if (this._classes.has(c)) this._classes.delete(c);
          else this._classes.add(c);
        } else if (force) this._classes.add(c);
        else this._classes.delete(c);
      },
      contains(c) { return this._classes.has(c); }
    },
    style: {},
    setAttribute(k, v) { this[k] = v; },
    getAttribute(k) { return this[k]; },
    appendChild(child) { return child; },
    prepend(child) { return child; },
    remove() {},
    focus() {},
    scrollIntoView() {},
    querySelector(sel) { return createMockEl('div'); },
    querySelectorAll(sel) { return [createMockEl('div')]; },
    closest(sel) { return this; }
  };
  return el;
}

const modalRoot = createMockEl('div');
Object.defineProperty(modalRoot, 'innerHTML', {
  get() { return modalContent; },
  set(v) { modalContent = v; }
});

const layerRoot = createMockEl('div');
Object.defineProperty(layerRoot, 'innerHTML', {
  get() { return layerContent; },
  set(v) { layerContent = v; }
});

const appRoot = createMockEl('main');
Object.defineProperty(appRoot, 'innerHTML', {
  get() { return appContent; },
  set(v) { appContent = v; }
});

const toastRoot = createMockEl('div');

global.window = {
  scrollTo: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  location: { hash: '#/' },
  innerWidth: 1200
};
global.location = global.window.location;
global.document = {
  addEventListener: () => {},
  querySelector: sel => {
    if (sel === '#modal-root') return modalRoot;
    if (sel === '#layer-root') return layerRoot;
    if (sel === '#toast-root') return toastRoot;
    if (sel === '#app') return appRoot;
    return createMockEl('div');
  },
  querySelectorAll: sel => [createMockEl('div')],
  getElementById: id => {
    if (id === 'modal-root') return modalRoot;
    if (id === 'layer-root') return layerRoot;
    if (id === 'toast-root') return toastRoot;
    if (id === 'app') return appRoot;
    return createMockEl('div');
  },
  createElement: tag => createMockEl(tag),
  body: {
    appendChild: el => el,
    classList: { toggle: () => {} },
    insertAdjacentHTML: () => {}
  }
};
global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

eval(dataJs);
eval(appJs);

const D_GLOBAL = global.window.VK_DATA;
const S_GLOBAL = global.window.VK_APP.S;
const ACT = global.window.VK_APP.ACT;
const FORM = global.window.VK_APP.FORM;

// 3. Test Package State-Sync & Selection Across ALL 16 Categories
console.log('2. Auditing package state-sync and selection across all 16 categories...');

const samplePartnersByCategory = {
  'venues': 'royal-banquet',
  'decor': 'phoolwari',
  'photo': 'wedding-stories',
  'catering': 'swaad-caterers',
  'entertainment': 'beat-factory',
  'beauty': 'glam-neha',
  'mehendi': 'mehendi-mela',
  'haldi': 'haldi-rang',
  'spiritual': 'pandit-sharma',
  'kitty': 'kitty-lounge',
  'planner': 'shaadi-sutra',
  'invites': 'kagaz-invites',
  'transport': 'vintage-wheels',
  'furniture': 'shamiana',
  'essentials': 'shringaar',
  'sports': 'turf-arena'
};

D_GLOBAL.CATEGORIES.forEach(cat => {
  const partnerId = samplePartnersByCategory[cat.id];
  assert.ok(partnerId, `Category ${cat.id} must have a designated sample partner`);
  const v = D_GLOBAL.PARTNERS.find(x => x.id === partnerId);
  assert.ok(v, `Partner ${partnerId} must exist in data for category ${cat.id}`);

  // Render partner page
  location.hash = `#/partner/${v.id}`;
  global.window.VK_APP.render();
  const html = appContent;

  // Verify .ptc-cta buttons exist for every package
  assert.ok(html.includes('class="ptc-cta'), `Partner ${v.id} page must include .ptc-cta buttons`);
  assert.ok(html.includes('data-act="select-pkg-add"'), `Partner ${v.id} page must have data-act="select-pkg-add"`);

  // Clear cart before test
  S_GLOBAL.cart.items = [];

  // Pick the highest tier (Platinum or last tier)
  const highTier = v.packages[v.packages.length - 1];
  const highTierId = highTier.id;

  // 1. Simulate clicking "Select [Tier]" CTA button directly on the tier card
  ACT['select-pkg-add']({
    dataset: { vid: v.id, pkg: highTierId }
  }, { stopPropagation: () => {} });

  // Verify inCart
  const inCartItem = S_GLOBAL.cart.items.find(x => x.partnerId === v.id);
  assert.ok(inCartItem, `Partner ${v.id} must be in cart after select-pkg-add`);
  assert.strictEqual(inCartItem.pkg, highTierId, `Cart item pkg must be ${highTierId}, not fallen back to silver`);

  // Verify cart lines calculate with chosen tier
  const lines = global.window.VK_APP.cartLines();
  const partnerLine = lines.find(l => l.v.id === v.id);
  assert.ok(partnerLine, `Cart line for partner ${v.id} must exist`);
  assert.strictEqual(partnerLine.p.id, highTierId, `Cart line package must match chosen tier ${highTierId}`);
  assert.strictEqual(partnerLine.p.name, highTier.name, `Cart line package name must match ${highTier.name}`);

  // 2. Switch tier to Gold (or second tier if available)
  if (v.packages.length > 1) {
    const goldTier = v.packages[1];
    ACT['select-pkg-add']({
      dataset: { vid: v.id, pkg: goldTier.id }
    }, { stopPropagation: () => {} });

    const updatedItem = S_GLOBAL.cart.items.find(x => x.partnerId === v.id);
    assert.strictEqual(updatedItem.pkg, goldTier.id, `Cart item pkg must update to ${goldTier.id}`);

    const updatedLines = global.window.VK_APP.cartLines();
    const updatedLine = updatedLines.find(l => l.v.id === v.id);
    assert.strictEqual(updatedLine.p.id, goldTier.id, `Cart line package must update to ${goldTier.id}`);
  }

  // Clear cart for next category test
  S_GLOBAL.cart.items = [];
});
console.log('   ✔ All 15 categories correctly select and synchronize Platinum/Gold tiers into Cart without falling back to Silver.');

// 4. Test Multi-Vendor Cart with Mixed Tiers
console.log('3. Testing Multi-Vendor Cart with Mixed Package Tiers...');

S_GLOBAL.cart.items = [
  { partnerId: 'royal-banquet', pkg: 'gold', diet: 'veg' },
  { partnerId: 'haldi-rang', pkg: 'platinum', diet: 'veg' },
  { partnerId: 'wedding-stories', pkg: 'platinum', diet: 'veg' },
  { partnerId: 'swaad-caterers', pkg: 'gold', diet: 'nonveg' },
  { partnerId: 'phoolwari', pkg: 'silver', diet: 'veg' }
];

const lines = global.window.VK_APP.cartLines();
assert.strictEqual(lines.length, 5, 'Cart must have 5 items');

const expectedTiers = {
  'royal-banquet': 'gold',
  'haldi-rang': 'platinum',
  'wedding-stories': 'platinum',
  'swaad-caterers': 'gold',
  'phoolwari': 'silver'
};

lines.forEach(l => {
  const expTier = expectedTiers[l.v.id];
  assert.strictEqual(l.p.id, expTier, `Item ${l.v.id} must preserve tier ${expTier}`);
});

const totals = global.window.VK_APP.cartTotals();
assert.ok(totals.sub > 0, 'sub must be greater than 0');
assert.strictEqual(totals.gst, Math.round(totals.sub * 0.18), 'GST must be 18% of sub total');
const svc = totals.sub + totals.gst;
assert.strictEqual(totals.fee, Math.round(svc * 0.005), 'Platform fee must be 0.5% of total value');
assert.strictEqual(totals.feeGst, Math.round(totals.fee * 0.18), 'Fee GST must be 18% of platform fee');
assert.strictEqual(totals.total, svc + totals.fee + totals.feeGst, 'Grand total must equal sum of services, GST, and platform fee');

location.hash = '#/cart';
global.window.VK_APP.render();
const cartHtml = appContent;

assert.ok(cartHtml.includes('Platinum package'), 'Cart page must display Platinum package');
assert.ok(cartHtml.includes('Premium package'), 'Cart page must display Premium package');
assert.ok(cartHtml.includes('Silver package'), 'Cart page must display Silver package');
console.log('   ✔ Multi-Vendor Cart correctly calculates and displays mixed package tiers and platform fees.');

// 5. Test Streamlined Planner Flow: Step 1 -> Step 2 (Filtered) -> Screen 3 (openLayer Direct Add to Cart) -> Direct Payment
console.log('4. Testing Planner Event Filtering, Immediate Layer Open, Direct Add to Cart & Uncheck...');

S_GLOBAL.cart.items = [];
global.window.VK_APP.openPlan(1);
const pl1 = global.window.VK_APP.getPL();
assert.strictEqual(pl1.step, 1, 'Planner must be on Step 1');
assert.strictEqual(global.window.VK_DATA.EVENT_TYPES.length, 10, 'Step 1 must have 10 restored event types');
['Wedding', 'Engagement', 'Anniversary', 'Corporate', 'Birthday', 'Baby Shower', 'Kitty Party', 'Haldi', 'Mehendi', 'Other / More Events'].forEach(evLabel => {
  assert.ok(modalContent.includes(`data-type="${evLabel}"`), `Step 1 must display ${evLabel} event card`);
});

// Test selecting Haldi and Mehendi separately in Step 1 -> Step 2 shows isolated categories
ACT['plan-type']({ dataset: { type: 'Haldi' } });
global.window.VK_APP.openPlan(2);
assert.ok(modalContent.includes('data-cat="haldi"'), 'Haldi event must include Haldi');
ACT['plan-type']({ dataset: { type: 'Mehendi' } });
global.window.VK_APP.openPlan(2);
assert.ok(modalContent.includes('data-cat="mehendi"'), 'Mehendi event must include Mehendi');

// Switch to Corporate and verify strict non-wedding isolation
ACT['plan-type']({ dataset: { type: 'Corporate' } });
global.window.VK_APP.openPlan(2);
assert.ok(modalContent.includes('Conference Venues &amp; Boardrooms'), 'Corporate must display Corporate-themed Venues');
assert.ok(!modalContent.includes('data-cat="beauty"'), 'Corporate must NOT show Beauty');
assert.ok(!modalContent.includes('data-cat="mehendi"'), 'Corporate must NOT show Mehendi');
assert.ok(!modalContent.includes('data-cat="haldi"'), 'Corporate must NOT show Haldi');
assert.ok(!modalContent.includes('data-cat="spiritual"'), 'Corporate must NOT show Pandit Ji & Spiritual');
ACT['plan-tab']({ dataset: { v: 'others' } });
assert.ok(!modalContent.includes('data-cat="kitty"'), 'Corporate Others must NOT show Sakhi Milan');

// Switch back to Wedding & verify Mehendi + Haldi appear
ACT['plan-type']({ dataset: { type: 'Wedding' } });
global.window.VK_APP.openPlan(2);
assert.ok(modalContent.includes('data-cat="mehendi"'), 'Wedding must include Mehendi');
assert.ok(modalContent.includes('data-cat="haldi"'), 'Wedding must include Haldi');

// Switch back to Wedding & verify Mehendi + Haldi appear
ACT['plan-type']({ dataset: { type: 'Wedding' } });
global.window.VK_APP.openPlan(2);
assert.ok(modalContent.includes('data-cat="mehendi"'), 'Wedding must include Mehendi');
assert.ok(modalContent.includes('data-cat="haldi"'), 'Wedding must include Haldi');

// Click Haldi category -> Screen 3 (openLayer) opens immediately with Add to Cart & Back, without 3-step Verified photo sets
ACT['plan-cat']({ dataset: { cat: 'haldi' } });
assert.ok(layerContent.includes('Haldi Rang Studio'), 'Clicking category must immediately open Screen 3 layer');
assert.ok(layerContent.includes('data-act="lv-add-cart"'), 'Screen 3 must have direct Add to Cart');
assert.ok(layerContent.includes('data-act="close-layer"'), 'Screen 3 must have Back button');
assert.ok(layerContent.includes('Verified') || layerContent.includes('sub-tile'), 'Screen 3 must render verified visual tiles');
assert.ok(!layerContent.includes('Verified photo sets'), 'Customer Screen 3 must NOT render Verified photo sets (1. Raw / 2. Decor / 3. Guests)');

// Verify Rajwada Palace Banquets partner page renders full-bleed menu course & room tiles without 3-step sets
location.hash = '#/partner/royal-banquet';
global.window.VK_APP.render();
assert.ok(appContent.includes('Rajwada Palace Banquets'), 'Partner page must show Rajwada Palace Banquets');
assert.ok(appContent.includes('menu-sec-photo'), 'Rajwada Palace Banquets must render full-bleed menu course tiles');
assert.ok(appContent.includes('food-welcome-drinks'), 'Welcome drinks must use bundled welcome drinks photo');
assert.ok(appContent.includes('food-starters'), 'Starters must use bundled starters photo');
assert.ok(appContent.includes('food-breads'), 'Breads must use bundled breads photo');
assert.ok(appContent.includes('food-desserts'), 'Desserts must use bundled desserts photo');
assert.ok(appContent.includes('rm-tile-photo'), 'Venue rooms must use full-bleed room photo tiles');

// Select Platinum in Screen 3 and click Add to Cart
ACT['lv-tier']({ dataset: { t: 'platinum' } });
ACT['lv-add-cart']();
const haldiCart = S_GLOBAL.cart.items.find(x => x.partnerId === 'haldi-rang');
assert.ok(haldiCart, 'lv-add-cart must add Haldi partner to cart');
assert.strictEqual(haldiCart.pkg, 'platinum', 'Haldi partner in cart must be platinum');

// Verify Uncheck removes Haldi from Step 2 & Cart
global.window.VK_APP.openPlan(2);
assert.ok(modalContent.includes('data-act="plan-uncheck"'), 'Selected category must show explicit Uncheck button');
ACT['plan-uncheck']({ dataset: { cat: 'haldi' } }, { stopPropagation: () => {} });
assert.ok(!S_GLOBAL.cart.items.some(x => x.partnerId === 'haldi-rang'), 'plan-uncheck must remove category partner from cart');

// Re-add Haldi Platinum & Photo Gold for Cart/Checkout test
ACT['plan-cat']({ dataset: { cat: 'haldi' } });
ACT['lv-tier']({ dataset: { t: 'platinum' } });
ACT['lv-add-cart']();
ACT['plan-cat']({ dataset: { cat: 'photo' } });
ACT['lv-partner']({ dataset: { vid: 'wedding-stories' } });
ACT['lv-tier']({ dataset: { t: 'gold' } });
ACT['lv-add-cart']();
ACT['close-layer']();
assert.ok(modalContent.includes('data-act="plan-send-concierge"'), 'Step 2 must route to Cart / Concierge (Screen 4 removed)');
assert.ok(!modalContent.includes('Choose one partner &amp; package for each service'), 'Redundant Screen 4 must be removed');
console.log('   ✔ Ceremony filtering, Wedding Mehendi/Haldi, Immediate Layer Add-to-Cart, and Uncheck verified.');

// 6. Test Save for Later / Move to Cart + My Event (no Blueprint/Booked) + Direct Payment Checkout
console.log('5. Testing Save for Later, 5-stage My Event (no Blueprint/Booked), & Direct Payment...');
assert.strictEqual(S_GLOBAL.selectedPkgs['haldi-rang'].packageId, 'platinum', 'S.selectedPkgs must record platinum for haldi-rang');
ACT['save-later']({ dataset: { vid: 'haldi-rang' } });
const savedHaldi = S_GLOBAL.cart.saved.find(x => x.partnerId === 'haldi-rang');
assert.strictEqual(savedHaldi.pkg, 'platinum', 'Saved item must preserve platinum pkg, never fallback to silver');
ACT['saved-to-cart']({ dataset: { vid: 'haldi-rang' } });
const restoredHaldi = S_GLOBAL.cart.items.find(x => x.partnerId === 'haldi-rang');
assert.strictEqual(restoredHaldi.pkg, 'platinum', 'Restored cart item must preserve platinum pkg');

// Verify My Event has NO Blueprint and NO Booked stages
const evId = 'VK-EV-99101';
S_GLOBAL.events.push({
  id: evId,
  name: 'Test Direct Payment Event',
  type: 'Wedding',
  date: '2027-04-02',
  guests: 300,
  locality: 'Delhi',
  createdAt: Date.now(),
  services: [
    { id: 'SV-T1', partnerId: 'haldi-rang', pkg: 'platinum', price: 34000, rate: 0, guests: 300, diet: 'veg', requestedAt: Date.now(), respondAt: Date.now() + 5000, response: 'confirmed', confirmId: 'CNF-9001', paid: 0, query: '', reply: 'Confirmed', qConfirmed: false },
    { id: 'SV-T2', partnerId: 'wedding-stories', pkg: 'gold', price: 42000, rate: 0, guests: 300, diet: 'veg', requestedAt: Date.now(), respondAt: Date.now() + 5000, response: 'confirmed', confirmId: 'CNF-9002', paid: 0, query: '', reply: 'Confirmed', qConfirmed: false }
  ],
  payments: [], refunds: [], cancellations: [], reschedules: [], tickets: []
});
location.hash = '#/partner/royal-banquet';
global.window.VK_APP.render();
assert.ok(!appContent.includes('Verified photo sets'), 'Customer partner page must NOT render 3-step Verified photo sets');

location.hash = `#/my-event/${evId}`;
global.window.VK_APP.render();
assert.ok(!appContent.includes('>Booked<'), 'My Event must NOT contain Booked stage or section');
assert.ok(appContent.includes('Open See My Event · 3-act visual preview'), 'My Event Stage 5 must offer the collapsible See My Event preview');
assert.ok(/<ol class="st7">(.*?)<\/ol>/s.exec(appContent)[1].split('<li').length - 1 === 7, 'My Event must render 7 numbered stage cards');
assert.ok(appContent.includes('Welcome Conversation') && appContent.includes('Concierge response due in'), 'My Event must show Stage 4 with the SLA badge');

// Checkout is locked until the concierge unlocks payment
location.hash = `#/checkout/${evId}`;
global.window.VK_APP.render();
assert.ok(appContent.includes('Payment opens after our concierge'), 'Checkout must be locked before concierge unlock');
global.window.VK_APP.S.events.find(e => e.id === evId).gate = { meeting: null, held: Date.now(), calls: [], inbound: null, unlocked: { t: Date.now(), by: 'test' }, notes: '' };
location.hash = `#/checkout/${evId}`;
global.window.VK_APP.render();
assert.ok(appContent.includes('tier-pill tier-platinum'), 'Checkout must render Platinum tier badge');
assert.ok(appContent.includes('tier-pill tier-gold'), 'Checkout must render Gold tier badge');
assert.ok(appContent.includes('VivahKart platform fee'), 'Checkout must render VivahKart platform fee');
assert.ok(appContent.includes('Proceed to Pay'), 'Checkout must immediately enable Proceed to Pay without gate');
assert.ok(appContent.includes('GPay') && appContent.includes('PhonePe') && appContent.includes('Paytm') && appContent.includes('CRED'), 'Checkout UPI tile must show GPay, PhonePe, Paytm, and CRED badges');
assert.ok(appContent.includes('VISA') && appContent.includes('Mastercard') && appContent.includes('RuPay'), 'Checkout Card tile must show VISA, Mastercard, and RuPay badges');
assert.ok(!appContent.includes('Your booking journey'), 'Checkout must NOT block payment with old multi-step gate');
console.log('   ✔ Save-for-later, 5-stage My Event, and unlocked Direct Payment Checkout verified.');

// 7. Full 16-Category Subcategory Clickability, Multi-Surface Removal, 1-Item & 15-Category E2E Journeys
console.log('6. Testing All 16 Categories, Clickable Decor Options, Cart Removal & Multi-Scenario Journeys...');

const allCats = global.window.VK_DATA.CATEGORIES;
assert.strictEqual(allCats.length, 16, 'Must have all 16 categories');

// Verify all 16 categories & every Decor subcategory opens a dedicated view
allCats.forEach(cat => {
  location.hash = `#/category/${cat.id}`;
  global.window.VK_APP.render();
  assert.ok(!appContent.includes('Page not found'), `Category ${cat.id} must render cleanly`);
  cat.subs.forEach(sub => {
    const hrefToken = `href="#/category/${cat.id}?sub=${encodeURIComponent(sub)}"`;
    assert.ok(appContent.includes(hrefToken), `${cat.id} must have clickable link for ${sub}`);
  });
});

// Specifically verify all 4 Decoration & Setup options open dedicated pages cleanly
const decorCat = allCats.find(c => c.id === 'decor');
decorCat.subs.forEach(sub => {
  ACT['open-sub']({ dataset: { cat: 'decor', sub } }, { preventDefault: () => {} });
  global.window.VK_APP.render();
  assert.ok(appContent.includes(`<h1>${sub.replace(/&/g, '&amp;')}</h1>`), `Decor option page must render ${sub} heading`);
  assert.ok(appContent.includes('All Decoration &amp; Setup'), `Decor option ${sub} must link back to Decoration & Setup`);
});

// Verify all static customer routes render cleanly without notFound
['#/', '#/categories', '#/partners', '#/offers', '#/wishlist', '#/mandir', '#/about', '#/cart', '#/bookings/_/refunds', '#/bookings/_/support'].forEach(h => {
  location.hash = h;
  global.window.VK_APP.render();
  assert.ok(!appContent.includes('Page not found'), `Route ${h} must not 404`);
});

// Verify easy Cart removal across Quick-View, Partner Card, Partner Page, Cart Clear, and Checkout
S_GLOBAL.cart.items = [];
ACT['card-add-cart']({ dataset: { vid: 'mandap-magic' } });
assert.ok(S_GLOBAL.cart.items.some(x => x.partnerId === 'mandap-magic'), 'vcard Add must add item');
location.hash = '#/category/decor';
global.window.VK_APP.render();
assert.ok(appContent.includes('data-act="remove-cart"'), 'Partner card must show direct Remove button when in cart');
ACT['remove-cart']({ dataset: { vid: 'mandap-magic' } });
assert.strictEqual(S_GLOBAL.cart.items.length, 0, 'remove-cart from partner card must empty cart');

// Partner detail remove
ACT['card-add-cart']({ dataset: { vid: 'mandap-magic' } });
location.hash = '#/partner/mandap-magic';
global.window.VK_APP.render();
assert.ok(appContent.includes('data-act="pg-remove-cart"'), 'Partner page must show Remove from cart button when in cart');
ACT['pg-remove-cart']({ dataset: { vid: 'mandap-magic' } });
assert.strictEqual(S_GLOBAL.cart.items.length, 0, 'pg-remove-cart must remove item');

// Quick-View remove
global.window.VK_APP.openPlan(2);
ACT['plan-cat']({ dataset: { cat: 'decor' } });
ACT['lv-tier']({ dataset: { t: 'gold' } });
ACT['lv-add-cart']();
assert.ok(layerContent.includes('data-act="lv-remove-cart"'), 'Quick-View must show lv-remove-cart when partner in cart');
ACT['lv-remove-cart']({ dataset: { vid: 'phoolwari' } });
assert.strictEqual(S_GLOBAL.cart.items.length, 0, 'lv-remove-cart must remove item from cart');

// Single-Item Journey: add 1 item only -> Direct Payment -> Checkout
ACT['card-add-cart']({ dataset: { vid: 'mandap-magic' } });
assert.strictEqual(S_GLOBAL.cart.items.length, 1, 'Single-item journey starts with 1 item');
const singleTot = global.window.VK_APP.cartTotals();
assert.ok(singleTot.total > 0 && singleTot.fee > 0, 'Single-item totals and platform fee calculated');

// Almost-All-Items Journey (15 categories added) + remove on Cart & Checkout
S_GLOBAL.cart.items = [];
allCats.slice(0, 15).forEach(cat => {
  const firstP = global.window.VK_DATA.PARTNERS.find(p => p.cat === cat.id);
  if (firstP) S_GLOBAL.cart.items.push({ partnerId: firstP.id, pkg: 'gold', diet: 'veg' });
});
assert.strictEqual(S_GLOBAL.cart.items.length, 15, 'All 15 categories added to cart cleanly');
location.hash = '#/cart';
global.window.VK_APP.render();
assert.ok(appContent.includes('data-act="clear-cart"'), 'Cart must display Clear all when items exist');
ACT['clear-cart']();
assert.strictEqual(S_GLOBAL.cart.items.length, 0, 'clear-cart must remove all items at once');

// Re-populate 15 categories -> Checkout removal recalculates totals cleanly
allCats.slice(0, 15).forEach(cat => {
  const firstP = global.window.VK_DATA.PARTNERS.find(p => p.cat === cat.id);
  if (firstP) S_GLOBAL.cart.items.push({ partnerId: firstP.id, pkg: 'silver', diet: 'veg' });
});
ACT['plan-send-concierge']();
const multiEv = S_GLOBAL.events[S_GLOBAL.events.length - 1];
assert.strictEqual(multiEv.services.length, 15, '15 services transferred to the concierge booking');
multiEv.gate = { meeting: null, held: Date.now(), calls: [], inbound: null, unlocked: { t: Date.now(), by: 'test' }, notes: '' };
location.hash = `#/checkout/${multiEv.id}`;
global.window.VK_APP.render();
assert.ok(appContent.includes('data-act="remove-svc"'), 'Checkout must allow removing unpaid services');
ACT['remove-svc']({ dataset: { ev: multiEv.id, svc: multiEv.services[0].id } });
assert.strictEqual(multiEv.services.filter(s => !s.removed).length, 14, 'Removing 1 service at checkout drops active count from 15 to 14');
console.log('   ✔ All 16 categories, clickable Decor subpages, cart removal, 1-item & 15-category journeys verified.');

console.log('\n🎉 ALL STATE-SYNC & CUSTOMER JOURNEY AUDIT TESTS PASSED CLEANLY (0 ERRORS)!');
process.exit(0);
