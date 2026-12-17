export type State = 'up' | 'down' | 'maintenance';

export type Result = State | { state: State; note?: string };

export interface Service {
  id: string;
  name: string;
  group?: string;
  url: string;
  init?: RequestInit;
  timeout?: number;
  maintenance?: Window[];
  /** Keep each check's response time, for the service's graph on the site. */
  record_rs?: boolean;
  check: (res: Response) => Result | Promise<Result>;
}

export interface Window {
  from: string;
  to: string;
  note?: string;
}

export interface Config {
  services: Service[];
}

export interface Outcome {
  state: State;
  note: string | null;
  error?: string;
  /** Milliseconds until the response's headers arrived. */
  ms?: number;
}

export interface Day {
  date: string;
  checks: number;
  up: number;
  down: number;
  maintenance: number;
}

export interface Span {
  from: string;
  to: string | null;
  state: 'down' | 'maintenance';
  note: string | null;
}

export interface ServiceHistory {
  id: string;
  name: string;
  group: string | null;
  state: State;
  note: string | null;
  since: string;
  days: Day[];
  outages: Span[];
  /** The last 24 hours of response times, oldest first; only with `record_rs`. */
  rs?: Sample[];
}

export interface Sample {
  at: string;
  /** null when the check was down. */
  ms: number | null;
}

export interface History {
  version: 1;
  checkedAt: string;
  builtAt: string | null;
  services: ServiceHistory[];
}
