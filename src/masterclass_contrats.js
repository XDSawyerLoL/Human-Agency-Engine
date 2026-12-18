// Masterclass à 99 € : rétractations en ligne et confirmations de commande (18/12/2026).
// Règle : on écrit d'abord sur le disque, on répond ensuite, on envoie le mail en dernier. Rien n'est effacé tant que le PC n'a pas pris sa copie.
// Le mail part du site (variables QS_MAIL_USER et QS_MAIL_PASS). Sans elles, ou en cas de panne, le PC l'envoie à sa place.
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { CONTACT, dateHeure, mailDe, texteDeclaration, videosEnLigne } from './masterclass_mails.js';

const MAX_PAR_IP_HEURE = 10;
const MAX_PAR_JOUR = 200;             // au-delà, la page propose l'envoi par mail
const MAX_ACCUSES_PAR_ADRESSE = 3;    // par 24 h : au-delà, enregistré mais traité à la main (évite de harceler un tiers)
const MAX_ESSAIS = 15;
const VERROU_MS = 5 * 60_000;
const CONSERVATION_MS = 30 * 86_400_000; // après la copie par le PC
const ID_RE = /^[a-f0-9]{24}$/;
const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9.-]{1,180}\.[a-z0-9-]{2,24}$/i;
const NOM_RE = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]{0,119}$/u;   // ni lien ni chiffre : ce texte est recopié dans un mail

const dossier = () => process.env.QS_MASTERCLASS_DIR || path.join(os.homedir(), 'qs_masterclass');
const fichier = id => path.join(dossier(), `${id}.json`);
const empreinte = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 24);
const journal = (...m) => console.log('[masterclass]', ...m); // jamais de nom ni d'adresse dans le journal

async function poserSurDisque(cible, contenu, neuf) {
  const tmp = `${cible}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  const f = await fs.open(tmp, 'wx', 0o600);
  try { await f.writeFile(contenu); await f.sync(); } finally { await f.close(); }
  if (!neuf) return fs.rename(tmp, cible);
  try {
    await fs.link(tmp, cible).catch(e => { // échoue (EEXIST) si déjà enregistré ; copie exclusive si l'hébergeur refuse les liens
      if (e.code === 'EEXIST') throw e;
      return fs.copyFile(tmp, cible, fs.constants.COPYFILE_EXCL);
    });
  } finally { await fs.unlink(tmp).catch(() => {}); }
}
const ecrire = r => poserSurDisque(fichier(r.id), JSON.stringify(r, null, 1), false);
const lire = async id => JSON.parse(await fs.readFile(fichier(id), 'utf8'));

// Renvoie { r, neuf }. Un second envoi identique rend le premier enregistrement, avec sa date d'origine.
async function enregistrer(r) {
  await fs.mkdir(dossier(), { recursive: true, mode: 0o700 });
  try { await poserSurDisque(fichier(r.id), JSON.stringify(r, null, 1), true); return { r, neuf: true }; }
  catch (e) { if (e.code === 'EEXIST') return { r: await lire(r.id), neuf: false }; throw e; }
}

async function tous() {
  let noms = [];
  try { noms = await fs.readdir(dossier()); } catch { return []; }
  const liste = [];
  for (const n of noms) {
    if (!/^[a-f0-9]{24}\.json$/.test(n)) continue;
    try { liste.push(await lire(n.slice(0, 24))); } catch { journal('fichier illisible', n); }
  }
  return liste.sort((a, b) => a.recu_le.localeCompare(b.recu_le));
}

// Un seul expéditeur à la fois (plusieurs processus du site, ou le PC).
async function prendre(id) {
  const v = `${fichier(id)}.verrou`;
  try { await (await fs.open(v, 'wx')).close(); return true; } catch (e) { if (e.code !== 'EEXIST') throw e; }
  try {
    if (Date.now() - (await fs.stat(v)).mtimeMs < VERROU_MS) return false;
    await fs.unlink(v); await (await fs.open(v, 'wx')).close(); return true;
  } catch { return false; }
}
const rendre = id => fs.unlink(`${fichier(id)}.verrou`).catch(() => {});

async function noterEnvoi(id, par, erreur) {
  const r = await lire(id);
  r.envoi = erreur
    ? { ...r.envoi, essais: r.envoi.essais + 1, dernier: new Date().toISOString(), erreur: String(erreur).slice(0, 160) }
    : { etat: 'envoye', essais: r.envoi.essais + 1, par, le: new Date().toISOString() };
  if (erreur && r.envoi.essais >= MAX_ESSAIS) Object.assign(r.envoi, { etat: 'a_verifier', motif: 'mail refusé trop de fois' });
  await ecrire(r);
  journal(r.type, id, erreur ? `envoi raté (${par})` : `mail envoyé (${par})`);
}

const expediteur = () => ({ user: process.env.QS_MAIL_USER || '', pass: process.env.QS_MAIL_PASS || '' });
const siteEnvoie = () => Boolean(expediteur().user && expediteur().pass);

function transport() {
  const host = process.env.QS_MAIL_HOST || 'smtp.hostinger.com';
  const port = Number(process.env.QS_MAIL_PORT || 465);
  return nodemailer.createTransport({
    host, port, secure: port === 465, requireTLS: host !== '127.0.0.1', auth: expediteur(),
    connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 30_000,
    disableFileAccess: true, disableUrlAccess: true
  });
}

let enCours = null, encore = false;
function relancer() {
  if (enCours) { encore = true; return enCours; } // un dossier vient d'arriver pendant un passage : on en refait un
  enCours = (async () => {
    do { encore = false; await traiter(); } while (encore);
  })().catch(e => journal('erreur', e.code || e.name)).finally(() => { enCours = null; });
  return enCours;
}

// Envoie tout ce qui attend. Après un échec : nouvel essai 5 minutes plus tard, puis toutes les heures après 6 essais.
async function traiter() {
  for (const { id, archive_le } of await tous()) {
    if (archive_le && Date.now() - Date.parse(archive_le) > CONSERVATION_MS) { await fs.unlink(fichier(id)).catch(() => {}); continue; }
    if (!siteEnvoie() || archive_le || !await prendre(id)) continue;
    try {
      const r = await lire(id); // relu sous verrou
      const attente = r.envoi.essais < 6 ? 4.5 * 60_000 : 3600_000;
      if (r.envoi.etat !== 'a_envoyer' || (r.envoi.dernier && Date.now() - Date.parse(r.envoi.dernier) < attente)) continue;
      const m = mailDe(r);
      if (m.manque) continue; // informations du vendeur manquantes : Valentin est prévenu par le PC
      try {
        const moi = { name: 'Quantic Sillage', address: expediteur().user };
        await transport().sendMail({
          from: moi, to: { name: '', address: r.destinataire }, bcc: moi, replyTo: CONTACT, subject: m.sujet, text: m.texte,
          messageId: `<masterclass-${r.id}@quanticsillage.com>`, headers: { 'Auto-Submitted': 'auto-generated' }
        });
        await noterEnvoi(id, 'site');
      } catch (e) { await noterEnvoi(id, 'site', e.code || e.name || 'erreur'); }
    } finally { await rendre(id); }
  }
}

function autorise(req) {
  const attendu = Buffer.from(process.env.QS_MESSAGES_TOKEN || '');
  const recu = Buffer.from((req.get('authorization') || '').replace(/^Bearer\s+/i, ''));
  return attendu.length >= 32 && recu.length === attendu.length && crypto.timingSafeEqual(recu, attendu);
}

// Signature Stripe : HMAC-SHA256 de « horodatage.corps brut » avec la clé whsec_ du point de réception, 5 minutes de tolérance.
export function signatureValide(corps, entete, cle, maintenant = Date.now()) {
  const paires = String(entete || '').split(',').map(x => x.trim().split('='));
  const t = paires.find(([k]) => k === 't')?.[1];
  if (!cle || !/^\d+$/.test(t || '') || Math.abs(maintenant / 1000 - Number(t)) > 300) return false;
  const attendu = crypto.createHmac('sha256', cle).update(`${t}.`).update(corps).digest();
  return paires.some(([k, v]) => {
    const recu = k === 'v1' && /^[a-f0-9]{64}$/.test(v || '') ? Buffer.from(v, 'hex') : null;
    return recu && crypto.timingSafeEqual(recu, attendu);
  });
}

// Transforme une session Stripe payée en commande. null = ce n'est pas un achat par lien de paiement.
export function commandeDepuisStripe(evt, enLigne) {
  const s = evt.data.object, ref = String(s.client_reference_id || '');
  const choix = /^(retractation-14-jours|renonciation-cochee)_(v\d+)_(\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d)Z$/.exec(ref);
  if (s.mode !== 'payment' || !(choix || s.payment_link)) return null;
  const prixMasterclass = s.amount_total === 9900 && s.currency === 'eur';
  // Dans le doute, l'acheteur garde ses 14 jours : pas de référence, ou case annoncée cochée alors que les vidéos ne sont pas en ligne.
  const renonce = choix?.[1] === 'renonciation-cochee' && enLigne;
  const email = String(s.customer_details?.email || '').trim();
  const motif = !prixMasterclass ? 'montant différent de 99 € : produit à vérifier'
    : !EMAIL_RE.test(email) ? 'adresse mail absente ou illisible' : '';
  const quand = new Date(evt.created * 1000).toISOString();
  return {
    id: empreinte(`stripe:${s.id}`), type: 'commande', recu_le: new Date().toISOString(), destinataire: email,
    donnees: {
      reference: String(s.payment_intent || s.id), session: s.id, essai: evt.livemode !== true, montant: s.amount_total, devise: s.currency,
      nom: String(s.customer_details?.name || '').slice(0, 120), commande_le: quand, reference_client: ref.slice(0, 200),
      choix: renonce ? 'renonciation' : 'retractation-14-jours',
      choix_le: renonce ? `${choix[3]}:${choix[4]}:${choix[5]}Z` : null,
      remarque: !choix ? 'paiement sans passer par la page de vente' : (choix[1] === 'renonciation-cochee' && !enLigne) ? 'case annoncée cochée mais vidéos pas en ligne : 14 jours laissés à l\'acheteur' : ''
    },
    envoi: motif ? { etat: 'a_verifier', essais: 0, motif } : { etat: 'a_envoyer', essais: 0 }
  };
}

const parIp = new Map();
function tropParIp(ip) {
  const t = Date.now(), l = (parIp.get(ip) || []).filter(x => t - x < 3600_000);
  if (parIp.size > 5000) parIp.clear();
  parIp.set(ip, l);
  if (l.length >= MAX_PAR_IP_HEURE) return true;
  l.push(t); return false;
}

export function installMasterclassContrats(app) {
  const base = '/api/masterclass';
  app.use(base, (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

  // Fonction « renoncer au contrat ici » (art. L221-21 et D221-5 du Code de la consommation).
  app.post(`${base}/retractation`, express.json({ limit: '8kb' }), async (req, res) => {
    const b = req.body || {}, champ = n => (typeof b[n] === 'string' ? b[n].normalize('NFC').trim() : '');
    const d = { nom: champ('nom').replace(/\s+/g, ' '), achat: champ('achat'), date: champ('date'), accuse: champ('accuse') };
    if (!NOM_RE.test(d.nom)) return res.status(400).json({ error: 'nom_invalide' });
    if (!EMAIL_RE.test(d.achat) || !EMAIL_RE.test(d.accuse)) return res.status(400).json({ error: 'email_invalide' });
    if (!/^20\d\d-\d\d-\d\d$/.test(d.date) || Number.isNaN(Date.parse(d.date))) return res.status(400).json({ error: 'date_invalide' });
    if (tropParIp(req.ip || '?')) return res.status(429).json({ error: 'trop_de_demandes' });
    try {
      const recu_le = new Date().toISOString(), jour = Date.now() - 86_400_000;
      const recentes = (await tous()).filter(r => r.type === 'retractation' && Date.parse(r.recu_le) > jour);
      const cle = JSON.stringify([d.nom, d.achat, d.date, d.accuse].map(x => x.toLowerCase()));
      const id = empreinte(`retractation:${cle}`);
      if (recentes.length >= MAX_PAR_JOUR && !recentes.some(r => r.id === id)) return res.status(503).json({ error: 'boite_pleine' });
      const memes = recentes.filter(r => r.destinataire.toLowerCase() === d.accuse.toLowerCase()).length;
      const { r } = await enregistrer({
        id, type: 'retractation', recu_le, destinataire: d.accuse, donnees: d,
        envoi: memes >= MAX_ACCUSES_PAR_ADRESSE ? { etat: 'a_verifier', essais: 0, motif: 'trop de demandes pour la même adresse' } : { etat: 'a_envoyer', essais: 0 }
      });
      res.status(201).json({ ok: true, numero: r.id, recu_le: r.recu_le, date_heure: dateHeure(r.recu_le), declaration: texteDeclaration(r.donnees) });
      relancer();
    } catch (e) {
      journal('rétractation non enregistrée', e.code || e.name);
      res.status(500).json({ error: 'non_enregistree' });
    }
  });

  // Paiements Stripe. On ne répond 200 qu'une fois la commande écrite : sinon Stripe recommence pendant 3 jours.
  app.post(`${base}/stripe`, express.raw({ type: () => true, limit: '512kb' }), async (req, res) => {
    const cle = process.env.QS_STRIPE_WEBHOOK_SECRET || '';
    if (!cle) return res.status(503).json({ error: 'non_configure' });
    if (!Buffer.isBuffer(req.body) || !signatureValide(req.body, req.get('stripe-signature'), cle)) return res.status(400).json({ error: 'signature_refusee' });
    try {
      const evt = JSON.parse(req.body.toString('utf8'));
      const paye = evt.type === 'checkout.session.async_payment_succeeded'
        || (evt.type === 'checkout.session.completed' && evt.data?.object?.payment_status !== 'unpaid');
      const c = paye ? commandeDepuisStripe(evt, videosEnLigne()) : null;
      if (c) await enregistrer(c);
      res.json({ ok: true, enregistre: Boolean(c) });
      if (c) relancer();
    } catch (e) {
      journal('paiement non enregistré', e.code || e.name);
      res.status(500).json({ error: 'non_enregistre' });
    }
  });

  // Relève par le PC (même jeton que les messages vocaux).
  const pc = (req, res, next) => (!autorise(req) || (req.params.id && !ID_RE.test(req.params.id)) ? res.status(401).json({ error: 'non_autorise' }) : next());
  const sur = f => async (req, res) => {
    try { await f(req, res); } catch (e) { res.status(e.code === 'ENOENT' ? 404 : 500).json({ error: e.code === 'ENOENT' ? 'introuvable' : 'erreur' }); }
  };

  app.get(`${base}/a-traiter`, pc, sur(async (_req, res) => {
    await Promise.race([relancer(), new Promise(f => setTimeout(f, 20_000).unref())]);
    const dossiers = (await tous()).filter(r => !r.archive_le).map(r => ({ ...r, manque: mailDe(r).manque || [] }));
    res.json({ service: 'masterclass', site_envoie: siteEnvoie(), paiements: Boolean(process.env.QS_STRIPE_WEBHOOK_SECRET), dossiers });
  }));

  app.post(`${base}/:id/prendre`, pc, sur(async (req, res) => {
    const { id } = req.params;
    if (!await prendre(id)) return res.status(409).json({ error: 'deja_pris' });
    const r = await lire(id).catch(async e => { await rendre(id); throw e; }), m = mailDe(r);
    if (r.envoi.etat !== 'a_envoyer' || m.manque) { await rendre(id); return res.status(409).json({ error: 'rien_a_envoyer' }); }
    return res.json({ a: r.destinataire, reponse_a: CONTACT, sujet: m.sujet, texte: m.texte, message_id: `<masterclass-${id}@quanticsillage.com>` });
  }));

  app.post(`${base}/:id/resultat`, pc, express.json({ limit: '2kb' }), sur(async (req, res) => {
    await noterEnvoi(req.params.id, 'pc', req.body?.ok === true ? null : String(req.body?.erreur || 'erreur'));
    await rendre(req.params.id);
    res.json({ ok: true });
  }));

  // Le PC a sa copie complète, preuve d'envoi comprise : le site pourra effacer la sienne 30 jours plus tard.
  app.post(`${base}/:id/archive`, pc, sur(async (req, res) => {
    const r = await lire(req.params.id);
    if (r.envoi.etat === 'a_envoyer') return res.status(409).json({ error: 'mail_pas_parti' });
    r.archive_le ||= new Date().toISOString();
    await ecrire(r);
    return res.json({ ok: true });
  }));

  setInterval(() => {
    for (const [ip, l] of parIp) if (Date.now() - l.at(-1) > 3600_000 || !l.length) parIp.delete(ip);
    relancer();
  }, 5 * 60_000).unref();
  setTimeout(relancer, 5_000).unref();
}
