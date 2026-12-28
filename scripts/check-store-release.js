#!/usr/bin/env node
/**
 * Stops a store build that would ship without in-app purchases, or as a wrapper around the website.
 * Usage: npm run check:release (also runs at the start of npm run mobile:build)
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const KEY_PREFIXES = {
  VITE_REVENUECAT_IOS_API_KEY: { prefix: 'appl_', store: 'App Store' },
  VITE_REVENUECAT_ANDROID_API_KEY: { prefix: 'goog_', store: 'Google Play' },
};

/** Same precedence as `vite build`: real environment first, then the most specific file. */
function readEnv(name) {
  if (process.env[name]) return process.env[name];
  for (const file of ['.env.production.local', '.env.production', '.env.local', '.env']) {
    const filePath = path.join(ROOT, file);
    if (!fs.existsSync(filePath)) continue;
    const match = fs.readFileSync(filePath, 'utf8').match(new RegExp(`^\\s*(?:export\\s+)?${name}\\s*=\\s*(.*)$`, 'm'));
    const value = match?.[1].trim().replace(/^(['"])(.*)\1$/, '$2');
    if (value) return value;
  }
  return '';
}

const errors = [];
const warnings = [];

for (const [name, { prefix, store }] of Object.entries(KEY_PREFIXES)) {
  const value = readEnv(name);
  if (value.startsWith(prefix)) continue;
  const problem = value
    ? `${name} should start with "${prefix}". Use the public ${store} key from RevenueCat → Project settings → API keys.`
    : `${name} is missing from .env, so subscriptions cannot be bought in the ${store} build.`;
  // Only iOS is being released now; Android is reported but does not block.
  (prefix === 'appl_' ? errors : warnings).push(problem);
}

const constants = fs.readFileSync(path.join(ROOT, 'src/lib/mobile-constants.ts'), 'utf8');
if (!/MOBILE_USE_CLOUD_WEB_APP = false;/.test(constants)) {
  errors.push('MOBILE_USE_CLOUD_WEB_APP must be false in src/lib/mobile-constants.ts for a store build.');
}

warnings.forEach((message) => console.warn(`⚠️  ${message}`));
if (errors.length > 0) {
  errors.forEach((message) => console.error(`❌ ${message}`));
  process.exit(1);
}
console.log('✅ Store release checks passed');
