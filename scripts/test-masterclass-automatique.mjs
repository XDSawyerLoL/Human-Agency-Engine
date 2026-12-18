// Essai complet, sans réseau : rétractation en ligne, paiement Stripe simulé et signé, mails, pannes, relève par le PC.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fauxSmtp, texteMail } from './faux-smtp.mjs';
import { finRemboursement, finRetractation } from '../src/masterclass_mails.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'masterclass-'));
const smtp = await fauxSmtp();
const JETON = 'j'.repeat(40), CLE = 'whsec_essai';
const vendeur = path.join(tmp, 'vendeur.json'), page = path.join(tmp, 'page.html');
const complet = { date_videos: '2027-01-31', statut_siren: 'ESSAI 000', adresse: '1 rue de l\'Essai', telephone: '0000', mediateur: 'Médiateur Essai' };
fs.writeFileSync(vendeur, JSON.stringify({ ...complet, adresse: null }));
fs.writeFileSync(page, '<!-- data-modules="en-ligne" --><div id="mc-achat" data-modules="a-venir">');
Object.assign(process.env, {
  QS_MASTERCLASS_DIR: path.join(tmp, 'd'), QS_MASTERCLASS_VENDEUR: vendeur, QS_MASTERCLASS_PAGE: page, QS_MESSAGES_TOKEN: JETON,
  QS_STRIPE_WEBHOOK_SECRET: CLE, QS_MAIL_HOST: '127.0.0.1', QS_MAIL_PORT: String(smtp.port), QS_MAIL_USER: 'boite@exemple.test', QS_MAIL_PASS: 'essai'
});
const { installMasterclassContrats } = await import('../src/masterclass_contrats.js');
const app = express(); installMasterclassContrats(app); app.use(express.json());
const srv = await new Promise(f => { const s = app.listen(0, '127.0.0.1', () => f(s)); });
const base = `http://127.0.0.1:${srv.address().port}/api/masterclass`;

const poster = (chemin, corps, entetes = {}) => fetch(base + chemin, { method: 'POST', headers: { 'Content-Type': 'application/json', ...entetes }, body: typeof corps === 'string' ? corps : JSON.stringify(corps) });
const pc = { Authorization: `Bearer ${JETON}` };
const aTraiter = async () => (await (await fetch(`${base}/a-traiter`, { headers: pc })).json()).dossiers;
const attendre = async f => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 50)); } assert.fail('rien reçu'); };
const payer = (obj, { type = 'checkout.session.completed', cle = CLE, t = Math.floor(Date.now() / 1000) } = {}) => {
  const corps = JSON.stringify({ type, created: 1797588000, livemode: true, data: { object: { mode: 'payment', payment_link: 'plink_x', payment_status: 'paid', amount_total: 9900, currency: 'eur', customer_details: { email: 'acheteur@exemple.test', name: 'A' }, ...obj } } });
  const v1 = crypto.createHmac('sha256', cle).update(`${t}.${corps}`).digest('hex');
  return poster('/stripe', corps, { 'Stripe-Signature': `t=${t},v1=${v1}` });
};

// Délais : jours fériés, week-ends, heure de Paris.
const j = d => d.toISOString().slice(0, 10);
assert.equal(j(finRetractation('2026-12-01T10:00:00Z')), '2026-12-15');
assert.equal(j(finRetractation('2026-12-18T10:00:00Z')), '2027-01-04', '1er janvier férié, puis week-end');
assert.equal(j(finRetractation('2027-03-15T10:00:00Z')), '2027-03-30', 'lundi de Pâques 2027');
assert.equal(j(finRetractation('2026-12-01T23:30:00Z')), '2026-12-16', 'déjà le 2 décembre à Paris');
assert.equal(j(finRemboursement('2026-12-18T10:00:00Z')), '2027-01-01');

// 1. Rétractation : enregistrée, accusé envoyé, contenu et heure présents.
const d = { nom: 'Zoé Essai-Test', achat: 'zoe@exemple.test', date: '2026-12-17', accuse: 'zoe@exemple.test' };
let rep = await poster('/retractation', d), r1 = await rep.json();
assert.equal(rep.status, 201); assert.match(r1.declaration, /Zoé Essai-Test/);
await attendre(() => smtp.recus.length === 1);
const accuse = texteMail(smtp.recus[0].brut);
for (const x of [r1.declaration, r1.date_heure, r1.numero]) assert.ok(accuse.includes(x), x);
assert.deepEqual(smtp.recus[0].a, ['zoe@exemple.test', 'boite@exemple.test']);
assert.equal((await (await poster('/retractation', d)).json()).recu_le, r1.recu_le, 'double clic : même déclaration, même heure');

// 2. Refus : lien dans le nom, adresse piégée, date fausse.
for (const x of [{ nom: 'Voir http://mauvais.test' }, { nom: 'A\r\nBcc: x' .replace('\r\n', '\r\n1') }, { accuse: 'a@b.test,c@d.test' }, { accuse: 'a@b.test\r\nBcc: c@d.test' }, { date: '17/12/2026' }, { achat: ['x'] }])
  assert.equal((await poster('/retractation', { ...d, ...x })).status, 400, JSON.stringify(x));

// 3. Paiement : signature fausse, périmée, paiement en attente, autre évènement.
assert.equal((await payer({ id: 'cs_0' }, { cle: 'autre' })).status, 400);
assert.equal((await payer({ id: 'cs_0' }, { t: Math.floor(Date.now() / 1000) - 900 })).status, 400);
assert.equal((await (await payer({ id: 'cs_0', payment_status: 'unpaid' })).json()).enregistre, false);
assert.equal((await (await payer({ id: 'cs_0' }, { type: 'invoice.paid' })).json()).enregistre, false);

// 4. Information du vendeur manquante : commande gardée, aucun mail à trou, puis envoi une fois complété.
const ref = 'retractation-14-jours_v1_2026-12-18T10-00-00Z';
assert.equal((await payer({ id: 'cs_1', payment_intent: 'pi_1', client_reference_id: ref })).status, 200);
let dossier = (await aTraiter()).find(x => x.type === 'commande');
assert.deepEqual(dossier.manque, ['adresse']); assert.equal(dossier.envoi.etat, 'a_envoyer'); assert.equal(smtp.recus.length, 1);
fs.writeFileSync(vendeur, JSON.stringify(complet));
await aTraiter(); await attendre(() => smtp.recus.length === 2);
const conf = texteMail(smtp.recus[1].brut);
for (const x of ['pi_1', '99 €', '31 janvier 2027', 'vous pouvez annuler pendant 14 jours', 'Médiateur Essai', '1 rue de l\'Essai']) assert.ok(conf.includes(x), x);
assert.ok(!/\[|undefined|null/.test(conf)); assert.ok(!conf.includes('5 modules vidéo sont disponibles'));
await payer({ id: 'cs_1', payment_intent: 'pi_1', client_reference_id: ref }); await aTraiter();
assert.equal(smtp.recus.length, 2, 'Stripe envoie deux fois : un seul mail');

// 5. Case cochée : renonciation seulement si les vidéos sont en ligne.
const coche = 'renonciation-cochee_v1_2026-12-18T10-00-00Z';
await payer({ id: 'cs_2', payment_intent: 'pi_2', client_reference_id: coche }); await attendre(() => smtp.recus.length === 3);
assert.match(texteMail(smtp.recus[2].brut), /vous pouvez annuler pendant 14 jours/);
fs.writeFileSync(page, '<div id="mc-achat" class="mc-achat" data-modules="en-ligne">');
await payer({ id: 'cs_3', payment_intent: 'pi_3', client_reference_id: coche }); await attendre(() => smtp.recus.length === 4);
const renonce = texteMail(smtp.recus[3].brut);
assert.match(renonce, /Votre renonciation : le 18 décembre 2026 à 11:00:00/); assert.ok(!renonce.includes('vous pouvez annuler pendant'));
await payer({ id: 'cs_4', payment_intent: 'pi_4' }); await attendre(() => smtp.recus.length === 5); // lien Stripe direct
assert.match(texteMail(smtp.recus[4].brut), /vous pouvez annuler pendant 14 jours/);
await payer({ id: 'cs_5', amount_total: 150000 }); await aTraiter();
assert.equal((await aTraiter()).find(x => x.donnees.session === 'cs_5').envoi.etat, 'a_verifier'); assert.equal(smtp.recus.length, 5);

// 6. Mail du site en panne : le PC prend le relais, une seule fois.
smtp.etat.refuser = true;
const r2 = await (await poster('/retractation', { ...d, accuse: 'autre@exemple.test' })).json();
await attendre(async () => (await aTraiter()).find(x => x.id === r2.numero).envoi.essais === 1);
assert.equal((await poster(`/${r2.numero}/archive`, {}, pc)).status, 409, 'pas d\'archive avant l\'envoi');
const pris = await (await poster(`/${r2.numero}/prendre`, {}, pc)).json();
assert.equal(pris.a, 'autre@exemple.test'); assert.ok(pris.texte.includes(r2.numero));
assert.equal((await poster(`/${r2.numero}/prendre`, {}, pc)).status, 409);
assert.equal((await poster(`/${r2.numero}/resultat`, { ok: true }, pc)).status, 200);
dossier = (await aTraiter()).find(x => x.id === r2.numero);
assert.equal(dossier.envoi.etat, 'envoye'); assert.equal(dossier.envoi.par, 'pc');
smtp.etat.refuser = false;

// 7. Abus : au-delà de 3 accusés par jour vers une adresse, enregistré sans mail ; trop de demandes : refus annoncé.
for (const nom of ['Bb', 'Cc']) await poster('/retractation', { ...d, nom });
const avant = await aTraiter(); await attendre(() => smtp.recus.length === 7);
const r4 = await (await poster('/retractation', { ...d, nom: 'Dd' })).json();
assert.equal((await aTraiter()).find(x => x.id === r4.numero).envoi.etat, 'a_verifier');
let code = 0; for (let i = 0; i < 12 && code !== 429; i++) code = (await poster('/retractation', { ...d, nom: 'Ee' })).status;
assert.equal(code, 429); assert.ok(avant.length);

// 8. Accès du PC : jeton obligatoire. Rien n'est effacé avant la copie ; effacé 30 jours après.
assert.equal((await fetch(`${base}/a-traiter`)).status, 401);
assert.equal((await poster(`/${r1.numero}/archive`, {}, { Authorization: 'Bearer faux' })).status, 401);
const f = path.join(tmp, 'd', `${r1.numero}.json`), vieux = new Date(Date.now() - 31 * 86_400_000).toISOString();
fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f)), recu_le: vieux }));
await aTraiter(); assert.ok(fs.existsSync(f), 'non relevé : gardé');
assert.equal((await poster(`/${r1.numero}/archive`, {}, pc)).status, 200);
await aTraiter(); assert.ok(fs.existsSync(f));
fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f)), archive_le: vieux }));
await aTraiter(); assert.ok(!fs.existsSync(f), 'copié depuis 30 jours : effacé');
assert.ok(!fs.readdirSync(path.join(tmp, 'd')).some(n => /\.(tmp|verrou)$/.test(n)), 'aucun reste');

srv.close(); smtp.fermer(); fs.rmSync(tmp, { recursive: true, force: true });
console.log('Masterclass, mails automatiques : OK.');
process.exit(0);
