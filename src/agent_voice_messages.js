// Messages vocaux laissés aux agents IA Hélène et Inès depuis la page Équipe (11/12/2026).
// Le site ne fait que DÉPOSER les messages. Le PC de Quantic Sillage vient les chercher (jeton secret),
// les traite localement, puis les supprime. Le site n'a jamais accès au PC.
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const AGENTS = { helene: 'Hélène Varenne', ines: 'Inès Castellane' };
const TYPES = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav' };
const MAX_AUDIO = 2_500_000;          // ~60 s de voix compressée
const MAX_PAR_IP_HEURE = 3;
const MAX_PAR_JOUR = 60;
const MAX_FICHIERS = 300;
const RETENTION_MS = 30 * 24 * 3600 * 1000;
const EMAIL_RE = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,180}\.[a-z]{2,24}$/i;
const ID_RE = /^[a-f0-9]{24}$/;

function dossier() {
  return process.env.QS_MESSAGES_DIR || path.join(os.homedir(), 'qs_messages_vocaux');
}

const parIp = new Map();
let jour = { date: '', n: 0 };

function limiteAtteinte(ip) {
  const now = Date.now();
  const liste = (parIp.get(ip) || []).filter(t => now - t < 3600_000);
  parIp.set(ip, liste);
  const d = new Date().toISOString().slice(0, 10);
  if (jour.date !== d) jour = { date: d, n: 0 };
  return liste.length >= MAX_PAR_IP_HEURE || jour.n >= MAX_PAR_JOUR;
}

async function purger(dir) {
  let noms = [];
  try { noms = await fs.readdir(dir); } catch { return 0; }
  const now = Date.now();
  for (const n of noms) {
    try {
      const st = await fs.stat(path.join(dir, n));
      if (now - st.mtimeMs > RETENTION_MS) await fs.unlink(path.join(dir, n));
    } catch { /* ignore */ }
  }
  try { return (await fs.readdir(dir)).filter(n => n.endsWith('.json')).length; } catch { return 0; }
}

function autorise(req) {
  const attendu = process.env.QS_MESSAGES_TOKEN || '';
  const recu = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (attendu.length < 32 || recu.length !== attendu.length) return false;
  return crypto.timingSafeEqual(Buffer.from(recu), Buffer.from(attendu));
}

export function installAgentVoiceMessages(app) {
  // Dépôt public (page Équipe). Corps JSON : { agent, email, consentement, type, audio (base64) }.
  app.post('/api/message-vocal', express.json({ limit: '4mb' }), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const b = req.body || {};
    if (b.site) return res.status(200).json({ ok: true }); // champ piège anti-robot
    const agent = String(b.agent || '');
    const email = String(b.email || '').trim();
    const type = String(b.type || '').split(';')[0].trim().toLowerCase();
    if (!AGENTS[agent]) return res.status(400).json({ error: 'agent_inconnu' });
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'email_invalide' });
    if (b.consentement !== true) return res.status(400).json({ error: 'consentement_requis' });
    if (!TYPES[type]) return res.status(400).json({ error: 'format_audio_refuse' });
    let audio;
    try { audio = Buffer.from(String(b.audio || ''), 'base64'); } catch { audio = Buffer.alloc(0); }
    if (audio.length < 2000 || audio.length > MAX_AUDIO) return res.status(400).json({ error: 'duree_invalide' });
    const ip = req.ip || 'inconnu';
    if (limiteAtteinte(ip)) return res.status(429).json({ error: 'trop_de_messages' });
    const dir = dossier();
    await fs.mkdir(dir, { recursive: true, mode: 0o700 });
    if (await purger(dir) >= MAX_FICHIERS) return res.status(503).json({ error: 'boite_pleine' });
    const id = crypto.randomBytes(12).toString('hex');
    const meta = {
      id, agent, agent_nom: AGENTS[agent], email, type, octets: audio.length,
      recu_le: new Date().toISOString(), consentement: true,
      ip_hash: crypto.createHash('sha256').update(ip + (process.env.QS_MESSAGES_TOKEN || 'qs')).digest('hex').slice(0, 16)
    };
    await fs.writeFile(path.join(dir, `${id}.${TYPES[type]}`), audio, { mode: 0o600 });
    await fs.writeFile(path.join(dir, `${id}.json`), JSON.stringify(meta), { mode: 0o600 });
    parIp.get(ip).push(Date.now()); jour.n += 1;
    return res.status(201).json({ ok: true });
  });

  // Relève par le PC de Quantic Sillage (jeton secret QS_MESSAGES_TOKEN, variable d'environnement Hostinger).
  app.get('/api/message-vocal/a-traiter', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!process.env.QS_MESSAGES_TOKEN) return res.status(503).json({ error: 'releve_non_configuree' });
    if (!autorise(req)) return res.status(401).json({ error: 'non_autorise' });
    const dir = dossier(); await purger(dir);
    let noms = [];
    try { noms = (await fs.readdir(dir)).filter(n => n.endsWith('.json')); } catch { /* vide */ }
    const messages = [];
    for (const n of noms) {
      try { messages.push(JSON.parse(await fs.readFile(path.join(dir, n), 'utf8'))); } catch { /* ignore */ }
    }
    return res.json({ messages });
  });

  app.get('/api/message-vocal/:id/audio', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!autorise(req) || !ID_RE.test(req.params.id)) return res.status(401).json({ error: 'non_autorise' });
    try {
      const meta = JSON.parse(await fs.readFile(path.join(dossier(), `${req.params.id}.json`), 'utf8'));
      res.type(meta.type);
      return res.send(await fs.readFile(path.join(dossier(), `${req.params.id}.${TYPES[meta.type]}`)));
    } catch { return res.status(404).json({ error: 'introuvable' }); }
  });

  app.delete('/api/message-vocal/:id', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!autorise(req) || !ID_RE.test(req.params.id)) return res.status(401).json({ error: 'non_autorise' });
    const dir = dossier();
    for (const ext of ['json', ...new Set(Object.values(TYPES))]) {
      try { await fs.unlink(path.join(dir, `${req.params.id}.${ext}`)); } catch { /* absent */ }
    }
    return res.json({ ok: true });
  });
}
