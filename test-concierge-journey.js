// Concierge journey: 7 customer stages, 5-step concierge pipeline, and the payment unlock gate.
const fs = require('fs');
const path = require('path');

global.location = { hash: '#/' };
const storage = {};
global.window = {
  addEventListener: () => {},
  scrollTo: () => {},
  location: global.location,
  localStorage: { getItem: k => storage[k] || null, setItem: (k, v) => { storage[k] = String(v); }, removeItem: k => { delete storage[k]; } }
};
global.sessionStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const makeEl = s => ({
  id: s, innerHTML: '', className: '', textContent: '', value: '', dataset: {},
  classList: { toggle: () => {}, add: () => {}, remove: () => {} },
  querySelector: () => makeEl(s), querySelectorAll: () => [], closest: () => null,
  scrollTop: 0, scrollHeight: 100, clientHeight: 50, insertAdjacentHTML: () => {}, appendChild: () => {}, remove: () => {}, setAttribute: () => {}, focus: () => {}
});
global.document = { createElement: () => makeEl('x'), getElementById: () => null, addEventListener: () => {}, querySelector: s => makeEl(s), querySelectorAll: () => [], activeElement: null, body: makeEl('body') };
global.navigator = { clipboard: { writeText: () => Promise.resolve() } };
global.setInterval = () => 0;

eval(fs.readFileSync(path.join(__dirname, 'js', 'data.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, 'js', 'app.js'), 'utf8'));

const A = window.VK_APP, S = A.S;
let fail = 0;
const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) fail++; };
const btn = (ev, extra) => ({ dataset: Object.assign({ ev: ev.id }, extra || {}), closest: () => null });
const callBox = (result, note) => ({ querySelector: sel => ({ value: sel.includes('note') ? (note || '') : result }) });
const logCall = (ev, dir, result) => A.ACT['cg-log-call']({ dataset: { ev: ev.id, dir }, closest: () => callBox(result) });

function seed() {
  A.ACT['cg-seed']();
  const ev = S.events[S.events.length - 1];
  ev.services.forEach(s => { s.respondAt = 0; s.response = 'confirmed'; });
  return ev;
}

try {
  // ---- stage model ----
  const ev = seed();
  ev.services.forEach(s => { s.respondAt = Date.now() + 1e9; });
  check('stageOf: all partners awaiting -> stage 2 (requests sent is done)', A.stageOf(ev) === 2);
  ev.services.forEach(s => { s.respondAt = 0; });
  check('stageOf: partners replied, replies not confirmed -> stage 3', A.stageOf(ev) === 3);
  ev.services.forEach(s => { s.qConfirmed = true; });
  check('stageOf: replies confirmed -> stage 4 Welcome Conversation', A.stageOf(ev) === 4);

  // ---- calls and verification ----
  const g = A.gateOf(ev);
  logCall(ev, 'out', 'No answer');
  logCall(ev, 'out', 'Busy');
  logCall(ev, 'out', 'Voicemail');
  check('No answer, Busy, Voicemail keep customer unverified', !A.verified(g));
  check('every logged call is stored with direction, outcome and time', g.calls.length === 3 && g.calls.every(c => c.dir === 'out' && c.result && c.t));
  logCall(ev, 'in', 'Answered');
  check('an inbound call verifies the customer', A.verified(g));

  const ev2 = seed(); ev2.services.forEach(s => { s.qConfirmed = true; });
  logCall(ev2, 'out', 'Answered');
  check('an answered outbound call verifies the customer', A.verified(A.gateOf(ev2)));

  // ---- the blocker: unlock needs held + verified + blueprint approved ----
  const ev3 = seed(); ev3.services.forEach(s => { s.qConfirmed = true; });
  const g3 = A.gateOf(ev3);
  g3.meeting = { date: '2027-01-10', time: '11:00 am', mode: 'Video call' };
  g3.held = Date.now();
  A.journeyOf(ev3).blueprintApproved = Date.now();
  check('canUnlock is false when the customer is not verified', A.canUnlock(ev3) === false);
  A.ACT['cg-unlock'](btn(ev3));
  check('cg-unlock refuses an unverified customer (held + blueprint approved)', !g3.unlocked);
  logCall(ev3, 'out', 'Answered');
  A.journeyOf(ev3).blueprintApproved = null;
  A.ACT['cg-unlock'](btn(ev3));
  check('cg-unlock refuses when the blueprint is not approved', !g3.unlocked);
  A.journeyOf(ev3).blueprintApproved = Date.now();
  check('stageOf: held + verified + approved -> stage 6 Payment', A.stageOf(ev3) === 6);
  check('canUnlock is true with all three checks', A.canUnlock(ev3) === true);
  A.ACT['cg-unlock'](btn(ev3));
  check('cg-unlock works with all three checks', !!g3.unlocked);
  check('unlock auto-sends the WhatsApp booking summary', !!g3.waSent);

  // ---- customer view ----
  const html = A.pageMyEvent(ev3.id);
  const count = (s, re) => (s.match(re) || []).length;
  check('My Event renders 7 stage cards', count(html, /class="me-sc[ "]/g) === 7);
  check('My Event shows the WhatsApp delivered box after unlock', html.includes('WhatsApp booking summary delivered'));
  const h1 = A.pageMyEvent(ev.id);
  check('stage-4 event: 3 Done, 1 Current, 3 Ahead', count(h1, /me-sc done/g) === 3 && count(h1, /me-sc cur/g) === 1 && count(h1, /me-sc ahead/g) === 3);
  check('Stage 4 shows the inline meeting scheduler', h1.includes('type="datetime-local"') && h1.includes('Schedule Welcome Conversation'));
  check('Demo Mode clock is shown', h1.includes('Demo Mode clock'));

  // ---- SLA ----
  const ev4 = seed();
  check('SLA badge counts down inside the window', /due in \d+h \d+m/.test(A.slaText(ev4)));
  ev4.createdAt -= 3 * 3600e3;
  check('SLA badge shows Overdue after 2 hours', A.slaText(ev4).includes('Overdue'));

  // ---- demo clock ----
  const before = window.CLOCK.offset;
  A.ACT['clock-add']({ dataset: { days: '1' } });
  check('+1 day moves the demo clock by a day', window.CLOCK.offset - before === 864e5);
  window.CLOCK.offset = before;

  // ---- concierge console ----
  S.staff = { name: 'Ananya Mehra' };
  const cg = A.pageConcierge(ev.id);
  check('console header is "Customer verification queue"', cg.includes('Customer verification queue'));
  check('console has an Active customer picker', cg.includes('data-change="cg-pick"'));
  check('console shows 5 pipeline steps', count(cg, /class="pl-step[ "]/g) === 5);
  check('console offers 4 call outcomes', ['Answered', 'No answer', 'Busy', 'Voicemail'].every(o => cg.includes(`<option>${o}</option>`)));
  check('console has the three unlock checks', ['Conversation held', 'Customer verified', 'Blueprint approved'].every(t => cg.includes(t)));
  S.staff = null;
} catch (e) {
  console.log('FAIL threw: ' + (e && e.stack || e));
  fail++;
}
console.log(fail ? `\n${fail} concierge check(s) failed` : '\nALL CONCIERGE JOURNEY CHECKS PASSED');
process.exit(fail ? 1 : 0);
