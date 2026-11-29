/* FAUX serveur Resend (boucle locale) : vérifie ce que le pilote envoie, selon la documentation officielle. Aucun accès réseau externe. */
import http from 'node:http';

export const FAKE_KEY = 're_FAKE_cle_de_test_0123456789';

export async function startMockResend() {
  const state = { sends: [], posts: 0, byKey: new Map(), script: [], lastEvent: 'delivered', retrieves: 0 };
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const reply = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
      if (req.headers.authorization !== `Bearer ${FAKE_KEY}`) return reply(401, { name: 'restricted_api_key', message: 'API key is invalid' });
      if (req.method === 'POST' && req.url === '/emails') {
        state.posts++;
        const step = state.script.shift() || 'ok';
        const key = req.headers['idempotency-key'];
        if (step === 'http429') return reply(429, { name: 'daily_quota_exceeded', message: 'x' });
        if (step === 'http500') return reply(500, { name: 'internal_server_error', message: 'x' });
        if (step === 'http403') return reply(403, { name: 'validation_error', message: 'You can only send testing emails to your own email address' });
        if (step === 'conc') return reply(409, { name: 'concurrent_idempotent_requests', message: 'x' });
        if (step === 'diff') return reply(409, { name: 'invalid_idempotent_request', message: 'x' });
        if (step === 'hang') return;                       // ne répond jamais
        const body = JSON.parse(Buffer.concat(chunks).toString());
        if (key && state.byKey.has(key)) return reply(200, { id: state.byKey.get(key) });   // même clé : même réponse, pas de nouvel envoi
        const id = `mock-${state.sends.length + 1}-0000-4000-8000-000000000000`;
        if (key) state.byKey.set(key, id);
        state.sends.push({ id, key, headers: req.headers, body });
        if (step === 'accept_then_hang') return;           // accepté mais la réponse n'arrive jamais
        return reply(200, { id });
      }
      const m = req.url.match(/^\/emails\/([^/]+)$/);
      if (req.method === 'GET' && m) { state.retrieves++; return reply(200, { object: 'email', id: m[1], last_event: state.lastEvent }); }
      reply(404, { name: 'not_found' });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { state, url: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections?.(); return new Promise((r) => server.close(r)); } };
}
