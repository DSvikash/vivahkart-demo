#!/usr/bin/env node
const { execSync } = require('child_process');
const path = require('path');

const DEMO_DIR = path.resolve(__dirname, '..');
const WORKSPACE_DIR = path.resolve(DEMO_DIR, '..', '..');

const demoTests = [
  'test-audit.js',
  'test-business-portal.js',
  'test-clock.js',
  'test-e2e-mobile-loop.js',
  'test-haldi-navigation-fix.js',
  'test-haldi-promotion.js',
  'test-mobile-responsiveness.js',
  'test-package-selection-audit.js',
  'test-state-sync-audit.js',
  'test-multievent-e2e.js'
];

const rootTests = [
  '04_Website/vivahkart-demo/test-e2e-journey.js',
  '04_Website/vivahkart-demo/test-stage3-scenarios.js',
  '04_Website/vivahkart-demo/test-venue-vis.js'
];

for (const file of demoTests) {
  execSync(`node ${file}`, { cwd: DEMO_DIR, stdio: 'inherit' });
}
for (const file of rootTests) {
  execSync(`node ${file}`, { cwd: WORKSPACE_DIR, stdio: 'inherit' });
}
console.log(`\n✅ ALL ${demoTests.length + rootTests.length} REGRESSION & MULTI-EVENT TEST SUITES PASSED!`);
