import { appendFileSync, writeFileSync } from 'node:fs';
import config from './status.config.ts';
import { needsRebuild, readPrev, record, serialize } from './lib/history.ts';
import { runCheck } from './lib/run.ts';

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const args = process.argv.slice(2);
const force = args.includes('--force');
const [prevPath, nextPath] = args.filter((arg) => arg !== '--force');

if (!prevPath || !nextPath) {
  fail('Usage: node check.ts <prev.json | -> <next.json> [--force]');
}

const ids = config.services.map((service) => service.id);
for (const id of ids) {
  if (!KEBAB.test(id)) fail(`Service id "${id}" must be lowercase kebab-case`);
  if (ids.indexOf(id) !== ids.lastIndexOf(id)) fail(`Service id "${id}" is used twice`);
}

for (const service of config.services) {
  for (const window of service.maintenance ?? []) {
    if (!(Date.parse(window.from) < Date.parse(window.to))) {
      fail(`${service.id}: maintenance window ${window.from} to ${window.to} is not a valid range`);
    }
  }
}

let prev;
try {
  prev = readPrev(prevPath);
} catch (err) {
  fail(String(err));
}
console.log(prev ? `Read ${prevPath}` : 'No previous history: starting fresh');

const now = new Date();
const results = await Promise.all(
  config.services.map(async (service) => [service.id, await runCheck(service, now)] as const),
);
const outcomes = new Map(results);

const next = record(prev, config, outcomes, now);
const rebuild = force || needsRebuild(prev, next, now);
if (rebuild) next.builtAt = now.toISOString();

writeFileSync(nextPath, serialize(next));

const width = Math.max(...ids.map((id) => id.length));
for (const [id, outcome] of outcomes) {
  const parts = [id.padEnd(width), outcome.state.padEnd(11)];
  if (outcome.note) parts.push(oneLine(outcome.note));
  if (outcome.error) parts.push(`(${oneLine(outcome.error)})`);

  console.log(parts.join('  ').trimEnd());
}

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `rebuild=${rebuild}\n`);
}

function oneLine(text: string): string {
  return text.replace(/[\s\p{Cc}]+/gu, ' ').trim();
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}
