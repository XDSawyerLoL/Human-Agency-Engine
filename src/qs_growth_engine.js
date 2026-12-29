// Moteur souverain d'analytics comportemental (RGPD, 0 cookie, 0 IP stockée) & capture de contacts pour quanticsillage.com
// Endpoints publics :
// - POST /api/qs/pulse         : pageview, paliers de scroll (25/50/75/100 %), clics CTA clés
// - POST /api/qs/lead          : inscription email avec consentement RGPD explicite + honeypot anti-spam
// - GET  /api/qs/growth-stats  : statistiques agrégées anonymes (zéro PII) ; liste leads uniquement si x-evidence-admin-key valide
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const ANALYTICS_FILE = path.join(DATA_DIR, 'qs_analytics.json');
const LEADS_FILE = path.join(DATA_DIR, 'qs_leads.jsonl');

const EMAIL_RX = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;
const VALID_INTERESTS = new Set(['quantic_id', 'masterclass', 'installation', 'veille']);
const VALID_EVENTS = new Set(['pageview', 'scroll', 'cta_click', 'lead_submit']);

const rateLimits = new Map();

function checkRateLimit(key, maxPerMin = 40) {
  const now = Date.now();
  const entry = rateLimits.get(key) || { count: 0, resetAt: now + 60_000 };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + 60_000;
  }
  entry.count += 1;
  rateLimits.set(key, entry);
  if (rateLimits.size > 2000) {
    for (const [k, v] of rateLimits) {
      if (now > v.resetAt) rateLimits.delete(k);
    }
  }
  return entry.count <= maxPerMin;
}

function cleanPath(p) {
  const s = String(p || '/').split('?')[0].split('#')[0].trim();
  if (!s.startsWith('/')) return '/';
  return s.replace(/[^a-zA-Z0-9/_-]/g, '').slice(0, 80) || '/';
}

function cleanLabel(s, max = 60) {
  return String(s || '').replace(/[^\p{L}\p{N}\s/_.:-]/gu, '').trim().slice(0, max);
}

function initialAnalytics() {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    totals: { pageviews: 0, ctaClicks: 0, leads: 0 },
    devices: { desktop: 0, mobile: 0 },
    pages: {}, // path -> { views, s25, s50, s75, s100, ctaClicks }
    ctas: {},  // label -> count
    referrers: {}, // host -> count
  };
}

function loadAnalytics() {
  try {
    if (!fs.existsSync(ANALYTICS_FILE)) return initialAnalytics();
    const raw = JSON.parse(fs.readFileSync(ANALYTICS_FILE, 'utf8'));
    return {
      ...initialAnalytics(),
      ...raw,
      totals: { ...initialAnalytics().totals, ...(raw.totals || {}) },
      devices: { ...initialAnalytics().devices, ...(raw.devices || {}) },
      pages: raw.pages && typeof raw.pages === 'object' ? raw.pages : {},
      ctas: raw.ctas && typeof raw.ctas === 'object' ? raw.ctas : {},
      referrers: raw.referrers && typeof raw.referrers === 'object' ? raw.referrers : {},
    };
  } catch {
    return initialAnalytics();
  }
}

function loadLeads() {
  try {
    if (!fs.existsSync(LEADS_FILE)) return [];
    return fs.readFileSync(LEADS_FILE, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((l) => { try { return JSON.parse(l); } catch { return null; } })
      .filter(Boolean);
  } catch {
    return [];
  }
}

export function installQsGrowthEngine(app, { adminKey = '' } = {}) {
  let state = loadAnalytics();
  let dirty = false;

  const flush = () => {
    if (!dirty) return;
    dirty = false;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      state.updatedAt = new Date().toISOString();
      const tmp = `${ANALYTICS_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
      fs.renameSync(tmp, ANALYTICS_FILE);
    } catch (_) {}
  };

  setInterval(flush, 15_000).unref();

  const ensurePage = (p) => {
    if (!state.pages[p]) {
      state.pages[p] = { views: 0, s25: 0, s50: 0, s75: 0, s100: 0, ctaClicks: 0 };
    }
    return state.pages[p];
  };

  // 1. Télémétrie comportementale anonyme (0 cookie, 0 IP enregistrée)
  app.post('/api/qs/pulse', (req, res) => {
    const ipKey = `p:${req.ip || 'anon'}`;
    if (!checkRateLimit(ipKey, 60)) return res.status(429).json({ ok: false });

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const type = String(body.type || '').trim();
    if (!VALID_EVENTS.has(type)) return res.status(400).json({ ok: false, error: 'invalid_event' });

    const pagePath = cleanPath(body.path);
    const pg = ensurePage(pagePath);

    if (type === 'pageview') {
      state.totals.pageviews += 1;
      pg.views += 1;
      const dev = body.device === 'mobile' ? 'mobile' : 'desktop';
      state.devices[dev] = (state.devices[dev] || 0) + 1;
      const refHost = cleanLabel(body.refHost, 60).toLowerCase();
      if (refHost && !refHost.includes('quanticsillage.com')) {
        state.referrers[refHost] = (state.referrers[refHost] || 0) + 1;
      }
    } else if (type === 'scroll') {
      const depth = Number(body.depth);
      if (depth === 25) pg.s25 += 1;
      else if (depth === 50) pg.s50 += 1;
      else if (depth === 75) pg.s75 += 1;
      else if (depth === 100) pg.s100 += 1;
    } else if (type === 'cta_click') {
      state.totals.ctaClicks += 1;
      pg.ctaClicks += 1;
      const cta = cleanLabel(body.cta || pagePath, 60) || 'cta';
      state.ctas[cta] = (state.ctas[cta] || 0) + 1;
    } else if (type === 'lead_submit') {
      state.totals.leads += 1;
    }

    dirty = true;
    return res.status(202).json({ ok: true });
  });

  // 2. Capture email RGPD (consentement explicite + honeypot anti-spam)
  app.post('/api/qs/lead', (req, res) => {
    const ipKey = `l:${req.ip || 'anon'}`;
    if (!checkRateLimit(ipKey, 8)) return res.status(429).json({ ok: false, error: 'Trop de tentatives. Réessayez dans une minute.' });

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    // Honeypot anti-bot : un humain ne remplit jamais le champ caché `website`
    if (String(body.website || '').trim()) {
      return res.json({ ok: true, message: 'Inscription prise en compte.' });
    }

    const email = String(body.email || '').trim().toLowerCase();
    if (!EMAIL_RX.test(email)) {
      return res.status(400).json({ ok: false, error: 'Adresse e-mail invalide.' });
    }
    if (body.consent !== true) {
      return res.status(400).json({ ok: false, error: 'Merci de cocher le consentement RGPD avant de valider.' });
    }

    const interestRaw = String(body.interest || 'quantic_id').trim().toLowerCase();
    const interest = VALID_INTERESTS.has(interestRaw) ? interestRaw : 'quantic_id';
    const pagePath = cleanPath(body.page);

    const existing = loadLeads();
    const already = existing.some((x) => x.email === email && x.interest === interest);
    if (!already) {
      const rec = {
        at: new Date().toISOString(),
        email,
        interest,
        page: pagePath,
        consent: true,
      };
      try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.appendFileSync(LEADS_FILE, `${JSON.stringify(rec)}\n`, 'utf8');
      } catch (_) {}
      state.totals.leads = existing.length + 1;
      dirty = true;
      flush();
    }

    return res.json({
      ok: true,
      already,
      message: already
        ? 'Vous êtes déjà inscrit pour ces informations Quantic Sillage.'
        : 'Inscription confirmée. Vous recevrez nos notes techniques et accès démo (désinscription en un clic).',
    });
  });

  // 3. Tableau de bord agrégé anonyme (et export leads si clé admin fournie)
  app.get('/api/qs/growth-stats', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const byPage = Object.entries(state.pages)
      .map(([p, s]) => ({
        path: p,
        views: s.views,
        scroll50Pct: s.views > 0 ? Math.min(100, Math.round((s.s50 / s.views) * 100)) : 0,
        scroll75Pct: s.views > 0 ? Math.min(100, Math.round((s.s75 / s.views) * 100)) : 0,
        ctaClicks: s.ctaClicks,
        ctrPct: s.views > 0 ? +((s.ctaClicks / s.views) * 100).toFixed(1) : 0,
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 20);

    const topCtas = Object.entries(state.ctas)
      .map(([cta, count]) => ({ cta, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);

    const leads = loadLeads();
    const payload = {
      ok: true,
      sovereign: true,
      cookiesUsed: 0,
      updatedAt: state.updatedAt,
      totals: {
        pageviews: state.totals.pageviews,
        ctaClicks: state.totals.ctaClicks,
        leadsCount: Math.max(state.totals.leads, leads.length),
      },
      devices: state.devices,
      byPage,
      topCtas,
      referrers: state.referrers,
    };

    if (adminKey && req.get('x-evidence-admin-key') === adminKey) {
      payload.leads = leads.slice(-200).reverse();
    }

    return res.json(payload);
  });
}
