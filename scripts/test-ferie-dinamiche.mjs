// Test §48 — conteggio ferie/licenze dinamico (godute / programmate / libere)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync('app.js', 'utf8');

function extractFn(name) {
  const m = new RegExp('(?:^|\\n)function ' + name + '\\s*\\(').exec(src);
  assert.ok(m, 'funzione non trovata: ' + name);
  let d = 0;
  for (let j = src.indexOf('{', m.index); j < src.length; j++) {
    if (src[j] === '{') d++;
    else if (src[j] === '}') { d--; if (d === 0) return src.slice(m.index, j + 1); }
  }
  throw new Error('graffe non bilanciate: ' + name);
}

function makeRun(state) {
  const ctx = {};
  vm.createContext(ctx);
  ctx._ST = state;
  vm.runInContext(`
    var _ST = this._ST;
    var localStorage = {
      _d: {},
      getItem: function(k){ return Object.prototype.hasOwnProperty.call(this._d,k) ? this._d[k] : null; },
      setItem: function(k,v){ this._d[k] = String(v); },
      removeItem: function(k){ delete this._d[k]; }
    };
    function _oggi(){ return _ST.today; }
    function lsG(k, d){
      if (k === 'ct_t') return JSON.parse(JSON.stringify(_ST.turns || []));
      if (k === 'ct_me') return _ST.me || null;
      if (k === 'ct_p') return _ST.persone || [];
      return d;
    }
    function lsS(k, v){ if (k === 'ct_t') _ST.turns = v; }
    function _nfNormDataISO(s){
      s = String(s == null ? '' : s).trim();
      var m = s.match(/^(\\d{2})\\/(\\d{2})\\/(\\d{4})$/);
      if (m) return m[3] + '-' + m[2] + '-' + m[1];
      return s;
    }
    function _isMioTurnoStrict(t, me){
      if (!t) return false;
      var pid = me && me.id != null ? String(me.id) : '1';
      var uid = me && me.uid ? String(me.uid) : 'U1';
      return String(t.pid) === pid || String(t.uid || '') === uid || String(t.ownerUid || '') === uid;
    }
    function toast(){}
    function getFeriePool(pid){
      var p = (_ST.pools || {})[String(pid)] || [];
      return JSON.parse(JSON.stringify(p));
    }
    function saveFeriePool(pid, pool, touchRef){
      var today = _oggi();
      _ST.pools = _ST.pools || {};
      // stesso contratto del reale: completa/conserva refDate
      _ST.pools[String(pid)] = pool.map(function(x){
        var c = { anno: x.anno, giorni: x.giorni };
        c.refDate = (x.refDate && !touchRef) ? x.refDate : today;
        return c;
      });
    }
    function renderFeriePool(){}
    function _syncFerieFirebase(){}
    function caricaPoolLicenzeMe(){}
  `, ctx);
  for (const f of ['_isRecuperoOreTurno', '_isFerieLicenzaTurno', '_ferieTurniInfo', '_ferieRefDate',
                   'getFerieSummary', '_consumaLicenzaTurno', '_ferieRebaseV1']) {
    vm.runInContext('var ' + f + ' = ' + extractFn(f) + ';', ctx);
  }
  return ctx;
}

const me = { id: 1, uid: 'U1', nome: 'Emanuele', cognome: 'Di Leo' };


// ── 1) riconoscimento turno ferie/licenza ────────────────────────────────
{
  const ctx = makeRun({ today: '2026-11-28', turns: [], pools: {}, me });
  const f = ctx._isFerieLicenzaTurno;
  assert.equal(f({ tipo: 'ferie' }), true, 'tipo ferie');
  assert.equal(f({ codice: 'F' }), true, 'sigla F');
  assert.equal(f({ codice: ' l ', tipo: 'altro' }), true, 'sigla L minuscola');
  assert.equal(f({ codice: 'RECUPERO ORE', tipo: 'licenza' }), false, 'recupero ore escluso');
  assert.equal(f({ tipo: 'ferie', recuperoOre: true }), false, 'flag recuperoOre escluso');
  assert.equal(f({ codice: 'M' }), false, 'turno di servizio');
  assert.equal(f(null), false, 'null');
}

// ── 2) ESEMPIO DI SPEC: 22 gg oggi + 9 gg futuri → 22 / 9 / 13 ───────────
{
  const future = [];
  for (let d = 1; d <= 9; d++) {
    future.push({ id: 100 + d, pid: 1, uid: 'U1', data: '2026-12-' + String(d).padStart(2, '0'), codice: 'F' });
  }
  const past = [{ id: 90, pid: 1, uid: 'U1', data: '2026-11-10', tipo: 'ferie', codice: 'F' }]; // PRIMA del refDate
  const pools = { '1': [{ anno: 2026, giorni: 22, refDate: '2026-11-28' }] };
  const ctx = makeRun({ today: '2026-11-28', turns: past.concat(future), pools, me });

  let s = ctx.getFerieSummary(1);
  assert.equal(s.monteBase, 22, 'monte base 22');
  assert.equal(s.goduteDopoRef, 0, 'nessun giorno goduto dopo il refDate');
  assert.equal(s.programmate, 9, '9 giorni programmati');
  assert.equal(s.residueAttuali, 22, 'residui ad oggi = 22');
  assert.equal(s.libereReali, 13, 'liberi = 22 - 9 = 13');

  // il primo giorno programmato passa → si scala da solo
  ctx._ST.today = '2026-12-01';
  s = ctx.getFerieSummary(1);
  assert.equal(s.goduteDopoRef, 1, '1 giorno goduto dopo il refDate');
  assert.equal(s.programmate, 8, 'restano 8 programmati');
  assert.equal(s.residueAttuali, 21, 'residui scesi a 21');
  assert.equal(s.libereReali, 13, 'i giorni liberi restano 13');
}

// ── 3) i turni PRIMA del refDate non azzerano il saldo ───────────────────
{
  const turns = [
    { id: 1, pid: 1, uid: 'U1', data: '2025-08-10', tipo: 'ferie', codice: 'F' },
    { id: 2, pid: 1, uid: 'U1', data: '2026-01-05', tipo: 'ferie', codice: 'F' },
    { id: 3, pid: 1, uid: 'U1', data: '2026-11-20', tipo: 'ferie', codice: 'F' }
  ];
  const ctx = makeRun({ today: '2026-11-28', turns, pools: { '1': [{ anno: 2026, giorni: 22, refDate: '2026-11-28' }] }, me });
  const s = ctx.getFerieSummary(1);
  assert.equal(s.residueAttuali, 22, 'storico ignorato: restano 22');
  assert.equal(s.programmate, 0, 'nessun programmato');
  assert.equal(s.libereReali, 22, 'liberi 22');
}

// ── 4) pool senza refDate → default oggi (saldo mai azzerato) ────────────
{
  const turns = [{ id: 5, pid: 1, uid: 'U1', data: '2026-03-01', tipo: 'ferie', codice: 'F' }];
  const ctx = makeRun({ today: '2026-11-28', turns, pools: { '1': [{ anno: 2026, giorni: 20 }] }, me });
  const s = ctx.getFerieSummary(1);
  assert.equal(s.refDate, '2026-11-28', 'refDate di default = oggi');
  assert.equal(s.residueAttuali, 20, 'saldo intatto');
}

// ── 5) nessuno scalo distruttivo del pool ────────────────────────────────
{
  const ctx = makeRun({ today: '2026-11-28', turns: [], pools: { '1': [{ anno: 2026, giorni: 2, refDate: '2026-11-28' }] }, me });
  const t = { id: 10, pid: 1, uid: 'U1', data: '2026-12-10', tipo: 'ferie', codice: 'F' };
  assert.equal(ctx._consumaLicenzaTurno(t), true, 'giorno disponibile');
  assert.equal(ctx._ST.pools['1'][0].giorni, 2, 'pool NON decrementato');
  assert.equal(t.licenzaAnnoConsumata, undefined, 'nessuna annotazione sul turno');
}

// ── 6) blocco quando i giorni liberi sono finiti ─────────────────────────
{
  const turns = [
    { id: 20, pid: 1, uid: 'U1', data: '2026-12-11', tipo: 'ferie', codice: 'F' },
    { id: 21, pid: 1, uid: 'U1', data: '2026-12-12', tipo: 'ferie', codice: 'F' }
  ];
  const ctx = makeRun({ today: '2026-11-28', turns, pools: { '1': [{ anno: 2026, giorni: 2, refDate: '2026-11-28' }] }, me });
  const nuovo = { id: 22, pid: 1, uid: 'U1', data: '2026-12-13', tipo: 'ferie', codice: 'F' };
  assert.equal(ctx.getFerieSummary(1).libereReali, 0, 'nessun giorno libero');
  assert.equal(ctx._consumaLicenzaTurno(nuovo), false, 'inserimento bloccato');
}

// ── 7) ri-base una-tantum (pool storico) + refDate ───────────────────────
{
  const turns = [
    { id: 30, pid: 1, uid: 'U1', data: '2026-11-05', tipo: 'ferie', codice: 'F', licenzaAnnoConsumata: 2026 },
    { id: 31, pid: 1, uid: 'U1', data: '2026-12-20', tipo: 'ferie', codice: 'F', licenzaAnnoConsumata: 2026 }
  ];
  const ctx = makeRun({ today: '2026-11-28', turns, pools: { '1': [{ anno: 2026, giorni: 28 }] }, me });
  assert.equal(ctx._ferieRebaseV1(), 1, 'un pid ri-basato');
  assert.equal(ctx._ST.pools['1'][0].giorni, 30, 'monte riportato a 30');
  assert.equal(ctx._ST.pools['1'][0].refDate, '2026-11-28', 'refDate salvata con il pool');
  const s = ctx.getFerieSummary(1);
  assert.equal(s.residueAttuali, 30, 'storico pre-refDate ignorato');
  assert.equal(s.programmate, 1, 'un giorno programmato (20/12)');
  assert.equal(s.libereReali, 29, 'liberi 29');
  assert.equal(ctx._ferieRebaseV1(), 0, 'idempotente (flag salvato)');
}

console.log('Test ferie/licenze dinamiche (§48/§49): OK');
