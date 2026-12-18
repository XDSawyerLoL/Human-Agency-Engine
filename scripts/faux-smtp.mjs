// Faux serveur de mail pour les essais : garde les messages en mémoire, n'envoie rien à personne.
import net from 'node:net';

export function fauxSmtp(port = 0) {
  const recus = [], etat = { refuser: false };
  const serveur = net.createServer(s => {
    let tampon = '', donnees = null, env = { a: [] };
    const dire = l => s.write(`${l}\r\n`);
    s.on('error', () => {});
    dire('220 essai');
    s.on('data', d => {
      tampon += d.toString('utf8');
      for (let i; (i = tampon.indexOf('\r\n')) >= 0;) {
        const l = tampon.slice(0, i); tampon = tampon.slice(i + 2);
        if (donnees !== null) {
          if (l === '.') { recus.push({ ...env, brut: donnees }); donnees = null; env = { a: [] }; dire('250 recu'); } else donnees += `${l.replace(/^\.\./, '.')}\n`;
        } else if (/^EHLO/i.test(l)) { dire('250-essai'); dire('250-8BITMIME'); dire('250 AUTH PLAIN LOGIN'); }
        else if (/^AUTH/i.test(l)) dire('235 ok');
        else if (/^MAIL/i.test(l)) dire(etat.refuser ? '451 panne' : '250 ok');
        else if (/^RCPT TO:<(.+)>/i.test(l)) { env.a.push(l.match(/<(.+)>/)[1]); dire('250 ok'); }
        else if (/^DATA/i.test(l)) { donnees = ''; dire('354 go'); }
        else if (/^QUIT/i.test(l)) { dire('221 bye'); s.end(); }
        else dire('250 ok');
      }
    });
  });
  return new Promise(f => serveur.listen(port, '127.0.0.1', () => f({ port: serveur.address().port, recus, etat, fermer: () => serveur.close() })));
}

// Texte lisible d'un message (quoted-printable ou base64).
export function texteMail(brut) {
  const i = brut.indexOf('\n\n'), tete = brut.slice(0, i), corps = brut.slice(i + 2);
  if (/transfer-encoding: base64/i.test(tete)) return Buffer.from(corps, 'base64').toString('utf8');
  if (!/transfer-encoding: quoted-printable/i.test(tete)) return corps;
  return Buffer.from(corps.replace(/=\n/g, '').replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))), 'latin1').toString('utf8');
}
