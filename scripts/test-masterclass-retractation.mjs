// Contrôle du parcours d'achat de la Masterclass (information, case, rétractation).
// Avant une mise en ligne : node scripts/test-masterclass-retractation.mjs --mise-en-ligne
// (échoue tant qu'une mention [À COMPLÉTER] reste dans les pages).
import assert from 'node:assert/strict';
import fs from 'node:fs';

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

const restes = [['index', page], ['retractation', retractation], ['merci', merci]]
  .flatMap(([nom, t]) => (t.match(/\[À COMPLÉTER[^\]]*\]/g) || []).map(m => `${nom} : ${m}`));
if (process.argv.includes('--mise-en-ligne') && restes.length) {
  console.error('PAS PRÊT pour la mise en ligne, il reste :\n - ' + restes.join('\n - '));
  process.exit(1);
}
console.log(`Masterclass, rétractation : OK (${restes.length} mention(s) à compléter avant mise en ligne).`);
