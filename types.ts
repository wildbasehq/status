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
}

export interface History {
  version: 1;
  checkedAt: string;
  builtAt: string | null;
  services: ServiceHistory[];
}
