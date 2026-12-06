// Test §54 — Console Superadmin esclusiva (UID-locked, lazy, silent release)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const rules = readFileSync('firestore.rules', 'utf8');
const app   = readFileSync('app.js', 'utf8');
const html  = readFileSync('index.html', 'utf8');
const css   = readFileSync('style.css', 'utf8');
const sa    = readFileSync('superadmin.js', 'utf8');
const sw    = readFileSync('firebase-messaging-sw.js', 'utf8');
const UID   = '37YGzwsnLMRbsNEhi5sgzVP5Ixx1';

// ── 1) firestore.rules: Superadmin legato SOLO all'UID ──────────────
assert.ok(
  new RegExp("function isSuperAdmin\\(\\) \\{\\s*return request\\.auth != null && request\\.auth\\.uid == '" + UID + "';").test(rules),
  'isSuperAdmin() non è UID-locked'
);
assert.equal(/ruolo == 'superadmin'/.test(rules), false, "isSuperAdmin dipende ancora dal ruolo");
assert.ok(/match \/utenti\/\{uid\}\/\{sub=\*\*\}[\s\S]{0,80}isSuperAdmin\(\)/.test(rules),
  'manca accesso totale alle sottocollezioni utenti');
assert.ok(/match \/reparti\/\{rep\}\/\{sub=\*\*\}[\s\S]{0,80}isSuperAdmin\(\)/.test(rules),
  'manca accesso totale alle sottocollezioni reparti');
assert.ok(/match \/config\/\{id\}[\s\S]{0,140}allow read: if signedIn\(\);[\s\S]{0,80}allow write: if isSuperAdmin\(\);/.test(rules),
  'config globale: read per tutti i client, write solo Superadmin');
assert.ok(/match \/log_comando\/\{id\}[\s\S]{0,90}allow read, write: if isSuperAdmin\(\);/.test(rules),
  'log_comando non riservato al Superadmin');
assert.ok(/notifiche_push\/\{id\}[\s\S]{0,200}allow create: if isSuperAdmin\(\)/.test(rules),
  'create notifiche_push non ammette il Superadmin');
// Anti-escalation: nessun client può scrivere il campo isSuperAdmin
assert.ok(/!\('isSuperAdmin' in request\.resource\.data\)/.test(rules), 'create /utenti può scrivere isSuperAdmin');
assert.ok(/hasAny\(\['isSuperAdmin'\]\)/.test(rules), 'update può modificare isSuperAdmin');
// RBAC storico preservato
for (const fn of ['signedIn', 'isApproved', 'isCommand', 'repartoEsiste', 'repartoNuovoPer', 'repartoSenzaComando']) {
  assert.ok(new RegExp('function ' + fn + '\\(').test(rules), 'helper rimosso: ' + fn);
}
for (const sub of ['utenti', 'turni', 'richieste', 'bacheca', 'todo_condivisi', 'agenda_condivisa']) {
  assert.ok(new RegExp('match /' + sub + '/\\{').test(rules), 'sottocollezione reparto persa: ' + sub);
}

// ── 2) app.js: gate UID, riga fantasma, lazy-load, telecomando ──────
assert.ok(app.includes("var CT_SUPERADMIN_UID = '" + UID + "'"), 'UID Superadmin assente in app.js');
assert.ok(/function _saIsSuperAdmin\(\)/.test(app), 'manca _saIsSuperAdmin()');
assert.ok(/_saLoadModule\(/.test(app) && /superadmin\.js\?v=/.test(app), 'manca il lazy-load di superadmin.js');
assert.ok(/function _saInjectSettingsRow\(\)/.test(app), 'manca l\'iniezione della riga Impostazioni');
assert.ok(/Console Superadmin[\s\S]{0,120}Controllo globale Firebase/.test(app),
  'la riga iniettata non ha titolo/sottotitolo richiesti');
assert.ok(/_saBoot\(\)/.test(app), '_saBoot() non è invocato');
assert.ok(/config', 'app'/.test(app), 'app.js non legge config/app');
assert.ok(/function _saBanner\(/.test(app) && /function _saManutenzione\(/.test(app), 'telecomando incompleto');
assert.ok(/function _saForceReload\(/.test(app) && /ct_last_force_reload/.test(app),
  'forceReload senza guardia anti-loop');
assert.ok(/Manutenzione in corso/.test(app), 'manca la schermata di manutenzione');
assert.ok(/chiudiSubpagImp/.test(html) && /id="subpag-superadmin"/.test(html), 'manca la sotto-pagina');
// Nessuna voce/riga statica in index.html: la riga è iniettata solo a runtime
assert.equal(/sa-imp-row/.test(html), false, 'riga Superadmin statica presente in index.html');
assert.equal(/apriConsoleSuperadmin\(\)/.test(html), false, 'handler Superadmin statico in index.html');

// ── 3) Silent release: versione e changelog NON toccati ─────────────
assert.ok(/var CT_APP_VERSION = '5\.13\.4';/.test(app), 'CT_APP_VERSION modificata (popup novità!)');
assert.ok(/var CT_CHANGELOG = \{[\s\S]{0,160}version: CT_APP_VERSION/.test(app), 'CT_CHANGELOG modificato');
assert.ok(/CACHE_NAME = 'c-turni-v5\.13\.4-sa1'/.test(sw), 'CACHE_NAME senza suffisso -sa1');
assert.ok(/style\.css\?v=5\.13\.4-sa1/.test(html), 'style.css non cache-busted');
assert.ok(/app\.js\?v=5\.13\.4-sa1/.test(html), 'app.js non cache-busted');
assert.ok(/firebase-manager\.js\?v=5\.13\.4-sa1/.test(html), 'firebase-manager.js non cache-busted');

// ── 4) superadmin.js: 7 sezioni, API, nessun import ─────────────────
assert.ok(/window\.CTSuperadmin = \{/.test(sa), 'API CTSuperadmin non esposta');
for (const key of ['Panoramica', 'Utenti', 'Reparti', 'Turni', 'Telecomando', 'Diagnostica']) {
  assert.ok(new RegExp("tit: '" + key + "'").test(sa), 'sezione mancante: ' + key);
}
for (const fn of ['open', 'go', 'refresh', 'inviaPush', 'salvaTurno', 'salvaBanner',
                  'forzaRicarica', 'riparaOrfano', 'backupJson', 'salvaFerie']) {
  assert.ok(new RegExp(fn + ': ' + fn).test(sa), 'handler non esposto: ' + fn);
}
assert.equal(/^\s*import\s/m.test(sa), false, 'superadmin.js deve essere uno script classico');
assert.ok(sa.includes("'" + UID + "'"), 'superadmin.js non è legato all\'UID');

// ── 5) CSS della Console ────────────────────────────────────────────
for (const cls of ['.sa-nav', '.sa-pill', '.sa-group', '.sa-stat', '.sa-row',
                   '.sa-bdg', '.sa-in', '.sa-btn', '.sa-json', '.sa-banner', '.sa-maint']) {
  assert.ok(css.includes(cls), 'stile Console mancante: ' + cls);
}

// ── 6) Sintassi ─────────────────────────────────────────────────────
for (const f of ['app.js', 'superadmin.js', 'firebase-messaging-sw.js']) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  assert.equal(r.status, 0, f + ': ' + r.stderr);
}
console.log('Test Console Superadmin esclusiva (§54): OK');
