import type { Outcome, Result, Service } from '../types.ts';

const STATES = ['up', 'down', 'maintenance'];
const NOTE_LENGTH = 140;
const RETRY_DELAY = 10_000;

export async function runCheck(service: Service, now: Date): Promise<Outcome> {
  const first = await attempt(service);
  if (first.state !== 'down') return first;

  const window = service.maintenance?.find(
    (w) => Date.parse(w.from) <= now.getTime() && now.getTime() < Date.parse(w.to),
  );
  if (window) return { state: 'maintenance', note: window.note ?? null };

  await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
  return attempt(service);
}

async function attempt(service: Service): Promise<Outcome> {
  const signal = AbortSignal.timeout(service.timeout ?? 10_000);
  let res: Response | undefined;

  const start = performance.now();

  try {
    res = await fetch(service.url, { ...service.init, signal });
    const ms = Math.round(performance.now() - start);
    const outcome = toOutcome(await service.check(res));

    if (outcome.state === 'down') {
      return { ...outcome, error: describe(res) };
    }
    return { ...outcome, ms };
  } catch (err) {
    const error = res ? `${err} · ${describe(res)}` : String(err);
    return { state: 'down', note: null, error };
  }
}

function toOutcome(result: Result): Outcome {
  const { state, note } = typeof result === 'string' ? { state: result, note: undefined } : result;

  if (!STATES.includes(state)) {
    throw new Error(`Invalid check result: ${JSON.stringify(result)}`);
  }

  return {
    state,
    note: typeof note === 'string' ? Array.from(note).slice(0, NOTE_LENGTH).join('') : null,
  };
}

function describe(res: Response): string {
  const parts = [`HTTP ${res.status}`];

  const server = res.headers.get('server');
  if (server) parts.push(`server=${server}`);

  const mitigated = res.headers.get('cf-mitigated');
  if (mitigated) parts.push(`cf-mitigated=${mitigated}`);

  return parts.join(' ');
}
