import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
export const OUTPUT = join(root, 'THIRD_PARTY_LICENSES.txt');

const LICENSE_FILE = /^(licen[sc]e|copying|notice)([-._].*)?$/i;
const SEPARATOR = '='.repeat(78);

// The WASM reader is compiled from zxing-cpp, which ships no license file of its own in node_modules.
const WASM_NOTICE = [
  'zxing-cpp (compiled into zxing_reader.wasm, used by the barcode scanner)',
  'License: Apache-2.0',
  'Copyright 2016 Nu-book Inc., Copyright 2016 ZXing authors, and other zxing-cpp contributors.',
  'Source: https://github.com/zxing-cpp/zxing-cpp',
  '',
  readFileSync(join(root, 'scripts/licenses/apache-2.0.txt'), 'utf-8').trim(),
];

function normalize(license) {
  if (typeof license === 'string') return license;
  if (Array.isArray(license)) return license.map(normalize).join(' OR ');
  if (license && typeof license.type === 'string') return license.type;
  return 'UNKNOWN';
}

function readText(path) {
  return readFileSync(path, 'utf-8').replace(/\r\n?/g, '\n').trim();
}

function describePackage(path, entry) {
  const dir = join(root, path);
  const files = existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => LICENSE_FILE.test(f))
        .sort()
    : [];
  const texts = files.map((file) => ({ file, text: readText(join(dir, file)) }));
  const copyright = texts
    .flatMap(({ text }) => text.split('\n').map((line) => line.trim()))
    .find((line) => /^(copyright|\(c\))/i.test(line));
  return {
    name: path.replace(/^.*node_modules\//, ''),
    version: entry.version,
    license: normalize(entry.license),
    copyright,
    texts,
  };
}

export function buildLicenseText() {
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf-8'));
  const packages = Object.entries(lock.packages ?? {})
    .filter(([path, entry]) => path !== '' && !entry.dev)
    .map(([path, entry]) => describePackage(path, entry))
    .sort((a, b) => a.name.localeCompare(b.name));

  const parts = [
    'Third-party software used by Pick Cards (Пік)',
    '',
    'Pick Cards itself is released under the MIT License (see LICENSE).',
    'The production build includes the packages listed below.',
  ];
  for (const pkg of packages) {
    parts.push('', SEPARATOR, `${pkg.name} ${pkg.version}`, `License: ${pkg.license}`);
    if (pkg.copyright) parts.push(pkg.copyright);
    for (const { file, text } of pkg.texts) {
      parts.push('', pkg.texts.length > 1 ? `--- ${file} ---` : '', text);
    }
  }
  parts.push('', SEPARATOR, ...WASM_NOTICE, '');
  return parts.join('\n').replace(/\n{3,}/g, '\n\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(OUTPUT, buildLicenseText());
  console.log(`Wrote ${OUTPUT}`);
}
