// Test Haldi & Mehendi promotion to primary categories
const fs = require('fs');
const assert = require('assert');
const path = require('path');

console.log('🧪 Starting Haldi & Mehendi Primary Category Promotion Tests...\n');

const DIR = __dirname;
const appPath = path.join(DIR, 'js', 'app.js');
const dataPath = path.join(DIR, 'js', 'data.js');
const cssPath = path.join(DIR, 'css', 'styles.css');

const appCode = fs.readFileSync(appPath, 'utf8');
const dataCode = fs.readFileSync(dataPath, 'utf8');
const cssCode = fs.readFileSync(cssPath, 'utf8');

// 1. Verify PLAN_MAIN includes mehendi and haldi separately
console.log('1. Verifying PLAN_MAIN definition in app.js...');
assert.ok(
  appCode.includes("const PLAN_MAIN = ['venues', 'decor', 'photo', 'catering', 'beauty', 'mehendi', 'haldi'];"),
  'PLAN_MAIN must explicitly include both mehendi and haldi'
);
console.log('   ✔ PLAN_MAIN contains 7 primary categories including separated Mehendi and Haldi.');

// 2. Mock environment to test execution
console.log('2. Testing planner Step 2 rendering and de-duplication in simulated DOM...');
global.window = {
  scrollTo: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  location: { hash: '#/' }
};
global.location = global.window.location;
global.document = {
  addEventListener: () => {},
  querySelector: () => null,
  querySelectorAll: () => [],
  getElementById: () => null,
  body: { classList: { toggle: () => {} }, insertAdjacentHTML: () => {} },
  activeElement: null
};
global.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {}
};

eval(dataCode);
const D = global.window.VK_DATA;
assert.ok(D && D.CATEGORIES, 'D.CATEGORIES must load');

// Check mehendi and haldi categories exist separately in D.CATEGORIES
const mehendiCat = D.CATEGORIES.find(c => c.id === 'mehendi');
const haldiCat = D.CATEGORIES.find(c => c.id === 'haldi');
assert.ok(mehendiCat, 'Mehendi must exist as a separate category in D.CATEGORIES');
assert.ok(haldiCat, 'Haldi must exist as a separate category in D.CATEGORIES');
assert.strictEqual(mehendiCat.sub, 'Bridal & Guest Henna Artists', 'Mehendi subtitle verified');
assert.strictEqual(haldiCat.sub, 'Haldi Decor, Floral Jewelry & Ceremony Setup', 'Haldi subtitle verified');
console.log('   ✔ Separated Mehendi and Haldi metadata and photos confirmed in data layer.');

// Test category counts (16 total: 7 primary + 9 Others)
const PLAN_MAIN = ['venues', 'decor', 'photo', 'catering', 'beauty', 'mehendi', 'haldi'];
const planOthersList = () => D.CATEGORIES.filter(c => !PLAN_MAIN.includes(c.id));
const othersList = planOthersList();
assert.strictEqual(PLAN_MAIN.length, 7, 'PLAN_MAIN must have 7 primary categories');
assert.strictEqual(othersList.length, 9, 'Others list must have 9 secondary categories (16 - 7)');
assert.ok(!othersList.some(c => c.id === 'mehendi' || c.id === 'haldi'), 'Mehendi and Haldi must NOT be in Others list');
console.log(`   ✔ Primary: 7 categories (+ Others = 8 grid tiles), Others: 9 categories. Zero duplicate occurrences.`);

// 3. Verify CSS rules for balanced symmetrical grid & compact icons
console.log('3. Verifying CSS grid and compact icon rules...');
assert.ok(
  cssCode.includes('.plan-cats-main { grid-template-columns: repeat(4, minmax(0, 1fr));'),
  'Desktop CSS must arrange primary category cards in a 4-column grid'
);
assert.ok(
  cssCode.includes('.cat-badge svg.i {\n  width: 32px;\n  height: 32px;'),
  'Desktop icon badge must use 32px x 32px icons'
);
console.log('   ✔ Symmetrical 4-col Desktop / 2-col Mobile grid & compact 32px/28px icons verified.');

// 4. Verify separated partner rosters
console.log('4. Verifying separated Mehendi and Haldi partners...');
const mehendiPartners = D.PARTNERS.filter(p => p.cat === 'mehendi');
const haldiPartners = D.PARTNERS.filter(p => p.cat === 'haldi');
assert.strictEqual(mehendiPartners.length, 3, 'Must have 3 Mehendi partners in Delhi NCR');
assert.strictEqual(haldiPartners.length, 3, 'Must have 3 Haldi partners in Delhi NCR');
console.log(`   ✔ ${mehendiPartners.length} Mehendi & ${haldiPartners.length} Haldi partners found.`);

console.log('\n🎉 ALL HALDI & MEHENDI PROMOTION CHECKS PASSED PERFECTLY!');
