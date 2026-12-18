// Contrôle du parcours d'achat de la Masterclass (information, case, rétractation).
// Avant une mise en ligne : node scripts/test-masterclass-retractation.mjs --mise-en-ligne
// (échoue tant qu'une mention [À COMPLÉTER] reste dans les pages).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dateJour, lireVendeur, videosEnLigne } from '../src/masterclass_mails.js';

const lire = p => fs.readFileSync(`public/masterclass/${p}`, 'utf8');
const page = lire('index.html');
const achat = lire('achat.js');
const retractation = lire('retractation/index.html');
const merci = lire('merci-ff0b20aabac0ab31aeb6a4fd/index.html');

assert.ok(!page.includes('buy.stripe.com'), 'aucun lien direct vers Stripe : l\'information doit être vue avant');
assert.match(page, /data-modules="(a-venir|en-ligne)"/);
const cases = page.match(/<input[^>]*type="checkbox"[^>]*>/g) || [];
assert.equal(cases.length, 1, 'une seule case, séparée');
assert.ok(!/\bchecked\b/.test(cases[0]), 'la case ne doit jamais être pré-cochée');
assert.match(page, /je reconnais que je perdrai ainsi mon droit de rétractation/);
assert.match(page, /14 jours/);
assert.match(achat, /enLigne && !coche\.checked/);
assert.ok(!/@|email|nom/.test(achat.match(/const reference[\s\S]*?\};/)[0]), 'pas de donnée personnelle dans la référence Stripe');
for (const p of [page, merci]) assert.match(p, /href="\/masterclass\/retractation\/#renoncer"[^>]*>Renoncer au contrat ici</);
assert.match(retractation, /<h2>Renoncer au contrat ici<\/h2>/);
assert.match(retractation, />Confirmer la rétractation</);

// La fonction en ligne envoie au site, avec un secours par mail annoncé clairement.
const script = lire('retractation/retractation.js');
assert.match(script, /fetch\('\/api\/masterclass\/retractation'/);
assert.match(script, /mailto:Helene\.V@quanticsillage\.com/);
assert.match(fs.readFileSync('public/confidentialite/index.html', 'utf8'), /id="masterclass"[\s\S]*5 ans/);

assert.equal(videosEnLigne(), /<div id="mc-achat"[^>]*data-modules="en-ligne"/.test(page), 'les mails lisent le vrai réglage de la page');
if (page.includes('id="mc-achat" class="mc-achat" data-modules="a-venir"')) assert.equal(videosEnLigne(), false);

// Les mails et les pages doivent dire la même chose sur le vendeur et la date des vidéos.
const { v: vendeur, manque } = lireVendeur();
if (vendeur.date_videos) assert.match(vendeur.date_videos, /^20\d\d-\d\d-\d\d$/);
const attendus = { ...vendeur, date_videos: vendeur.date_videos && dateJour(vendeur.date_videos) };
for (const [cle, val] of Object.entries(attendus)) if (val) assert.ok((cle === 'date_videos' ? page : retractation).includes(val), `src/masterclass_vendeur.json (${cle}) ne correspond pas à la page`);

const restes = [['index', page], ['retractation', retractation], ['merci', merci]]
  .flatMap(([nom, t]) => (t.match(/\[À COMPLÉTER[^\]]*\]/g) || []).map(m => `${nom} : ${m}`))
  .concat(manque.map(m => `src/masterclass_vendeur.json : ${m}`));
if (process.argv.includes('--mise-en-ligne') && restes.length) {
  console.error('PAS PRÊT pour la mise en ligne, il reste :\n - ' + restes.join('\n - '));
  process.exit(1);
}
console.log(`Masterclass, rétractation : OK (${restes.length} mention(s) à compléter avant mise en ligne).`);
