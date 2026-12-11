// Vitrine en direct du QG Quantic Sillage (11/12/2026).
// Le PC de Quantic Sillage POUSSE un état public minimal (jeton QS_MESSAGES_TOKEN) ; le site le rediffuse.
// Aucun texte libre n'est accepté : uniquement des identifiants d'agents connus, des statuts et des compteurs.
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const AGENTS = ['directeur', 'eclaireur', 'securite', 'juriste', 'financements', 'developpeur',
  'testeur', 'devops', 'communication', 'support', 'commercial'];
const PRESENCES = ['action', 'present', 'veille', 'absent'];
const CONTRATS = ['tache', 'livrable', 'rapport_test', 'rejet'];
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

let etat = null;

function fichier() {
  return path.join(process.env.QS_MESSAGES_DIR || path.join(os.homedir(), 'qs_messages_vocaux'), 'vitrine.json');
}

function autorise(req) {
  const attendu = process.env.QS_MESSAGES_TOKEN || '';
  const recu = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (attendu.length < 32 || recu.length !== attendu.length) return false;
  return crypto.timingSafeEqual(Buffer.from(recu), Buffer.from(attendu));
}

const entier = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : 0);

// Liste blanche stricte : tout champ inconnu est ignoré.
export function nettoyer(b) {
  if (!b || typeof b !== 'object') return null;
  const agents = {};
  for (const a of Array.isArray(b.agents) ? b.agents.slice(0, 20) : []) {
    if (a && AGENTS.includes(a.id) && PRESENCES.includes(a.presence)) {
      agents[a.id] = { presence: a.presence, livrables_jour: entier(a.livrables_jour, 999) };
    }
  }
  const echanges = [];
  for (const e of Array.isArray(b.echanges) ? b.echanges.slice(-40) : []) {
    if (e && AGENTS.includes(e.de) && AGENTS.includes(e.vers) && CONTRATS.includes(e.contrat) && HHMM_RE.test(e.hhmm)) {
      echanges.push({ de: e.de, vers: e.vers, contrat: e.contrat, hhmm: e.hhmm, valide: e.valide === true });
    }
  }
  return {
    agents,
    echanges,
    bureau_ouvert: b.bureau_ouvert === true,
    valides_jour: entier(b.valides_jour, 9999),
    valides_total: entier(b.valides_total, 999999),
    recu: Date.now(),
  };
}

export function installVitrineLive(app) {
  fs.readFile(fichier(), 'utf8').then(t => { etat = JSON.parse(t); }).catch(() => {});

  app.post('/api/vitrine', express.json({ limit: '16kb' }), async (req, res) => {
    if (!process.env.QS_MESSAGES_TOKEN) return res.status(503).json({ error: 'non_configure' });
    if (!autorise(req)) return res.status(401).json({ error: 'non_autorise' });
    const propre = nettoyer(req.body);
    if (!propre) return res.status(400).json({ error: 'invalide' });
    etat = propre;
    try {
      await fs.mkdir(path.dirname(fichier()), { recursive: true });
      await fs.writeFile(fichier(), JSON.stringify(etat));
    } catch { /* la copie en mémoire suffit */ }
    res.json({ ok: true });
  });

  app.get('/api/vitrine', (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!etat) return res.json({ disponible: false });
    res.json({ disponible: true, age_s: Math.round((Date.now() - etat.recu) / 1000), ...etat });
  });
}
