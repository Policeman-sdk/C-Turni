// Verifica unitaria della lettura anticipo notifiche (_nfAnticipoMin) — §47
// Estrae la funzione reale da app.js e la esegue con stub di localStorage/lsG.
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

function makeRun(preValue, meObj) {
  const ctx = {};
  vm.createContext(ctx);
  ctx._PRE = preValue;
  ctx._ME = meObj || null;
  vm.runInContext(`
    var localStorage = {
      getItem: function(k){ return (k === 'ct_notif_pre' && _PRE !== null) ? String(_PRE) : null; }
    };
    function lsG(k, d){
      if (k === 'ct_notif_pre') return _PRE;
      if (k === 'ct_me') return _ME;
      return d;
    }
  `, ctx);
  vm.runInContext('var _nfAnticipoMin = ' + extractFn('_nfAnticipoMin') + ';', ctx);
  return ctx._nfAnticipoMin;
}

// 1) valore utente 6 ore → 360 (nessun 120 hardcoded)
assert.equal(makeRun(360, { notif_pre: 60 })(), 360, 'deve rispettare 360 minuti');

// 2) valore assente → fallback sul profilo (12h)
assert.equal(makeRun(undefined, { notif_pre: 720 })(), 720, 'fallback profilo 720');

// 3) nessuna preferenza → default 60 (mai 120)
assert.equal(makeRun(undefined, null)(), 60, 'default 60');

// 4) valore corrotto/negativo → default 60
assert.equal(makeRun('abc', null)(), 60, 'corrotto → 60');
assert.equal(makeRun(-5, null)(), 60, 'negativo → 60');

// 5) tetto massimo 48h
assert.equal(makeRun(99999, null)(), 2880, 'clamp 2880');

// 6) 0 = pre-turno disattivato (restituisce 0, i chiamanti escono)
assert.equal(makeRun(0, null)(), 0, '0 rispettato');

// 7) nessun 120 hardcoded nel percorso notifiche
const hard = /(?!ct_notif_pre)[^\n]*notif[^\n]*\b120\b/.test(src) || /preMin\s*=\s*120/.test(src);
assert.equal(hard, false, 'nessun 120 hardcoded nell’anticipo notifiche');

console.log('Test anticipo notifiche (§47): OK');
