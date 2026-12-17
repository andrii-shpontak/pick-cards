import { existsSync, readFileSync } from 'node:fs';
import { OUTPUT, buildLicenseText } from './third-party-licenses.mjs';

const ALLOWED = new Set([
  'MIT',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  '0BSD',
  'Apache-2.0',
  'CC0-1.0',
  'Unlicense',
  'BlueOak-1.0.0',
  'Python-2.0',
]);

function normalize(license) {
  if (typeof license === 'string') return license;
  if (Array.isArray(license)) return license.map(normalize).join(' OR ');
  if (license && typeof license.type === 'string') return license.type;
  return '';
}

// OR needs one allowed operand, AND needs all of them. AND binds tighter than OR.
function isAllowed(expression) {
  const cleaned = expression.replace(/[()]/g, ' ').trim();
  if (!cleaned) return false;
  return cleaned
    .split(/\s+OR\s+/)
    .some((alternative) =>
      alternative.split(/\s+AND\s+/).every((id) => ALLOWED.has(id.trim().replace(/\+$/, ''))),
    );
}

const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf-8'));
const counts = new Map();
const offenders = [];

for (const [path, entry] of Object.entries(lock.packages ?? {})) {
  if (path === '' || entry.dev) continue;
  const license = normalize(entry.license) || 'UNKNOWN';
  counts.set(license, (counts.get(license) ?? 0) + 1);
  if (!isAllowed(license))
    offenders.push(`${path.replace(/^.*node_modules\//, '')}@${entry.version}: ${license}`);
}

console.log('Production dependency licenses:');
for (const [license, count] of [...counts].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${license}: ${count}`);
}

if (offenders.length > 0) {
  console.error('\nDisallowed or unknown licenses found:');
  for (const line of offenders) console.error(`  ${line}`);
  process.exit(1);
}

if (!existsSync(OUTPUT) || readFileSync(OUTPUT, 'utf-8') !== buildLicenseText()) {
  console.error('\nTHIRD_PARTY_LICENSES.txt is out of date. Run: npm run licenses:generate');
  process.exit(1);
}
