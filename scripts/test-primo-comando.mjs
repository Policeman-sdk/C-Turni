// Test §53 — primo utente del reparto (regole + client) e grado in Dashboard
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rules = readFileSync('firestore.rules', 'utf8');
const fm    = readFileSync('firebase-manager.js', 'utf8');
const app   = readFileSync('app.js', 'utf8');
const html  = readFileSync('index.html', 'utf8');
const css   = readFileSync('style.css', 'utf8');

// ── 1) firestore.rules: primo comandante ammesso SOLO su reparto nuovo ──
assert.ok(/function repartoEsiste\(rep\)/.test(rules), 'manca repartoEsiste()');
assert.ok(/function repartoNuovoPer\(rep\)/.test(rules), 'manca repartoNuovoPer()');
assert.ok(/function repartoSenzaComando\(rep\)/.test(rules), 'manca repartoSenzaComando()');

// /utenti create: addetto O primo comandante (con reparto inesistente)
const utentiCreate = rules.slice(rules.indexOf('match /utenti/{uid}'), rules.indexOf('match /notifiche_push'));
assert.ok(/request\.resource\.data\.ruolo == 'comandante'/.test(utentiCreate), 'create /utenti non ammette comandante');
assert.ok(/repartoNuovoPer\(request\.resource\.data\.reparto\)/.test(utentiCreate),
  'il comandante deve essere ammesso solo se il reparto non esiste');

// anti-escalation intatta sull'update
assert.ok(/hasAny\(\['uid','email','reparto'\]\)/.test(utentiCreate), 'guardia update /utenti rimossa');
assert.ok(/repartoSenzaComando\(resource\.data\.reparto\)/.test(utentiCreate), 'manca self-heal in update /utenti');

// /reparti/{reparto} create: solo primo comandante, createdBy = uid
const repBlock = rules.slice(rules.indexOf('match /reparti/{reparto}'), rules.indexOf('match /turni/{id}'));
assert.ok(/allow read: if isSuperAdmin\(\) \|\| signedIn\(\)/.test(repBlock), 'il reparto deve essere leggibile per il check');
assert.ok(/request\.resource\.data\.createdBy == request\.auth\.uid/.test(repBlock), 'create reparto senza createdBy');
assert.ok(/!repartoEsiste\(reparto\)/.test(repBlock), 'create reparto senza controllo di esistenza');
assert.ok(/allow update, delete: if isSuperAdmin\(\)/.test(repBlock), 'update reparto non più riservato al superadmin');

// /reparti/{reparto}/utenti create: addetto O primo comandante creatore
assert.ok(/repartoEsiste\(reparto\) &&[\s\S]{0,120}createdBy == request\.auth\.uid/.test(repBlock),
  'membro comandante ammesso solo al creatore del reparto');

// ── 2) firebase-manager: helper + ordine dei 3 passi ──
for (const fn of ['repartoExists', 'provisionFirstCommander', 'ensureRepartoDoc']) {
  assert.ok(new RegExp(fn + ':\\s*async function').test(fm), 'manca ' + fn);
}
const prov = fm.slice(fm.indexOf('provisionFirstCommander: async function'), fm.indexOf('ensureRepartoDoc: async function'));
const iProfile = prov.indexOf('saveUserProfile(uid, prof, null)');
const iReparto = prov.indexOf("setDoc(doc(db, 'reparti', rep)");
const iMember  = prov.indexOf('saveUserProfile(uid, prof, rep)');
assert.ok(iProfile > 0 && iReparto > iProfile && iMember > iReparto,
  'ordine errato: profilo → reparto → membro (' + iProfile + '/' + iReparto + '/' + iMember + ')');

// ── 3) app.js: rilevamento pioniere + self-heal ──
assert.ok(/repartoExists\(repartoFinale\)/.test(app), 'la registrazione non verifica il reparto');
assert.ok(/ruoloFinale = 'comandante'/.test(app), 'la registrazione non assegna comandante al primo');
assert.ok(/provisionFirstCommander\(fbUid, newProfile, repartoFinale\)/.test(app), 'manca la chiamata di provision');
assert.ok(/repartoFinale = String\(repartoFinale\)\.toLowerCase\(\)\.replace/.test(app), 'reparto non normalizzato');
assert.ok(/function _nfSelfHealPrimoComando\(/.test(app), 'manca il self-heal');
assert.ok(/_nfSelfHealPrimoComando\(\)/.test(app.slice(app.indexOf('function _hideOverlay'))), 'self-heal non invocato al login');

// ── 4) Dashboard: grado accanto all'avatar, reparto pulito ──
const avaWrap = html.slice(html.indexOf('class="hero-ava-wrap"'), html.indexOf('class="dash-greeting-text"'));
assert.ok(/id="hero-grade-badge"/.test(avaWrap), 'il grado non è accanto all\'avatar');
assert.ok(/id="hero-grade-img"/.test(avaWrap), 'manca hero-grade-img accanto all\'avatar');
const repartoPill = html.slice(html.indexOf('id="hero-reparto-pill"'), html.indexOf('id="hero-reparto-pill"') + 160);
assert.ok(/id="hero-reparto-badge"/.test(repartoPill), 'la pillola reparto non contiene il suo span');
assert.equal(/hero-grade-img/.test(repartoPill), false, 'il grado è ancora dentro la pillola reparto');
assert.ok(/#dash-hero-head #hero-grade-img[\s\S]{0,220}height: 30px !important/.test(css), 'CSS grado non ingrandito');
assert.ok(/_getGradeImgSrc\(gradoKey\)/.test(app), '_syncGradoHome non imposta la sorgente');

console.log('Test primo utente reparto + grado Dashboard (§53): OK');
