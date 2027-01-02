#!/usr/bin/env node
/**
 * Release a new app version: picks the next number, records the release notes, and updates every
 * place the version is stored (web, iOS, Android, service worker, README).
 * When to use each level: docs/VERSIONING.md
 *
 * Usage: npm run release -- <major|minor|patch> --name "Release name" --note "What changed" [--note "..."]
 *        add --dry-run to see the next version without changing any file
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const VERSION_TS = path.join(ROOT, 'src/lib/version.ts');
const README = path.join(ROOT, 'README.md');
const PACKAGE_FILES = ['package.json', 'src/package.json'];
const LOCK_FILES = ['package-lock.json', 'src/package-lock.json'];

const LEVELS = ['major', 'minor', 'patch'];
const HISTORY_START = 'export const VERSION_HISTORY = [\n';
const README_VERSION = /^\*\*Version:\*\* .*$/m;

function fail(message) {
  console.error(`❌ ${message}`);
  console.error('Usage: npm run release -- <major|minor|patch> --name "Release name" --note "What changed" [--note "..."] [--dry-run]');
  process.exit(1);
}

function parseArgs(args) {
  const options = { level: '', name: '', notes: [], dryRun: false };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--name' || arg === '--note') {
      const value = args[++i]?.replace(/\s+/g, ' ').trim();
      if (!value || value.startsWith('--')) fail(`${arg} needs some text after it.`);
      if (arg === '--name') options.name = value;
      else options.notes.push(value);
    } else if (LEVELS.includes(arg) && !options.level) {
      options.level = arg;
    } else {
      fail(`Unexpected "${arg}".`);
    }
  }
  if (!options.level) fail('Say how big the release is: major, minor or patch.');
  if (!options.name) fail('Give the release a --name.');
  if (options.notes.length === 0) fail('Add at least one --note saying what changed.');
  return options;
}

function nextVersion(current, level) {
  const [major, minor, patch] = current.split('.').map(Number);
  if (level === 'major') return `${major + 1}.0.0`;
  if (level === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

/** Single-quoted TypeScript string, matching the rest of version.ts. */
function quote(text) {
  return `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

const { level, name, notes, dryRun } = parseArgs(process.argv.slice(2));

let source = fs.readFileSync(VERSION_TS, 'utf8');
const readme = fs.readFileSync(README, 'utf8');
const current = source.match(/export const APP_VERSION = '(\d+\.\d+\.\d+)'/)?.[1];

// Check everything that will be edited first, so a failure never leaves a half-made release.
if (!current) fail('Could not read APP_VERSION from src/lib/version.ts.');
for (const constant of ['VERSION_NAME', 'VERSION_DATE']) {
  if (!source.includes(`export const ${constant} = '`)) fail(`Could not find ${constant} in src/lib/version.ts.`);
}
if (!source.includes(HISTORY_START)) fail('Could not find VERSION_HISTORY in src/lib/version.ts.');
if (!README_VERSION.test(readme)) fail('Could not find the "**Version:**" line in README.md.');

const version = nextVersion(current, level);
const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

console.log(`${current} → ${version} (${level}): ${name}, ${date}`);
notes.forEach((note) => console.log(`  • ${note}`));
if (dryRun) {
  console.log('Dry run: no files changed.');
  process.exit(0);
}

const setConstant = (constant, value) => {
  const pattern = new RegExp(`export const ${constant} = '(?:[^'\\\\]|\\\\.)*'`);
  source = source.replace(pattern, () => `export const ${constant} = ${quote(value)}`);
};
setConstant('APP_VERSION', version);
setConstant('VERSION_NAME', name);
setConstant('VERSION_DATE', date);

const entry = [
  '  {',
  `    version: ${quote(version)},`,
  `    date: ${quote(date)},`,
  `    name: ${quote(name)},`,
  '    changes: [',
  ...notes.map((note) => `      ${quote(note)},`),
  '    ],',
  '  },',
  '',
].join('\n');
source = source.replace(HISTORY_START, () => HISTORY_START + entry);
fs.writeFileSync(VERSION_TS, source);

for (const file of [...PACKAGE_FILES, ...LOCK_FILES]) {
  const filePath = path.join(ROOT, file);
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  json.version = version;
  if (json.packages?.['']) json.packages[''].version = version;
  fs.writeFileSync(filePath, `${JSON.stringify(json, null, 2)}\n`);
}

fs.writeFileSync(README, readme.replace(README_VERSION, () => `**Version:** ${version} — *${name}* (${date})`));

// New build number, then iOS, Android and the service worker.
execFileSync(process.execPath, [path.join(__dirname, 'bump-build-number.js')], { cwd: ROOT, stdio: 'inherit' });

console.log(`✅ Version ${version} is ready to commit.`);
