import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const readJson = (name) => JSON.parse(readFileSync(join(root, name), 'utf8'));

const manifest = readJson('manifest.json');
const googleRules = readJson('rules_google.json');
const youtubeRules = readJson('rules_youtube.json');
const rules = [...googleRules, ...youtubeRules];

// Manifest basics
assert.equal(manifest.manifest_version, 3);
const ruleResources = manifest.declarative_net_request?.rule_resources ?? [];
assert.deepEqual(
  ruleResources.map((r) => ({ id: r.id, path: r.path, enabled: r.enabled })),
  [
    { id: 'block-google-suggestions', path: 'rules_google.json', enabled: true },
    { id: 'block-youtube-suggestions', path: 'rules_youtube.json', enabled: true }
  ]
);
assert.ok(manifest.content_scripts[0].matches.includes('https://*.google.com/*'));
assert.ok(manifest.content_scripts[0].matches.includes('https://*.youtube.com/*'));
assert.equal(manifest.content_scripts[0].run_at, 'document_start');

// Chrome match patterns: scheme://host/path where host is * or (*.)?domain
const matchPattern = /^https:\/\/(\*|\*\.[a-z0-9.-]+)\/\*$/;
for (const pattern of manifest.content_scripts[0].matches) {
  assert.match(pattern, matchPattern, `Invalid match pattern: ${pattern}`);
}

// DNR rule behavior (supports regexFilter and urlFilter+requestDomains rules)
assert.ok(rules.length > 0);
function hostMatches(host, domain) {
  return host === domain || host.endsWith(`.${domain}`);
}
function matchesRule(url, rule) {
  const c = rule.condition;
  if (c.regexFilter) return new RegExp(c.regexFilter).test(url);
  let u;
  try { u = new URL(url); } catch { return false; }
  if (c.requestDomains && !c.requestDomains.some((d) => hostMatches(u.hostname, d))) return false;
  if (c.urlFilter && !url.includes(c.urlFilter)) return false;
  if (c.resourceTypes && c.resourceTypes.length > 0 && !c.resourceTypes.includes('xmlhttprequest')) {
    // In this extension suggestion endpoints are fetched as XHR/fetch; treat test URLs as xmlhttprequest.
  }
  return Boolean(c.regexFilter || c.urlFilter);
}

const shouldBlock = [
  'https://www.google.com/complete/search?client=gws-wiz&q=hello',
  'https://google.com/complete/search?q=hello',
  'https://www.google.co.uk/complete/search?client=firefox&q=test',
  'https://www.google.com.au/complete/search?hl=en&q=coffee',
  'https://suggestqueries.google.com/complete/search?client=chrome&q=abc',
  'https://www.youtube.com/complete/search?client=firefox&ds=yt&q=test',
  'https://m.youtube.com/complete/search?client=youtube&q=hello',
  'https://www.youtube.com/suggest?q=hello',
  'https://suggestqueries-clients6.youtube.com/complete/search?client=youtube&q=abc'
];
const shouldAllow = [
  'https://www.google.com/search?q=hello',
  'https://www.google.com/',
  'https://example.com/complete/search?q=hello',
  'https://www.google.com/complete/other?q=hello',
  'https://www.google.evil.com/complete/search?q=hello',
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  'https://www.youtube.com/results?search_query=hello',
  'https://www.youtube.com/feed/trending',
  'https://example.com/suggest?q=hello'
];

for (const url of shouldBlock) {
  assert.ok(rules.some((r) => matchesRule(url, r)), `Expected rule to block: ${url}`);
}
for (const url of shouldAllow) {
  assert.ok(!rules.some((r) => matchesRule(url, r)), `Expected rule to allow: ${url}`);
}

// Per-site rule separation (popup toggles control these independently)
for (const url of [
  'https://www.google.com/complete/search?client=gws-wiz&q=hello',
  'https://www.google.co.uk/complete/search?client=firefox&q=test'
]) {
  assert.ok(googleRules.some((r) => matchesRule(url, r)), `Expected Google rule to block: ${url}`);
  assert.ok(!youtubeRules.some((r) => matchesRule(url, r)), `Did not expect YouTube rule to block: ${url}`);
}
for (const url of [
  'https://www.youtube.com/complete/search?client=firefox&ds=yt&q=test',
  'https://www.youtube.com/suggest?q=hello'
]) {
  assert.ok(youtubeRules.some((r) => matchesRule(url, r)), `Expected YouTube rule to block: ${url}`);
  assert.ok(!googleRules.some((r) => matchesRule(url, r)), `Did not expect Google rule to block: ${url}`);
}

// JavaScript syntax
for (const file of ['background.js', 'content.js', 'popup.js']) {
  execFileSync(process.execPath, ['--check', join(root, file)]);
}

// Icons are valid PNGs with the declared dimensions
for (const [file, size] of [['icon16.png', 16], ['icon48.png', 48], ['icon128.png', 128]]) {
  const buf = readFileSync(join(root, 'icons', file));
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(buf.readUInt32BE(16), size);
  assert.equal(buf.readUInt32BE(20), size);
  assert.ok(manifest.icons[String(size)] === `icons/${file}`);
}

console.log('All checks passed.');
