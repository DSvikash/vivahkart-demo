#!/usr/bin/env node
/**
 * VivahKart AWS-Portable Build & Config Validation Script
 * Reads modular /config/events/*.json files, validates themes/assets/packages,
 * emits /js/events-bundle.js for zero-latency static delivery, and builds /dist
 * ready for AWS S3 + CloudFront, Amplify, ECS, or GitHub Pages.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const EVENTS_DIR = path.join(ROOT, 'config', 'events');
const IMG_DIR = path.join(ROOT, 'img');
const BUNDLE_OUT = path.join(ROOT, 'js', 'events-bundle.js');
const DIST_DIR = path.join(ROOT, 'dist');

const REQUIRED_EVENTS = [
  'wedding',
  'engagement',
  'anniversary',
  'corporate',
  'birthday',
  'baby-shower',
  'kitty-party',
  'haldi',
  'mehendi',
  'other'
];

function checkImgExists(id, ctx) {
  if (!id) throw new Error(`${ctx}: missing image id`);
  const jpg = path.join(IMG_DIR, `${id}.jpg`);
  const svg = path.join(IMG_DIR, `${id}.svg`);
  if (!fs.existsSync(jpg) && !fs.existsSync(svg) && !fs.existsSync(path.join(ROOT, id))) {
    throw new Error(`${ctx}: bundled image not found for "${id}"`);
  }
}

function validateEventConfig(cfg, fileName) {
  const ctx = `config/events/${fileName}`;
  ['id', 'slug', 'label', 'subtitle', 'tilePhoto', 'heroPhoto', 'theme', 'mainCategories', 'otherCategories'].forEach(k => {
    if (cfg[k] === undefined || cfg[k] === null || cfg[k] === '') {
      throw new Error(`${ctx}: missing required field "${k}"`);
    }
  });
  checkImgExists(cfg.tilePhoto, `${ctx}.tilePhoto`);
  checkImgExists(cfg.heroPhoto, `${ctx}.heroPhoto`);
  ['primary', 'secondary', 'accent', 'heroGradient', 'cardOverlay', 'badgeBg', 'badgeText'].forEach(tk => {
    if (!cfg.theme[tk]) throw new Error(`${ctx}.theme: missing "${tk}"`);
  });

  if (cfg.categoryOverrides) {
    for (const [catId, ov] of Object.entries(cfg.categoryOverrides)) {
      if (ov.tilePhoto) checkImgExists(ov.tilePhoto, `${ctx}.categoryOverrides.${catId}.tilePhoto`);
      if (ov.heroPhoto) checkImgExists(ov.heroPhoto, `${ctx}.categoryOverrides.${catId}.heroPhoto`);
      if (Array.isArray(ov.subs)) {
        ov.subs.forEach(s => {
          if (s.photo) checkImgExists(s.photo, `${ctx}.categoryOverrides.${catId}.subs[${s.name}]`);
        });
      }
    }
  }

  if (Array.isArray(cfg.subEvents)) {
    cfg.subEvents.forEach(se => checkImgExists(se.photo, `${ctx}.subEvents[${se.label}]`));
  }

  (cfg.partners || []).forEach(p => {
    if (!p.id || !p.cat || !p.name) throw new Error(`${ctx}.partners: invalid partner record`);
    if (!Array.isArray(p.photos) || !p.photos.length) throw new Error(`${ctx}.partners[${p.id}]: missing photos`);
    p.photos.forEach(ph => checkImgExists(ph, `${ctx}.partners[${p.id}].photos`));
    const tiers = (p.packages || []).map(x => x.id);
    ['silver', 'gold', 'platinum'].forEach(reqTier => {
      if (!tiers.includes(reqTier)) throw new Error(`${ctx}.partners[${p.id}]: missing standardized package tier "${reqTier}"`);
    });
  });

  // Helpline & phone safety check: zero 10-digit Indian phone numbers in event configs
  const rawStr = JSON.stringify(cfg);
  const phoneHit = rawStr.match(/\b[6-9]\d{9}\b/);
  if (phoneHit) {
    throw new Error(`${ctx}: unexpected 10-digit phone literal ${phoneHit[0]}`);
  }
}

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
}

function runBuild() {
  if (!fs.existsSync(EVENTS_DIR)) throw new Error(`Missing events directory: ${EVENTS_DIR}`);
  const files = fs.readdirSync(EVENTS_DIR).filter(f => f.endsWith('.json'));
  const configs = files.map(f => {
    const parsed = JSON.parse(fs.readFileSync(path.join(EVENTS_DIR, f), 'utf8'));
    validateEventConfig(parsed, f);
    return parsed;
  }).sort((a, b) => (a.sortOrder || 99) - (b.sortOrder || 99));

  const slugs = configs.map(c => c.slug);
  REQUIRED_EVENTS.forEach(req => {
    if (!slugs.includes(req)) throw new Error(`Missing required event config: config/events/${req}.json`);
  });

  const banner = '/* Auto-generated from /config/events/*.json via `npm run build` — single source of truth. */\n';
  const bundleBody = `${banner}(function () {\n  window.VK_EVENTS = ${JSON.stringify(configs, null, 2)};\n})();\n`;
  fs.writeFileSync(BUNDLE_OUT, bundleBody, 'utf8');

  if (fs.existsSync(DIST_DIR)) fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(DIST_DIR, 'index.html'));
  if (fs.existsSync(path.join(ROOT, '.env.example'))) {
    fs.copyFileSync(path.join(ROOT, '.env.example'), path.join(DIST_DIR, '.env.example'));
  }
  copyDirRecursive(path.join(ROOT, 'css'), path.join(DIST_DIR, 'css'));
  copyDirRecursive(path.join(ROOT, 'js'), path.join(DIST_DIR, 'js'));
  copyDirRecursive(path.join(ROOT, 'img'), path.join(DIST_DIR, 'img'));
  copyDirRecursive(path.join(ROOT, 'config'), path.join(DIST_DIR, 'config'));

  console.log(`✔ Built & validated ${configs.length} event configs -> js/events-bundle.js & dist/`);
}

runBuild();
