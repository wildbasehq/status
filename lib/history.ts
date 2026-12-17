import { readFileSync } from 'node:fs';
import type { Config, Day, History, Outcome, Sample, ServiceHistory, Span } from '../types.ts';

const MAX_DAYS = 90;
const MAX_OUTAGES = 50;
const MAX_OUTAGE_AGE = 90 * 24 * 60 * 60 * 1000;
const MAX_SAMPLE_AGE = 24 * 60 * 60 * 1000;
const MAX_BYTES = 256 * 1024;
const REBUILD_EVERY = 60 * 60 * 1000;

const melbourne = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Australia/Melbourne',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function melbourneDate(at: Date): string {
  return melbourne.format(at);
}

export function readPrev(path: string): History | undefined {
  if (path === '-') return undefined;

  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    return undefined;
  }
  if (!text.trim()) return undefined;

  try {
    const prev = JSON.parse(text);
    if (Array.isArray(prev?.services)) return prev;
  } catch {}

  throw new Error(`${path} is not a history; refusing to start fresh`);
}

export function record(
  prev: History | undefined,
  config: Config,
  outcomes: Map<string, Outcome>,
  now: Date,
): History {
  const at = now.toISOString();

  const services = config.services.map((service): ServiceHistory => {
    const outcome = outcomes.get(service.id)!;
    const before = prev?.services.find((s) => s.id === service.id);

    return {
      id: service.id,
      name: service.name,
      group: service.group ?? null,
      state: outcome.state,
      note: outcome.note,
      since: before?.state === outcome.state ? before.since : at,
      days: addToDays(before?.days ?? [], melbourneDate(now), outcome),
      outages: addToOutages(before?.outages ?? [], outcome, now),
      ...(service.record_rs && { rs: addToSamples(before?.rs ?? [], outcome, now) }),
    };
  });

  return {
    version: 1,
    checkedAt: at,
    builtAt: prev?.builtAt ?? null,
    services,
  };
}

function addToDays(days: Day[], date: string, outcome: Outcome): Day[] {
  const last = days.at(-1);
  const today = last?.date === date ? { ...last } : { date, checks: 0, up: 0, down: 0, maintenance: 0 };

  today.checks++;
  today[outcome.state]++;

  const earlier = last?.date === date ? days.slice(0, -1) : days;
  return [...earlier, today].slice(-MAX_DAYS);
}

function addToOutages(outages: Span[], outcome: Outcome, now: Date): Span[] {
  const at = now.toISOString();
  const spans = outages.map((span) => ({ ...span }));
  const open = spans.find((span) => span.to === null);

  if (open?.state === outcome.state) {
    if (open.state === 'maintenance') open.note = outcome.note;
  } else {
    if (open) open.to = at;
    if (outcome.state !== 'up') {
      spans.push({ from: at, to: null, state: outcome.state, note: outcome.note });
    }
  }

  const cutoff = now.getTime() - MAX_OUTAGE_AGE;
  return spans
    .filter((span) => span.to === null || Date.parse(span.to) >= cutoff)
    .slice(-MAX_OUTAGES);
}

// A down check is a gap (null): its time says nothing about how fast the service is.
function addToSamples(samples: Sample[], outcome: Outcome, now: Date): Sample[] {
  const ms = outcome.state === 'down' ? null : (outcome.ms ?? null);
  const cutoff = now.getTime() - MAX_SAMPLE_AGE;
  return [...samples, { at: now.toISOString(), ms }].filter((sample) => Date.parse(sample.at) > cutoff);
}

export function serialize(history: History): string {
  const json = JSON.stringify(history);
  const bytes = Buffer.byteLength(json);

  if (bytes > MAX_BYTES) {
    throw new Error(`history.json would be ${bytes} bytes, over ${MAX_BYTES}`);
  }
  return json;
}

export function needsRebuild(prev: History | undefined, next: History, now: Date): boolean {
  if (!prev || prev.services.length !== next.services.length) return true;

  const changed = next.services.some((service) => {
    const before = prev.services.find((s) => s.id === service.id);
    return (
      !before ||
      before.state !== service.state ||
      before.note !== service.note ||
      before.name !== service.name
    );
  });
  if (changed) return true;

  return !next.builtAt || now.getTime() - Date.parse(next.builtAt) > REBUILD_EVERY;
}
