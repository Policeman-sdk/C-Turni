// Test §54 — telecomando globale del blocco app.js (gate UID, banner,
// manutenzione, forceReload con guardia anti-loop). DOM/localStorage simulati.
import { readFileSync } from 'node:fs';

const src = readFileSync('app.js', 'utf8');
const a = src.indexOf("var CT_SUPERADMIN_UID = '37YG");
const END = 'window.apriSubpagSuperadmin  = _subpagSuperadminMostra;';
const b = src.indexOf(END);
if (a < 0 || b < 0) throw new Error('blocco §54 non trovato in app.js');
const block = src.slice(a, b + END.length);

const kids = {};
function makeEl(id) {
  const el = {
    id, tag: 'div', className: '', textContent: '', innerHTML: '', style: {},
    children: [], parentNode: null,
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); } },
    appendChild(c) { c.parentNode = el; el.children.push(c); kids[c.id] = c; return c; },
    insertBefore(c) { c.parentNode = el; el.children.unshift(c); kids[c.id] = c; return c; },
    removeChild(c) { el.children = el.children.filter((x) => x !== c); delete kids[c.id]; c.parentNode = null; return c; },
    remove() { if (el.parentNode) el.parentNode.removeChild(el); },
    addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    scrollIntoView() {}
  };
  kids[id] = el;
  return el;
}
makeEl('pag-imp'); makeEl('pag-dash'); makeEl('subpag-superadmin');
global.document = {
  body: makeEl('body'),
  head: makeEl('head'),
  documentElement: { classList: { add() {}, remove() {} } },
  getElementById: (id) => kids[id] || null,
  createElement: (t) => { const e = makeEl('tmp-' + t + '-' + Math.random()); e.tag = t; return e; },
  querySelector: () => null
};
const store = {};
const sstore = {};
global.window = global;
global.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; }
};
global.sessionStorage = {
  getItem: (k) => (k in sstore ? sstore[k] : null),
  setItem: (k, v) => { sstore[k] = String(v); }
};
try { Object.defineProperty(global, 'navigator', { value: { vibrate() {} }, configurable: true }); } catch (e) {}
global.toast = () => {};
global.ctEsc = (v) => String(v == null ? '' : v)
  .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
global.lsG = (k, d) => (k in store ? JSON.parse(store[k]) : d);
global._subpagMostra = () => { global._shownSub = true; };
let reloads = 0;
global.location = { reload() { reloads++; } };

const factory = new Function(block + '\nreturn { _saIsSuperAdmin, _saBoot, _saRemoteConfig, ' +
  '_saInjectSettingsRow, apriConsoleSuperadmin, CT_SUPERADMIN_UID };');
const M = factory();

// ── 1. Gate UID ─────────────────────────────────────────────────────
store.ct_session = JSON.stringify({ userId: 'altro-uid' });
if (M._saIsSuperAdmin()) throw new Error('gate: uid non autorizzato accettato');
store.ct_session = JSON.stringify({ userId: '37YGzwsnLMRbsNEhi5sgzVP5Ixx1' });
if (!M._saIsSuperAdmin()) throw new Error('gate: uid autorizzato rifiutato');
window._fbAuth = { currentUser: { uid: 'altro-uid' } };
if (M._saIsSuperAdmin()) throw new Error('gate: Firebase currentUser ignorato');
window._fbAuth = { currentUser: { uid: '37YGzwsnLMRbsNEhi5sgzVP5Ixx1' } };

// ── 2. Riga Impostazioni: solo per il Superadmin ────────────────────
window._fbAuth = { currentUser: { uid: 'altro-uid' } };
M._saInjectSettingsRow();
if (kids['sa-imp-row']) throw new Error('riga iniettata per un utente normale');
window._fbAuth = { currentUser: { uid: '37YGzwsnLMRbsNEhi5sgzVP5Ixx1' } };
M._saInjectSettingsRow();
if (!kids['sa-imp-row']) throw new Error('riga non iniettata per il Superadmin');
if (!kids['sa-imp-row'].innerHTML.includes('Controllo globale Firebase'))
  throw new Error('sottotitolo riga errato');
if (!kids['pag-imp'].children.some((c) => c.id === 'sa-imp-row')) throw new Error('riga non in #pag-imp');

// ── 3. Telecomando: banner + manutenzione + forceReload ─────────────
const cfg = {
  bannerAttivo: true, bannerTesto: '<b>Avviso</b>', bannerTipo: 'danger',
  manutenzione: true, manutenzioneMsg: 'Manutenzione <script>x</script>',
  forceReloadTs: 1700000000000
};
window._fbGetDoc = () => Promise.resolve({ exists: () => true, data: () => Object.assign({}, cfg) });
window._fbDb = {};
window._fbDoc = (...a) => ({ path: a.slice(1).join('/') });

window._fbAuth = { currentUser: { uid: 'altro-uid' } };
M._saBoot();
await new Promise((r) => setTimeout(r, 40));
const bnn = kids['sa-global-banner'];
if (!bnn) throw new Error('banner non creato');
if (!bnn.innerHTML.includes('&lt;b&gt;Avviso&lt;/b&gt;')) throw new Error('banner non sanitizzato');
if (bnn.className !== 'sa-banner sa-banner-danger') throw new Error('classe banner errata: ' + bnn.className);
const mt = kids['sa-maint-overlay'];
if (!mt) throw new Error('overlay manutenzione non creato');
if (mt.innerHTML.includes('<script>')) throw new Error('manutenzione non sanitizzata');
if (!mt.innerHTML.includes('Manutenzione in corso')) throw new Error('titolo manutenzione mancante');
if (store['ct_last_force_reload'] !== '1700000000000') throw new Error('forceReloadTs non salvato');
await new Promise((r) => setTimeout(r, 600));
if (reloads !== 1) throw new Error('reload non eseguito una sola volta (' + reloads + ')');

// secondo giro: nessun nuovo reload (timestamp già visto)
M._saBoot();
await new Promise((r) => setTimeout(r, 600));
if (reloads !== 1) throw new Error('reload duplicato: ' + reloads);

// ── 4. Superadmin: nessun overlay manutenzione, nessun reload ───────
window._fbAuth = { currentUser: { uid: '37YGzwsnLMRbsNEhi5sgzVP5Ixx1' } };
store.ct_last_force_reload = '0';
M._saBoot();
await new Promise((r) => setTimeout(r, 600));
if (kids['sa-maint-overlay']) throw new Error('manutenzione mostrata al Superadmin');
if (reloads !== 1) throw new Error('Superadmin ricaricato: ' + reloads);

// ── 5. Banner spento: rimozione pulita ──────────────────────────────
cfg.bannerAttivo = false;
M._saBoot();
await new Promise((r) => setTimeout(r, 40));
if (kids['sa-global-banner']) throw new Error('banner non rimosso quando spento');

console.log('Test telecomando globale app.js (§54): OK — gate UID, riga fantasma, banner, manutenzione, forceReload');
