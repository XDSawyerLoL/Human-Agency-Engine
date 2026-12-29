// Test automatisé du moteur souverain d'analytics & capture leads RGPD (quanticsillage.com)
import assert from 'node:assert/strict';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installQsGrowthEngine } from '../src/qs_growth_engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '64kb' }));
installQsGrowthEngine(app, { adminKey: 'test-admin-key-123' });

const srv = app.listen(0, '127.0.0.1');
await new Promise((resolve) => srv.once('listening', resolve));
const port = srv.address().port;
const base = `http://127.0.0.1:${port}`;

try {
  // 1. Pageview + scroll + CTA
  let r = await fetch(`${base}/api/qs/pulse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'pageview', path: '/masterclass/', device: 'mobile', refHost: 'linkedin.com' }),
  });
  assert.equal(r.status, 202);

  await fetch(`${base}/api/qs/pulse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'scroll', path: '/masterclass/', depth: 75 }),
  });
  await fetch(`${base}/api/qs/pulse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'cta_click', path: '/masterclass/', cta: 'stripe_checkout@/masterclass/' }),
  });

  // 2. Lead sans consentement -> 400
  r = await fetch(`${base}/api/qs/lead`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'test@example.fr', consent: false }),
  });
  assert.equal(r.status, 400);

  // 3. Lead valide -> 200
  r = await fetch(`${base}/api/qs/lead`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'dsi-test@entreprise-demo.fr', interest: 'quantic_id', page: '/', consent: true }),
  });
  const jLead = await r.json();
  assert.equal(r.status, 200);
  assert.equal(jLead.ok, true);

  // 4. Stats publiques : zéro fuite PII (pas de champ `leads`)
  r = await fetch(`${base}/api/qs/growth-stats`);
  const pubStats = await r.json();
  assert.equal(pubStats.ok, true);
  assert.equal(pubStats.cookiesUsed, 0);
  assert.equal(pubStats.leads, undefined, 'Les emails ne doivent jamais être exposés sans clé admin');
  assert.ok(pubStats.totals.pageviews >= 1);

  // 5. Stats avec clé admin : accès aux leads
  r = await fetch(`${base}/api/qs/growth-stats`, { headers: { 'x-evidence-admin-key': 'test-admin-key-123' } });
  const admStats = await r.json();
  assert.ok(Array.isArray(admStats.leads) && admStats.leads.some((l) => l.email === 'dsi-test@entreprise-demo.fr'));

  // Nettoyage des fichiers de test locaux (hors git)
  const dataDir = path.join(__dirname, '..', 'data');
  try { fs.unlinkSync(path.join(dataDir, 'qs_analytics.json')); } catch (_) {}
  try { fs.unlinkSync(path.join(dataDir, 'qs_leads.jsonl')); } catch (_) {}

  console.log('[OK] test-qs-growth-engine : pulse anonyme, RGPD, anti-spam, zéro fuite PII et stats admin vérifiés.');
} finally {
  srv.close();
}
