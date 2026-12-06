// Test §54 — runtime della Console Superadmin (DOM + Firestore simulati)
// Verifica che ogni sezione, pannello e handler di scrittura funzioni senza
// dipendere dal browser reale (nessuna rete, nessun Firebase live).
import { readFileSync } from 'node:fs';

const registry = {};
function mkEl(id) {
  const el = {
    id, innerHTML: '', textContent: '', value: '', checked: false, style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    appendChild(c) { return c; }, removeChild() {}, insertBefore(c) { return c; },
    addEventListener() {}, remove() {}, scrollIntoView() {}, click() {},
    querySelector() { return null; }, querySelectorAll() { return []; },
    getAttribute() { return ''; }, setAttribute() {}, options: [], selectedIndex: 0
  };
  registry[id] = el;
  return el;
}
global.document = {
  body: { appendChild() {}, removeChild() {} },
  documentElement: { classList: { add() {}, remove() {} } },
  head: { appendChild() {} },
  getElementById(id) { return registry[id] || null; },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement(t) { return mkEl('tmp-' + t + '-' + Math.random()); }
};
global.window = global;
try { Object.defineProperty(global, 'navigator', { value: { vibrate() {} }, configurable: true }); } catch (e) {}
global.URL = { createObjectURL: () => 'blob:x', revokeObjectURL() {} };
global.Blob = class { constructor() {} };
global.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
global.sessionStorage = { getItem: () => null, setItem() {} };

mkEl('sa-nav'); mkEl('sa-content'); mkEl('subpag-superadmin');
global.ctEsc = (v) => String(v == null ? '' : v);
global.toast = () => {};
global.haptic = () => {};
global.ctConfirm = () => Promise.resolve(true);

const users = [
  { __id: 'u1', uid: 'u1', email: 'a@carabinieri.it', nome: 'Mario', cognome: 'Rossi',
    grado: 'Maresciallo', reparto: 'stazione_cc_cogoleto', ruolo: 'comandante', stato: 'approved',
    registratoIl: '2026-01-02T10:00:00Z', licenzePool: [{ anno: 2026, giorni: 20 }],
    permessiStudioMonte: { 2026: 150 }, fcmToken: 'tok123',
    straordinari: [{ id: 's1', data: '2026-02-01', ore: 2, min: 30, note: 'servizio' },
                   { id: 'c1', kind: 'chiusura', mese: '2026-02', minRecupero: 60, minPagate: 0 },
                   { id: 'p1', kind: 'consumo', permessoOrario: true, min: 30, data: '2026-02-10' }] },
  { __id: 'u2', uid: 'u2', email: 'b@carabinieri.it', nome: 'Luigi', cognome: 'Bianchi',
    reparto: 'stazione_cc_cogoleto', ruolo: 'addetto', stato: 'pending', registratoIl: '2026-02-02T10:00:00Z' },
  { __id: 'u3', uid: 'u3', email: 'c@carabinieri.it', nome: 'Anna', cognome: 'Verdi',
    reparto: 'stazione_cc_orfana', ruolo: 'addetto', stato: 'pending', registratoIl: '2026-03-02T10:00:00Z' }
];
const reparti = [{ __id: 'stazione_cc_cogoleto', nome: 'Stazione CC Cogoleto', createdBy: 'u1' }];
const turni = [
  { __id: 't1', id: 1, pid: 'u1', pnome: 'Mario Rossi', data: '2026-02-01', tipo: 'mattina',
    codice: 'M', orario: '06:00-14:00', lavorativo: true, consorziataCaserma: 'X' },
  { __id: 't2', id: 2, pid: 'u1', pnome: 'Mario Rossi', data: '2026-02-08', tipo: 'cm',
    codice: 'CM', orario: '07:00-13:00', lavorativo: true, consorziataCaserma: 'Cogoleto', consorziataCollega: 'Bruno' }
];
const bacheca = [{ __id: 'b1', titolo: 'Avviso', testo: 'Testo avviso', urgente: true }];
const richieste = [{ __id: 'r1', richiedenteUid: 'u1', versoUid: 'u2', stato: 'attesa_comando', creatoIl: '2026-02-03' }];
const todo = [{ __id: 'td1', tit: 'Fare X', data: '2026-02-04' }];
const agenda = [{ __id: 'ag1', tit: 'Evento Y', data: '2026-02-05' }];
const pushDocs = [
  { __id: 'p1', uid: 'u1', title: 'Ciao', scheduleAt: '2099-01-01T00:00:00Z' },
  { __id: 'p2', uid: 'u2', title: 'Errore', errore: 'boom' }
];
const logDocs = [{ __id: 'l1', ts: '2026-02-01T10:00:00Z', azione: 'Test', dettaglio: 'ok' }];

function snapOf(list) {
  return { forEach(cb) { list.forEach((o) => cb({ id: o.__id, data: () => Object.assign({}, o) })); } };
}
window._fbDb = {};
window._fbDoc = (...a) => ({ path: a.slice(1).join('/') });
window._fbCollection = (...a) => ({ path: a.slice(1).join('/') });
window._fbGetDoc = () => Promise.resolve({ exists: () => false, data: () => ({}) });
window._fbGetDocs = (ref) => {
  const p = ref.path || '';
  if (p === 'utenti') return Promise.resolve(snapOf(users));
  if (p === 'reparti') return Promise.resolve(snapOf(reparti));
  if (p === 'notifiche_push') return Promise.resolve(snapOf(pushDocs));
  if (p === 'log_comando') return Promise.resolve(snapOf(logDocs));
  if (/\/turni$/.test(p)) return Promise.resolve(snapOf(turni));
  if (/\/bacheca$/.test(p)) return Promise.resolve(snapOf(bacheca));
  if (/\/richieste$/.test(p)) return Promise.resolve(snapOf(richieste));
  if (/\/todo_condivisi$/.test(p)) return Promise.resolve(snapOf(todo));
  if (/\/agenda_condivisa$/.test(p)) return Promise.resolve(snapOf(agenda));
  return Promise.resolve(snapOf([]));
};
window._fbSetDoc = () => Promise.resolve();
window._fbDeleteDoc = () => Promise.resolve();

new Function(readFileSync('superadmin.js', 'utf8'))();
const API = window.CTSuperadmin;
if (!API) throw new Error('API CTSuperadmin non creata');

const tick = () => new Promise((r) => setTimeout(r, 30));
const out = () => (document.getElementById('sa-content') || {}).innerHTML || '';
const assertBalanced = (label) => {
  const cur = out();
  const openDiv = (cur.match(/<div\b/g) || []).length;
  const closeDiv = (cur.match(/<\/div>/g) || []).length;
  if (openDiv !== closeDiv) throw new Error('markup sbilanciato (' + label + '): ' + openDiv + '/' + closeDiv);
};

API.open();
await tick();
if (!out().includes('Panoramica')) throw new Error('home vuota');
for (const s of ['users', 'reparti', 'turni', 'push', 'remote', 'diag', 'home']) {
  API.go(s);
  await tick();
  const cur = out();
  if (cur.length < 50) throw new Error('sezione vuota: ' + s);
  const openDiv = (cur.match(/<div\b/g) || []).length;
  const closeDiv = (cur.match(/<\/div>/g) || []).length;
  if (openDiv !== closeDiv) throw new Error('markup sbilanciato in ' + s + ': ' + openDiv + '/' + closeDiv);
}
API.go('users'); API.toggleUser('u1'); await tick();
if (!out().includes('sa-role-u1')) throw new Error('pannello utente mancante');
assertBalanced('pannello utente');
API.toggleInspect('u1'); API.toggleEdit('u1'); await tick();
assertBalanced('utente + ispezione + saldi');
if (!out().includes('sa-f-monte')) throw new Error('editor saldi mancante');
if (!out().includes('Vista JSON')) throw new Error('JSON avanzato mancante');
API.setUQuery('rossi'); await tick();
if (!out().includes('Rossi')) throw new Error('ricerca utenti rotta');
API.setUQuery(''); API.setUFilter('pending'); await tick();
if (!out().includes('Bianchi')) throw new Error('filtro pending rotto');
API.setUFilter('all');
API.go('reparti'); API.selRep('stazione_cc_cogoleto'); await tick();
if (!out().includes('Bacheca Comando')) throw new Error('bacheca mancante');
assertBalanced('pannello reparto');
API.toggleRepForm(); await tick();
if (!out().includes('sa-rep-tipo')) throw new Error('form reparto mancante');
API.toggleRepForm();
API.go('turni'); await tick();
API.toggleTForm(); await tick();
if (!out().includes('sa-t-tipo')) throw new Error('form turno mancante');
API.editTurno('t1'); await tick();
if (!out().includes('Modifica turno')) throw new Error('edit turno rotto');
API.annullaTurno();
API.go('push'); API.setPushDest('rep'); await tick();
API.setPushDest('user'); await tick();
API.setPushFilter('queue'); await tick();
API.setPushFilter('error'); await tick();
API.setPushFilter('all');
API.go('diag'); await tick();
if (!out().includes('Ripara')) throw new Error('diagnostica senza orfani');
if (!out().includes('Audit log')) throw new Error('audit log mancante');
console.log('Test Console Superadmin (runtime §54): OK');

/* ── FASE 2 · handler di scrittura ─────────────────────────────────── */
const writes = [];
const deletes = [];
window._fbSetDoc = (ref, data, opts) => {
  writes.push({ path: ref.path, data: JSON.parse(JSON.stringify(data)), merge: !!(opts && opts.merge) });
  return Promise.resolve();
};
window._fbDeleteDoc = (ref) => { deletes.push(ref.path); return Promise.resolve(); };

function input(id, v, extra) {
  const el = mkEl(id);
  el.value = v == null ? '' : String(v);
  if (extra) Object.assign(el, extra);
  return el;
}
input('sa-f-monte', 25); input('sa-f-ref', '2026-01-01');
input('sa-s-ore', 120);
input('sa-st-data', '2026-03-01'); input('sa-st-ore', 1); input('sa-st-min', 30); input('sa-st-note', 'probe');
input('sa-p-data', '2026-03-02'); input('sa-p-ore', 1); input('sa-p-min', 15); input('sa-p-note', 'perm');
input('sa-role-u1', 'vice');
input('sa-rep-u2', 'stazione_cc_nuovo');
input('sa-rep-tipo', 'Stazione'); input('sa-rep-spec', 'CC'); input('sa-rep-sede', 'Nuovo');
input('sa-rep-nome', 'Stazione CC Nuovo'); input('sa-rep-nome2', 'Rinominato');
input('sa-bk-tit', 'Titolo probe'); input('sa-bk-txt', 'Testo probe'); input('sa-bk-urg', '', { checked: true });
input('sa-td-tit', 'Todo probe'); input('sa-ag-tit', 'Agenda probe');
input('sa-t-pers', 'u1', {
  options: [{ getAttribute: (k) => ({ 'data-uid': 'u1', 'data-nome': 'Rossi Mario' }[k] || '') }],
  selectedIndex: 0
});
input('sa-t-data', '2026-04-10'); input('sa-t-tipo', 'CP'); input('sa-t-in', '13:00'); input('sa-t-out', '19:00');
input('sa-t-cod', ''); input('sa-t-cas', 'Caserma X'); input('sa-t-col', 'Bianchi'); input('sa-t-note', 'cons');
input('sa-pu-tit', 'Push probe'); input('sa-pu-txt', 'Testo push'); input('sa-pu-inapp', '', { checked: true });
input('sa-rc-btxt', 'Banner probe'); input('sa-rc-btipo', 'warn'); input('sa-rc-batt', '', { checked: true });
input('sa-rc-mmsg', 'Manutenzione probe'); input('sa-rc-maint', '', { checked: false });

const lastOf = (pred) => [...writes].reverse().find(pred);

API.salvaFerie('u1'); await tick();
let w = lastOf((x) => x.path === 'utenti/u1');
if (!w || !w.merge) throw new Error('salvaFerie: path/merge errati');
const pool = w.data.licenzePool || [];
if (!pool.some((e) => Number(e.anno) === 2026 && Number(e.giorni) === 25)) throw new Error('salvaFerie: pool errato');

API.salvaStudio('u1'); await tick();
w = lastOf((x) => x.path === 'utenti/u1');
if (!w || Number((w.data.permessiStudioMonte || {})['2026']) !== 120) throw new Error('salvaStudio errato');

API.addStraordinario('u1'); await tick();
w = lastOf((x) => x.path === 'utenti/u1');
if (!w || (w.data.straordinari || []).length !== 4) throw new Error('addStraordinario errato');

API.addPermesso('u1'); await tick();
w = lastOf((x) => x.path === 'utenti/u1');
const lastVoce = (w.data.straordinari || []).slice(-1)[0];
if (!lastVoce || lastVoce.kind !== 'consumo' || lastVoce.min !== 75) throw new Error('addPermesso errato');

API.delVoce('u1', 's1'); await tick();
w = lastOf((x) => x.path === 'utenti/u1');
if ((w.data.straordinari || []).length !== 4) throw new Error('delVoce errato');

API.setStato('u1', 'sospeso'); await tick();
if (!writes.some((x) => x.path === 'utenti/u1' && x.data.stato === 'sospeso')) throw new Error('setStato errato');
API.applyRuolo('u1'); await tick();
if (!writes.some((x) => x.data.ruolo === 'vice')) throw new Error('applyRuolo errato');
API.applyReparto('u2'); await tick();
if (!writes.some((x) => x.path === 'reparti/stazione_cc_nuovo/utenti/u2')) throw new Error('applyReparto errato');
API.approvaTutti(); await tick();
if (!writes.some((x) => x.data.stato === 'approved')) throw new Error('approvaTutti errato');

API.go('reparti'); await tick();
API.creaReparto(); await tick();
if (!writes.some((x) => x.path === 'reparti/stazione_cc_nuovo' && x.data.createdBy))
  throw new Error('creaReparto errato');
API.selRep('stazione_cc_cogoleto'); await tick();
API.rinominaReparto('stazione_cc_cogoleto'); await tick();
if (!writes.some((x) => x.path === 'reparti/stazione_cc_cogoleto' && x.data.nome === 'Rinominato'))
  throw new Error('rinomina errata');
API.membroStato('stazione_cc_cogoleto', 'u2', 'approved'); await tick();
API.salvaAvviso('stazione_cc_cogoleto'); await tick();
if (!writes.some((x) => /bacheca\/avv_/.test(x.path))) throw new Error('salvaAvviso errato');
API.richiestaStato('stazione_cc_cogoleto', 'r1', 'approvata'); await tick();
if (!writes.some((x) => x.path === 'reparti/stazione_cc_cogoleto/richieste/r1'))
  throw new Error('richiestaStato errata');
API.addCondiviso('stazione_cc_cogoleto', 'todo_condivisi'); await tick();
if (!writes.some((x) => /todo_condivisi\//.test(x.path))) throw new Error('addCondiviso errato');

API.go('turni'); await tick();
API.salvaTurno(); await tick();
if (!writes.some((x) => /\/turni\//.test(x.path) && x.data.codice === 'CP'
  && x.data.consorziataCaserma === 'Caserma X')) throw new Error('salvaTurno errato');
API.eliminaTurno('t2'); await tick();
if (!deletes.some((x) => x === 'reparti/stazione_cc_cogoleto/turni/t2'))
  throw new Error('eliminaTurno errato');

API.go('push'); await tick();
API.inviaPush(); await tick();
if (!writes.some((x) => /^notifiche_push\//.test(x.path) && x.data.title === 'Push probe'))
  throw new Error('inviaPush errato');
API.broadcastTest(); await tick();
API.riaccodaPush('p2'); await tick();
API.eliminaPush('p2'); await tick();
if (!deletes.includes('notifiche_push/p2')) throw new Error('eliminaPush errato');

API.go('remote'); await tick();
API.salvaBanner(); await tick();
if (!writes.some((x) => x.path === 'config/app' && x.data.bannerAttivo === true))
  throw new Error('salvaBanner errato');
API.salvaManutenzione(); await tick();
if (!writes.some((x) => x.path === 'config/app' && x.data.manutenzione === false))
  throw new Error('salvaManutenzione errata');
API.forzaRicarica(); await tick();
if (!writes.some((x) => x.path === 'config/app' && x.data.forceReloadTs))
  throw new Error('forzaRicarica errata');

API.go('diag'); await tick();
API.riparaOrfano('u3'); await tick();
if (!writes.some((x) => x.path === 'reparti/stazione_cc_orfana' && x.data.createdBy === 'u3'))
  throw new Error('riparaOrfano errato');
API.puliziaTurniVecchi(); await tick();
API.puliziaPushVecchie(); await tick();
API.aggiornaLog(); await tick();
API.exportUtentiCsv(); API.exportSensibiliCsv(); API.backupJson(); await tick();
console.log('Test handler di scrittura Console (§54): OK — ' + writes.length + ' write, ' + deletes.length + ' delete');
