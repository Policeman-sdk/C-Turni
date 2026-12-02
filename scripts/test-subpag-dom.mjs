// Test §50 — struttura DOM delle schermate dedicate (senza browser)
// Verifica: ID univoci, sotto-pagine .pag FUORI da #pag-imp, contenuti visibili,
// vecchio menu rimosso.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync('index.html', 'utf8');
const lines = html.split(/\r?\n/);

function countId(id) {
  const re = new RegExp('id="' + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"', 'g');
  return (html.match(re) || []).length;
}
function lineOfIndex(idx) { return html.slice(0, idx).split('\n').length; }
/** fine (indice carattere) del blocco <div id="..."> con conteggio annidamenti */
function blockEnd(startIdx, withStart) {
  const slice = html.slice(startIdx);
  let d = 0, started = false;
  const re = /<div\b|<\/div>/g;
  let m;
  while ((m = re.exec(slice))) {
    if (m[0] === '</div>') d--; else d++;
    if (!started && d > 0) started = true;
    if (started && d === 0) return startIdx + m.index + m[0].length;
  }
  return -1;
}

// 1) ID univoci delle sezioni sensibili
for (const id of ['salv-disponibili', 'salv-hd-tot', 'salv-mese-corrente', 'salv-mesi-passati',
                  'salv-pagati', 'straord-detail', 'ferie-pool-list', 'ferie-summary',
                  'studio-rimanenti', 'studio-dettaglio', 'studio-progress',
                  'rep-tab-straord', 'sec-ferie', 'subpag-straord', 'subpag-ferie']) {
  assert.equal(countId(id), 1, 'id duplicato o mancante: ' + id);
}

// 2) le due schermate sono .pag e stanno FUORI da #pag-imp
const impIdx = html.indexOf('id="pag-imp"');
assert.ok(impIdx > 0, '#pag-imp presente');
const impEnd = blockEnd(impIdx, true);
const stIdx = html.indexOf('id="subpag-straord"');
const feIdx = html.indexOf('id="subpag-ferie"');
assert.ok(stIdx > impEnd, '#subpag-straord deve stare fuori da #pag-imp');
assert.ok(feIdx > impEnd, '#subpag-ferie deve stare fuori da #pag-imp');
assert.ok(/<div id="subpag-straord" class="pag">/.test(html), '#subpag-straord è .pag');
assert.ok(/<div id="subpag-ferie" class="pag">/.test(html), '#subpag-ferie è .pag');

// 3) il contenuto reale è visibile dentro le schermate
assert.ok(/<div id="rep-tab-straord" style="display:block">/.test(html),
  'il pannello straordinari deve essere visibile');
assert.ok(/<div id="sec-ferie" class="imp-sub open">/.test(html),
  'la sezione ferie deve avere la classe open (altrimenti è nascosta)');
const stBodyIdx = html.indexOf('id="subpag-straord-body"');
const feBodyIdx = html.indexOf('id="subpag-ferie-body"');
assert.ok(stBodyIdx < html.indexOf('id="rep-tab-straord"'), 'pannello straord dentro il body della schermata');
assert.ok(feBodyIdx < html.indexOf('id="sec-ferie"'), 'sezione ferie dentro il body della schermata');

// 4) vecchio menu rimosso: nessun toggle sulla vecchia sezione ferie
assert.equal(/toggleImpSec\('sec-ferie'/.test(html), false, 'vecchio toggle ferie ancora presente');
assert.equal(countId('arr-ferie'), 0, 'vecchia riga Ferie & Licenze ancora presente');

// 5) il tasto indietro richiama il router
assert.ok(/onclick="chiudiSubpagImp\(\)"/.test(html), 'tasto ‹ Impostazioni presente');

console.log('Test struttura schermate dedicate (§50): OK');
