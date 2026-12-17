# Wild HQ status

Checks Wild HQ's services every five minutes for the status page on
[wildhq.org](https://wildhq.org).

Services live in `status.config.ts`. Each has a `url` and a `check` that gets
the `Response` and returns `'up'`, `'down'` or `'maintenance'`, or
`{ state, note }`.

For planned work, add `maintenance` windows to a service. While one is on, a
failed check shows as maintenance instead of down:

```ts
maintenance: [
  { from: '2026-12-20T22:00+11:00', to: '2026-12-21T01:00+11:00', note: 'Database upgrade' },
],
```

To graph a service's response time on its status window, set `record_rs: true`.
Each check then keeps how long the response took to arrive, for the last 24
hours; a check that was down is kept as a gap.
