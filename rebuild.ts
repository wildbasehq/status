const { CF_DEPLOY_HOOK, CF_API_TOKEN, CF_ACCOUNT_ID, CF_TRIGGER_ID } = process.env;
const signal = AbortSignal.timeout(15_000);

let res: Response;

if (CF_DEPLOY_HOOK) {
  res = await fetch(CF_DEPLOY_HOOK, { method: 'POST', signal });
} else if (CF_API_TOKEN && CF_ACCOUNT_ID && CF_TRIGGER_ID) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/builds/triggers/${CF_TRIGGER_ID}/builds`;

  res = await fetch(url, {
    method: 'POST',
    signal,
    headers: {
      Authorization: `Bearer ${CF_API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ branch: 'main' }),
  });
} else {
  console.log('Rebuild skipped: no Cloudflare secret set');
  process.exit(0);
}

if (!res.ok) {
  console.error(`Rebuild failed: HTTP ${res.status}`);
  process.exit(1);
}
console.log('Rebuild requested');
