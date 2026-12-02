// Test §49 — conteggio ore straordinario e salvadanaio (funzioni reali)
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

const state = {
  straord: [
    { id: 'a', data: '2026-11-05', ore: 1, min: 30, tipo: 'ordinario', note: 'servizio' },
    { id: 'b', data: '2026-11-28', ore: 0, min: 45, tipo: 'festivo', note: '' },
    { id: 'c', data: '03/11/2026', ore: 0, min: 30, tipo: 'ordinario', note: 'legacy' },  // DD/MM/YYYY
    { id: 'k', kind: 'chiusura', mese: '2026-10', minPagate: 0, minRecupero: 120, minLavorate: 120 },
    { id: 'p', kind: 'consumo', min: 60, mese: '2026-11', data: '2026-11-10', permessoOrario: true }
  ]
};

const ctx = {};
vm.createContext(ctx);
ctx._ST = state;
vm.runInContext(`
  var _ST = this._ST;
  var localStorage = { getItem: function(){ return null; }, setItem: function(){}, removeItem: function(){} };
  function lsG(k, d){ return (k === 'ct_straord') ? JSON.parse(JSON.stringify(_ST.straord)) : d; }
  function lsS(){}
  function _oggi(){ return '2026-11-28'; }
  function _salvMeseCorrente(){ return '2026-11'; }
  function oreGiornoLicenza(){ return 6; }
  function _nfNormDataISO(s){
    s = String(s == null ? '' : s).trim();
    var m = s.match(/^(\\d{2})\\/(\\d{2})\\/(\\d{4})$/);
    if (m) return m[3] + '-' + m[2] + '-' + m[1];
    return s;
  }
  function _straordSyncFirebase(){}
`, ctx);
for (const f of ['_salvVociLavoro', '_salvChiusure', '_salvConsumi', '_salvCalcola', '_minLabel']) {
  vm.runInContext('var ' + f + ' = ' + extractFn(f) + ';', ctx);
}

// 1 · le voci legacy (DD/MM/YYYY) vengono normalizzate e contate
const voci = ctx._salvVociLavoro(state.straord);
assert.equal(voci.length, 3, 'tre voci di lavoro (chiusura e consumo esclusi)');
assert.ok(voci.some(v => v.data === '2026-11-03'), 'data legacy normalizzata in ISO');

// 2 · calcolo del mese corrente: 1h30 + 0h45 + 0h30 = 165 minuti
const s = ctx._salvCalcola(state.straord, '2026-11');
assert.equal(s.corrente.minLavorate, 165, 'minuti lavorati del mese corrente');
assert.equal(ctx._minLabel(s.corrente.minLavorate), '2h 45m', 'formattazione ore');

// 3 · salvadanaio: 120 recuperati − 60 consumati = 60 disponibili
assert.equal(s.minRecuperoTot, 120, 'ore a recupero dai mesi chiusi');
assert.equal(s.minConsumati, 60, 'ore consumate (permesso orario)');
assert.equal(s.minSaldoNetto, 60, 'saldo netto');
assert.equal(s.minDisponibili, 60, 'disponibili');
assert.equal(s.minDeficit, 0, 'nessuno scoperto');
assert.equal(s.minPagateTot, 0, 'niente a pagamento');

// 4 · i permessi orari NON entrano nelle ore lavorate
assert.equal(voci.some(v => v.permessoOrario), false, 'permesso orario non è lavoro');

console.log('Test straordinari/salvadanaio (§49): OK');
