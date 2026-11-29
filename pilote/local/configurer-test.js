/* Configure l'envoi réel de test : demande l'adresse du seul destinataire et la clé API Resend (saisie MASQUÉE),
   puis les écrit dans local/.env.local (ignoré par git). La clé n'est jamais affichée ni envoyée ailleurs que chez Resend. */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const file = process.env.ENV_FILE || path.join(path.dirname(fileURLToPath(import.meta.url)), '.env.local');
const tty = process.stdin.isTTY;
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: false });
const lines = [];
let waiting = null;
rl.on('line', (l) => { if (waiting) { const w = waiting; waiting = null; w(l); } else lines.push(l); });
const nextLine = () => new Promise((res) => (lines.length ? res(lines.shift()) : (waiting = res)));

async function ask(q) { process.stdout.write(q); return (await nextLine()).trim(); }

/** Saisie masquée (étoiles). Hors terminal (tests, redirection) : lecture simple d'une ligne. */
async function askSecret(q) {
  process.stdout.write(q);
  if (!tty) return (await nextLine()).trim();
  rl.close();
  return new Promise((resolve) => {
    let buf = '';
    process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8');
    const done = () => { process.stdin.setRawMode(false); process.stdin.pause(); process.stdin.off('data', on); process.stdout.write('\n'); resolve(buf.trim()); };
    const on = (chunk) => {
      for (const c of chunk.replace(/\x1b\[[0-9;?]*[~A-Za-z]/g, '')) {
        if (c === '\r' || c === '\n') return done();
        if (c === '\x03') { process.stdout.write('\nAnnulé.\n'); process.exit(1); }
        if (c === '\x7f' || c === '\b') { if (buf) { buf = buf.slice(0, -1); process.stdout.write('\b \b'); } }
        else if (c >= ' ') { buf += c; process.stdout.write('*'); }
      }
    };
    process.stdin.on('data', on);
  });
}

console.log('\nConfiguration de l’envoi réel de TEST (données fictives uniquement).');
console.log('Le destinataire doit être l’adresse e-mail de votre compte Resend (règle de l’adresse d’expédition de test).\n');
const to = await ask('Votre adresse Gmail (seul destinataire) : ');
if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) { console.error('Adresse invalide. Rien n’a été écrit.'); process.exit(1); }
const key = await askSecret('Clé API Resend (collez-la, rien ne s’affiche lisiblement) : ');
if (!/^re_[A-Za-z0-9_]+$/.test(key)) { console.error('Cette valeur ne ressemble pas à une clé Resend (elle commence par « re_ »). Rien n’a été écrit.'); process.exit(1); }

fs.writeFileSync(file, `MODE_ENVOI=resend\nDESTINATAIRE_TEST=${to}\nRESEND_API_KEY=${key}\n`, { mode: 0o600 });
console.log(`\nEnregistré dans ${file}`);
console.log('Ce fichier est exclu de git. Ne le partagez pas et ne le collez nulle part.');
console.log('Prochaine étape :  npm run envoi-test   puis   npm start\n');
process.exit(0);
