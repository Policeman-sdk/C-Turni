// ══════════════════════════════════════════════════════════════════════
// §41 · VERSIONE APP + CHANGELOG — unico punto da aggiornare a ogni rilascio.
// Deve restare allineato a: `?v=` in index.html e CACHE_NAME nel SW.
// ══════════════════════════════════════════════════════════════════════
var CT_APP_VERSION = '5.17.0';
var CT_CHANGELOG = {
  version: CT_APP_VERSION,
  date: 'Dicembre 2026',
  title: 'Novità in C-Turni',
  items: [
    { icon: '🐛', badge: 'Nuovo', title: 'Segnala bug e consigli',
      desc: 'Da Impostazioni → Info puoi inviare una segnalazione (bug, idea o altro) direttamente allo sviluppatore, con versione app e dispositivo.' },
    { icon: '🎯', badge: 'Nuovo', title: 'Accessori festivi sulla foto profilo',
      desc: 'Durante le feste un tocco di stile sulla tua foto: accessorio emoji spostabile col dito (Impostazioni → Effetti Festivi) e skin stagionali su Carabiniere Runner.' },
    { icon: '🎁', badge: 'Easter Egg', title: 'Sorprese nascoste',
      desc: 'Prova 5 tap rapidi sulla Hero Card nei giorni di festa e 7 tap rapidi sul tuo Grado in Dashboard: effetti e frasi tutte da scoprire.' },
    { icon: '🎭', badge: 'Fix', title: 'Notifiche divertenti istantanee',
      desc: 'Appena attivi le notifiche divertenti la coda viene riscritta subito con lo stile scelto, senza aspettare il prossimo avvio.' }
  ]
};

// ══════════════════════════════════════════════════════════════════════
// §41 · AUTO-UPDATE SILENZIOSO DEL SERVICE WORKER
// Registrazione senza cache HTTP, controllo attivo (boot / focus / 20 min),
// attivazione immediata e reload protetto da guardia anti-loop.
// ══════════════════════════════════════════════════════════════════════
var _nfSWReg = null;
var _nfReloading = false;
var _nfPendingReload = false;
var _nfSWTimer = null;

/* Guardia anti-loop: max 1 reload ogni 10 secondi (timestamp in sessionStorage). */
function _nfSwGuardOk() {
  try {
    var now = Date.now();
    var last = parseInt(sessionStorage.getItem('ct_sw_reloaded_at') || '0', 10);
    if (last && (now - last) < 10000) return false;
    sessionStorage.setItem('ct_sw_reloaded_at', String(now));
    return true;
  } catch (e) { return true; }
}

/* True se c'è un modale di inserimento aperto (evita di perdere dati). */
function _nfModaleAperto() {
  var ids = ['m-turno', 'm-mod-turno', 'm-agenda', 'm-todo', 'm-straord',
             'm-chiusura-straord', 'm-profilo', 'm-import', 'm-bacheca'];
  for (var i = 0; i < ids.length; i++) {
    var el = document.getElementById(ids[i]);
    if (el && el.classList.contains('on')) return true;
  }
  return false;
}

/* Banner discreto "Nuova versione pronta". */
function _nfBannerUpdate() {
  if (document.getElementById('nf-upd-banner')) return;
  var b = document.createElement('div');
  b.id = 'nf-upd-banner';
  b.className = 'nf-upd-banner';
  b.setAttribute('role', 'status');
  b.innerHTML = '<span class="nf-upd-dot" aria-hidden="true"></span>'
    + '<span class="nf-upd-txt">Nuova versione pronta</span>'
    + '<button type="button" class="nf-upd-btn" onclick="_nfForzaReload()">Aggiorna ora</button>';
  document.body.appendChild(b);
}

function _nfRimuoviBannerUpdate() {
  var b = document.getElementById('nf-upd-banner');
  if (b && b.parentNode) b.parentNode.removeChild(b);
}

/* Reload con guardia: 1) modale aperto → banner; 2) max 1 reload / 10 s. */
function _nfForzaReload() {
  if (_nfReloading) return;
  if (_nfModaleAperto()) { _nfPendingReload = true; _nfBannerUpdate(); return; }
  if (!_nfSwGuardOk()) { return; }
  _nfReloading = true;
  try { if (typeof toast === 'function') toast('Aggiornamento completato…', 'ok'); } catch (e) {}
  setTimeout(function () { window.location.reload(); }, 450);
}
function _nfPostSkip(reg) {
  try {
    if (reg && reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
  } catch (e) {}
}

function _nfSWAttach(reg) {
  if (!reg) return;
  _nfSWReg = reg;
  if (reg.waiting) _nfPostSkip(reg);
  try {
    reg.addEventListener('updatefound', function () {
      var nw = reg.installing;
      if (!nw) return;
      nw.addEventListener('statechange', function () {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) _nfPostSkip(reg);
      });
    });
  } catch (e) {}
}

/* Controllo attivo: `update()` bypassa la cache HTTP (updateViaCache: 'none'). */
function _nfSWCheck(silent) {
  try {
    if (!_nfSWReg) return;
    var p = _nfSWReg.update();
    if (p && p.then) {
      p.then(function () {
        if (_nfSWReg && _nfSWReg.waiting) _nfPostSkip(_nfSWReg);
        if (!silent) {
          try { if (typeof toast === 'function') toast('Sei all\'ultima versione disponibile', 'ok'); } catch (e) {}
        }
      }).catch(function () {
        if (!silent) {
          try { if (typeof toast === 'function') toast('Controllo aggiornamenti non riuscito (offline?)', 'err'); } catch (e) {}
        }
      });
    }
  } catch (e) {}
}

/* Link "Controlla aggiornamenti" in Impostazioni. */
function _nfControllaAggiornamenti() {
  var sub = document.getElementById('imp-agg-sub');
  if (sub) sub.textContent = 'Controllo in corso…';
  try { if (navigator.vibrate) navigator.vibrate(10); } catch (e) {}
  try { if (typeof toast === 'function') toast('Controllo aggiornamenti avviato…', 'ok'); } catch (e) {}
  _nfSWCheck(false);
  setTimeout(function () {
    var s2 = document.getElementById('imp-agg-sub');
    if (s2 && /Controllo in corso/.test(s2.textContent)) s2.textContent = 'Verifica e scarica l\'ultima versione';
  }, 5000);
}

if ('serviceWorker' in navigator) {
  var _swBase = new URL('./', location.href);
  navigator.serviceWorker.register(new URL('firebase-messaging-sw.js', _swBase).href,
    { scope: _swBase.pathname, updateViaCache: 'none' })
    .then(function (reg) {
      console.log('SW FCM registrato:', reg.scope);
      _nfSWAttach(reg);
      _nfSWCheck(true);                       // controllo all'avvio
      clearInterval(_nfSWTimer);
      _nfSWTimer = setInterval(function () { _nfSWCheck(true); }, 20 * 60 * 1000); // ogni 20 min
    })
    .catch(function (e) { console.warn('SW err:', e); });

  // Ritorno in primo piano → controllo aggiornamenti
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') {
      _nfSWCheck(true);
      if (_nfPendingReload && !_nfModaleAperto()) _nfForzaReload();
    }
  });

  // Nuovo SW al comando → reload pulito (protezione dati + anti-loop)
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    _nfRimuoviBannerUpdate();
    _nfForzaReload();
  });
}

// Sorveglianza: se un reload era rimandato per un modale, si procede alla chiusura.
document.addEventListener('click', function () {
  if (!_nfPendingReload) return;
  setTimeout(function () {
    if (_nfPendingReload && !_nfModaleAperto()) _nfForzaReload();
  }, 700);
}, true);










(function(){try{var fs=JSON.parse(localStorage.getItem("ct_font"));if(fs){var _fm={12:"sm",14:"md",16:"lg",18:"xl",20:"xxl"};var _fz={12:0.85,14:1.0,16:1.10,18:1.20,20:1.35};document.documentElement.setAttribute("data-font",_fm[fs]||"md");document.documentElement.style.setProperty("--fs-base",fs+"px");// Applica zoom appena pg-app è disponibile
document.addEventListener('DOMContentLoaded',function(){var _pg=document.getElementById('pg-app');if(_pg&&fs!==14){_pg.style.zoom=_fz[fs]||1;}});}}catch(e){}
try{var t=JSON.parse(localStorage.getItem("ct_tema"));if(t===null||t===undefined)return;if(t)document.documentElement.setAttribute("data-theme",t);else document.documentElement.removeAttribute("data-theme");}catch(e){}})();

// Lampeggiante logo: ripristina lo stato salvato prima del primo paint (no flicker)
try{var _hf=JSON.parse(localStorage.getItem("ct_prefs"));if(_hf&&_hf.lampeggiante===false)document.documentElement.setAttribute("data-hf","off");}catch(e){}

// Trasparenza sfondo (§23): applica le variabili PRIMA del primo paint.
// `_bgTrVars` è una function declaration → già disponibile (hoisting).
try{
  var _bt=localStorage.getItem("ct_bg_tr");
  if(_bt!==null && _bt!==''){
    var _btv=_bgTrVars(_bt);
    document.documentElement.style.setProperty("--nf-bg-solid-k", String(_btv.solid));
    document.documentElement.style.setProperty("--nf-bg-scrim-k", String(_btv.scrim));
  }
}catch(e){}

// ---- GRADI ----
var GR={
  "Car.":{nome:"Carabiniere",col:"#2979ff",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Crect%20x%3D%227%22%20y%3D%2215.5%22%20width%3D%2246%22%20height%3D%222%22%20rx%3D%221.5%22%20fill%3D%22%23cc1020%22/%3E%3Ctext%20x%3D%2230%22%20y%3D%2229%22%20font-size%3D%227%22%20fill%3D%22%238faac8%22%20text-anchor%3D%22middle%22%20font-family%3D%22serif%22%3ECC%3C/text%3E%3C/svg%3E"},
  "Car.Sc.":{nome:"Carabiniere Scelto",col:"#448aff",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Cpolyline%20points%3D%227%2C18%2030%2C27%2053%2C18%22%20fill%3D%22none%22%20stroke%3D%22%23cc1020%22%20stroke-width%3D%222.8%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22/%3E%3C/svg%3E"},
  "App.":{nome:"Appuntato",col:"#5c6bc0",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Cpolyline%20points%3D%227%2C10%2030%2C19%2053%2C10%22%20fill%3D%22none%22%20stroke%3D%22%23cc1020%22%20stroke-width%3D%222.8%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22/%3E%3Cpolyline%20points%3D%227%2C21%2030%2C30%2053%2C21%22%20fill%3D%22none%22%20stroke%3D%22%23cc1020%22%20stroke-width%3D%222.8%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22/%3E%3C/svg%3E"},
  "App.Sc.":{nome:"Appuntato Scelto",col:"#7c4dff",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Cpolyline%20points%3D%227%2C7%2030%2C16%2053%2C7%22%20fill%3D%22none%22%20stroke%3D%22%23cc1020%22%20stroke-width%3D%222.8%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22/%3E%3Cpolyline%20points%3D%227%2C17%2030%2C26%2053%2C17%22%20fill%3D%22none%22%20stroke%3D%22%23cc1020%22%20stroke-width%3D%222.8%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22/%3E%3Cpolyline%20points%3D%227%2C27%2030%2C36%2053%2C27%22%20fill%3D%22none%22%20stroke%3D%22%23cc1020%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22/%3E%3C/svg%3E"},
  "V.Brig.":{nome:"Vice Brigadiere",col:"#d4af37",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Cpolyline%20points%3D%227%2C18%2030%2C27%2053%2C18%22%20fill%3D%22none%22%20stroke%3D%22%23e8e8e8%22%20stroke-width%3D%222.8%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22/%3E%3C/svg%3E"},
  "Brig.":{nome:"Brigadiere",col:"#d4af37",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Cpolyline%20points%3D%227%2C10%2030%2C19%2053%2C10%22%20fill%3D%22none%22%20stroke%3D%22%23e8e8e8%22%20stroke-width%3D%222.8%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22/%3E%3Cpolyline%20points%3D%227%2C21%2030%2C30%2053%2C21%22%20fill%3D%22none%22%20stroke%3D%22%23e8e8e8%22%20stroke-width%3D%222.8%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22/%3E%3C/svg%3E"},
  "Brig.Ca.":{nome:"Brigadiere Capo",col:"#c9a800",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Cpolyline%20points%3D%227%2C7%2030%2C16%2053%2C7%22%20fill%3D%22none%22%20stroke%3D%22%23e8e8e8%22%20stroke-width%3D%222.8%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22/%3E%3Cpolyline%20points%3D%227%2C17%2030%2C26%2053%2C17%22%20fill%3D%22none%22%20stroke%3D%22%23e8e8e8%22%20stroke-width%3D%222.8%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22/%3E%3Cpolyline%20points%3D%227%2C27%2030%2C36%2053%2C27%22%20fill%3D%22none%22%20stroke%3D%22%23e8e8e8%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22/%3E%3C/svg%3E"},
  "Mar.":{nome:"Maresciallo",col:"#c8102e",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Crect%20x%3D%227%22%20y%3D%2216%22%20width%3D%2246%22%20height%3D%224%22%20rx%3D%221.5%22%20fill%3D%22%23c8c8c8%22/%3E%3C/svg%3E"},
  "Mar.Ord.":{nome:"Maresciallo Ordinario",col:"#c8102e",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Crect%20x%3D%227%22%20y%3D%2212%22%20width%3D%2246%22%20height%3D%224%22%20rx%3D%221.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Crect%20x%3D%227%22%20y%3D%2220%22%20width%3D%2246%22%20height%3D%224%22%20rx%3D%221.5%22%20fill%3D%22%23c8c8c8%22/%3E%3C/svg%3E"},
  "Mar.Cap.":{nome:"Maresciallo Capo",col:"#b00020",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Crect%20x%3D%227%22%20y%3D%228%22%20width%3D%2246%22%20height%3D%224%22%20rx%3D%221.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Crect%20x%3D%227%22%20y%3D%2216%22%20width%3D%2246%22%20height%3D%224%22%20rx%3D%221.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Crect%20x%3D%227%22%20y%3D%2224%22%20width%3D%2246%22%20height%3D%224%22%20rx%3D%221.5%22%20fill%3D%22%23c8c8c8%22/%3E%3C/svg%3E"},
  "Mar.Magg.":{nome:"Maresciallo Maggiore",col:"#900010",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Crect%20x%3D%227%22%20y%3D%226%22%20width%3D%2246%22%20height%3D%223%22%20rx%3D%221.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Crect%20x%3D%227%22%20y%3D%2212%22%20width%3D%2246%22%20height%3D%223%22%20rx%3D%221.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Crect%20x%3D%227%22%20y%3D%2218%22%20width%3D%2246%22%20height%3D%223%22%20rx%3D%221.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Crect%20x%3D%227%22%20y%3D%2224%22%20width%3D%2246%22%20height%3D%223%22%20rx%3D%221.5%22%20fill%3D%22%23c8c8c8%22/%3E%3C/svg%3E"},
  "Luog.":{nome:"Luogotenente",col:"#ff6d00",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Crect%20x%3D%227%22%20y%3D%226%22%20width%3D%2246%22%20height%3D%223%22%20rx%3D%221.5%22%20fill%3D%22%23d4af37%22/%3E%3Crect%20x%3D%227%22%20y%3D%2212%22%20width%3D%2246%22%20height%3D%223%22%20rx%3D%221.5%22%20fill%3D%22%23d4af37%22/%3E%3Crect%20x%3D%227%22%20y%3D%2218%22%20width%3D%2246%22%20height%3D%223%22%20rx%3D%221.5%22%20fill%3D%22%23d4af37%22/%3E%3Crect%20x%3D%227%22%20y%3D%2224%22%20width%3D%2246%22%20height%3D%223%22%20rx%3D%221.5%22%20fill%3D%22%23d4af37%22/%3E%3Cpolygon%20points%3D%2230.0%2C1.5%2030.8%2C3.9%2033.3%2C3.9%2031.3%2C5.4%2032.1%2C7.8%2030.0%2C6.4%2027.9%2C7.8%2028.7%2C5.4%2026.7%2C3.9%2029.2%2C3.9%22%20fill%3D%22%23d4af37%22/%3E%3C/svg%3E"},
  "S.Ten.":{nome:"Sottotenente",col:"#00bcd4",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Cpolygon%20points%3D%2230.0%2C13.5%2031.1%2C16.5%2034.3%2C16.6%2031.7%2C18.6%2032.6%2C21.6%2030.0%2C19.8%2027.4%2C21.6%2028.3%2C18.6%2025.7%2C16.6%2028.9%2C16.5%22%20fill%3D%22%23c8c8c8%22/%3E%3C/svg%3E"},
  "Ten.":{nome:"Tenente",col:"#00bcd4",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Cpolygon%20points%3D%2222.0%2C13.5%2023.1%2C16.5%2026.3%2C16.6%2023.7%2C18.6%2024.6%2C21.6%2022.0%2C19.8%2019.4%2C21.6%2020.3%2C18.6%2017.7%2C16.6%2020.9%2C16.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Cpolygon%20points%3D%2238.0%2C13.5%2039.1%2C16.5%2042.3%2C16.6%2039.7%2C18.6%2040.6%2C21.6%2038.0%2C19.8%2035.4%2C21.6%2036.3%2C18.6%2033.7%2C16.6%2036.9%2C16.5%22%20fill%3D%22%23c8c8c8%22/%3E%3C/svg%3E"},
  "Cap.":{nome:"Capitano",col:"#0097a7",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Cpolygon%20points%3D%2215.0%2C13.5%2016.1%2C16.5%2019.3%2C16.6%2016.7%2C18.6%2017.6%2C21.6%2015.0%2C19.8%2012.4%2C21.6%2013.3%2C18.6%2010.7%2C16.6%2013.9%2C16.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Cpolygon%20points%3D%2230.0%2C6.5%2031.1%2C9.5%2034.3%2C9.6%2031.7%2C11.6%2032.6%2C14.6%2030.0%2C12.8%2027.4%2C14.6%2028.3%2C11.6%2025.7%2C9.6%2028.9%2C9.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Cpolygon%20points%3D%2245.0%2C13.5%2046.1%2C16.5%2049.3%2C16.6%2046.7%2C18.6%2047.6%2C21.6%2045.0%2C19.8%2042.4%2C21.6%2043.3%2C18.6%2040.7%2C16.6%2043.9%2C16.5%22%20fill%3D%22%23c8c8c8%22/%3E%3C/svg%3E"},
  "Magg.":{nome:"Maggiore",col:"#00c853",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Crect%20x%3D%227%22%20y%3D%2224%22%20width%3D%2246%22%20height%3D%223%22%20rx%3D%221.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Cpolygon%20points%3D%2222.0%2C9.5%2023.1%2C12.5%2026.3%2C12.6%2023.7%2C14.6%2024.6%2C17.6%2022.0%2C15.8%2019.4%2C17.6%2020.3%2C14.6%2017.7%2C12.6%2020.9%2C12.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Cpolygon%20points%3D%2238.0%2C9.5%2039.1%2C12.5%2042.3%2C12.6%2039.7%2C14.6%2040.6%2C17.6%2038.0%2C15.8%2035.4%2C17.6%2036.3%2C14.6%2033.7%2C12.6%2036.9%2C12.5%22%20fill%3D%22%23c8c8c8%22/%3E%3C/svg%3E"},
  "Ten.Col.":{nome:"Ten. Colonnello",col:"#00a040",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Crect%20x%3D%227%22%20y%3D%2224%22%20width%3D%2246%22%20height%3D%223%22%20rx%3D%221.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Cpolygon%20points%3D%2215.0%2C7.5%2016.1%2C10.5%2019.3%2C10.6%2016.7%2C12.6%2017.6%2C15.6%2015.0%2C13.8%2012.4%2C15.6%2013.3%2C12.6%2010.7%2C10.6%2013.9%2C10.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Cpolygon%20points%3D%2230.0%2C2.5%2031.1%2C5.5%2034.3%2C5.6%2031.7%2C7.6%2032.6%2C10.6%2030.0%2C8.8%2027.4%2C10.6%2028.3%2C7.6%2025.7%2C5.6%2028.9%2C5.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Cpolygon%20points%3D%2245.0%2C7.5%2046.1%2C10.5%2049.3%2C10.6%2046.7%2C12.6%2047.6%2C15.6%2045.0%2C13.8%2042.4%2C15.6%2043.3%2C12.6%2040.7%2C10.6%2043.9%2C10.5%22%20fill%3D%22%23c8c8c8%22/%3E%3C/svg%3E"},
  "Col.":{nome:"Colonnello",col:"#d4af37",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Crect%20x%3D%227%22%20y%3D%2226%22%20width%3D%2246%22%20height%3D%223%22%20rx%3D%221.5%22%20fill%3D%22%23d4af37%22/%3E%3Cpolygon%20points%3D%2212.0%2C11.5%2013.1%2C14.5%2016.3%2C14.6%2013.7%2C16.6%2014.6%2C19.6%2012.0%2C17.8%209.4%2C19.6%2010.3%2C16.6%207.7%2C14.6%2010.9%2C14.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Cpolygon%20points%3D%2224.0%2C4.5%2025.1%2C7.5%2028.3%2C7.6%2025.7%2C9.6%2026.6%2C12.6%2024.0%2C10.8%2021.4%2C12.6%2022.3%2C9.6%2019.7%2C7.6%2022.9%2C7.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Cpolygon%20points%3D%2236.0%2C4.5%2037.1%2C7.5%2040.3%2C7.6%2037.7%2C9.6%2038.6%2C12.6%2036.0%2C10.8%2033.4%2C12.6%2034.3%2C9.6%2031.7%2C7.6%2034.9%2C7.5%22%20fill%3D%22%23c8c8c8%22/%3E%3Cpolygon%20points%3D%2248.0%2C11.5%2049.1%2C14.5%2052.3%2C14.6%2049.7%2C16.6%2050.6%2C19.6%2048.0%2C17.8%2045.4%2C19.6%2046.3%2C16.6%2043.7%2C14.6%2046.9%2C14.5%22%20fill%3D%22%23c8c8c8%22/%3E%3C/svg%3E"},
  "Gen.":{nome:"Generale",col:"#b8860b",svg:"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2060%2036%22%3E%3Crect%20x%3D%221%22%20y%3D%221%22%20width%3D%2258%22%20height%3D%2234%22%20rx%3D%224%22%20fill%3D%22%230e1f3a%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%221.5%22/%3E%3Crect%20x%3D%225%22%20y%3D%2225%22%20width%3D%2250%22%20height%3D%223%22%20rx%3D%221.5%22%20fill%3D%22%23d4af37%22/%3E%3Cpolygon%20points%3D%2230.0%2C6.0%2031.8%2C10.6%2036.7%2C10.8%2032.9%2C13.9%2034.1%2C18.7%2030.0%2C16.0%2025.9%2C18.7%2027.1%2C13.9%2023.3%2C10.8%2028.2%2C10.6%22%20fill%3D%22%23cc1020%22/%3E%3Cpolygon%20points%3D%2230.0%2C6.0%2031.8%2C10.6%2036.7%2C10.8%2032.9%2C13.9%2034.1%2C18.7%2030.0%2C16.0%2025.9%2C18.7%2027.1%2C13.9%2023.3%2C10.8%2028.2%2C10.6%22%20fill%3D%22none%22%20stroke%3D%22%23d4af37%22%20stroke-width%3D%22.8%22/%3E%3C/svg%3E"}
};

// Ordine gerarchico gradi (0 = più alto)
var _GRADO_ORDER = {"Gen.":0,"Col.":1,"Ten.Col.":2,"Magg.":3,"Cap.":4,"Ten.":5,"S.Ten.":6,"Luog.":7,"Mar.Magg.":8,"Mar.Cap.":9,"Mar.Ord.":10,"Mar.":11,"Brig.Ca.":12,"Brig.":13,"V.Brig.":14,"App.Sc.":15,"App.":16,"Car.Sc.":17,"Car.":18};
function _gradoPrio(grado){ return _GRADO_ORDER.hasOwnProperty(grado) ? _GRADO_ORDER[grado] : 99; }
/**
 * lsG / lsS — bridge retrocompatibile localStorage ↔ IndexedDB
 *
 * - Chiavi leggere (ct_font, ct_tema, ct_me, …): localStorage sincrono invariato
 * - Chiavi pesanti (ct_t, ct_p, ct_u, …): lettura dalla cache CDB (sincrona dopo CDB.ready),
 *   scrittura su IndexedDB + emissione evento Pub/Sub
 *
 * Tutto il codice esistente che chiama lsG/lsS continua a funzionare senza modifiche.
 */
function lsG(k,d){
  if(window.CDB && CDB.isIdbKey(k)) return CDB.getSync(k, d);
  try{var v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}
}
function lsS(k,v){
  if(window.CDB && CDB.isIdbKey(k)){
    CDB.set(k,v).then(function(){ if(window.AppState) AppState.emit('change:'+k, v); });
    return true;
  }
  try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){
    if(e.name==='QuotaExceededError'||e.code===22){if(typeof toast==='function')toast('Spazio esaurito: riduci la foto','err');}
    return false;
  }
}
/** lsR — rimozione retrocompatibile (delega a CDB per chiavi pesanti) */
function lsR(k){
  if(window.CDB && CDB.isIdbKey(k)){ CDB.remove(k); return; }
  localStorage.removeItem(k);
}

// -- CONFIRM CUSTOM (sostituisce window.confirm) --------------
var _ctConfirmResolveFunc = null;
function ctConfirm(msg, opts) {
  opts = opts || {};
  return new Promise(function(resolve) {
    _ctConfirmResolveFunc = resolve;
    var title = document.getElementById('m-confirm-title');
    var msgEl = document.getElementById('m-confirm-msg');
    var ico   = document.getElementById('m-confirm-ico');
    var okBtn = document.getElementById('m-confirm-ok');
    var canBtn= document.getElementById('m-confirm-cancel');
    if(title)  title.textContent  = opts.title  || 'Conferma';
    if(msgEl)  msgEl.innerHTML    = msg;
    if(ico)    ico.textContent    = opts.ico    || '⚠️';
    if(okBtn)  okBtn.textContent  = opts.ok     || 'Conferma';
    if(canBtn) canBtn.textContent = opts.cancel || 'Annulla';
    if(okBtn)  okBtn.style.background = opts.danger ? 'var(--red)' : '';
    openM('m-confirm');
  });
}
function ctConfirmResolve(val) {
  closeM('m-confirm');
  if(_ctConfirmResolveFunc) { _ctConfirmResolveFunc(val); _ctConfirmResolveFunc = null; }
}

// -- SPINNER --------------------------------------------------
function ctSpinner(show, msg) {
  var el = document.getElementById('ct-spinner');
  if(!el) return;
  if(show) {
    var msgEl = document.getElementById('ct-spinner-msg');
    if(msgEl) msgEl.textContent = msg || 'Caricamento...';
    el.classList.add('on');
  } else {
    el.classList.remove('on');
  }
}
// Helper data locale (evita sfasamento UTC a mezzanotte)
function _oggi(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
// Parsa una stringa data "YYYY-MM-DD" in locale (evita bug iOS/Safari con T00:00:00 UTC)
function _parseDate(ds){
  if(!ds) return new Date(NaN);
  var p = ds.split('-');
  return new Date(parseInt(p[0],10), parseInt(p[1],10)-1, parseInt(p[2],10));
}

// ---- MODALITÀ PERSONALE ----
function _isPrivato(reparto){ return !reparto || reparto.startsWith('privato_'); }

// Tipi turno "personale" (seguono l'utente al cambio reparto)
var _TIPI_PERSONALE = ['riposo','ferie','recupero','licenza','permesso','studio','937','104','ls','fest'];
var _STUDIO_MONTE_ANNUO = 150;
var _STUDIO_ORE_TURNO = 6;

// ---- Stato turni multipli (più colleghi / più giorni) ----
window._persMulti      = false;   // multi-selezione attiva nel pers-picker
window._persPickSel    = [];      // [{id,nome}] selezione corrente nel picker
window._turnoPersMulti = [];      // colleghi scelti nel form turno
window._multiGiorni    = false;   // periodo Dal/Al attivo
window._giorniSett     = [true,true,true,true,true,true,true]; // Lun..Dom
var _GIORNI_LBL = ['Lun','Mar','Mer','Gio','Ven','Sab','Dom'];

function _studioIsMyPid(pid, me) {
  if(!me) return false;
  var myPid = localStorage.getItem('ct_my_pid');
  return String(pid) === String(me.id) || (me.uid && String(pid) === String(me.uid)) || (myPid && String(pid) === String(myPid));
}

// Restituisce una sola riga per persona senza perdere i dati più completi.
// Serve come fonte unica per import Excel, Firebase, tabelle e statistiche.
function ctDedupPersone(items){
  var result=[];
  var byUid={};
  var byName={};
  function norm(value){
    return (value||'').toString().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
      .toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  }
  function nameKeys(person){
    var direct=norm(person&&person.nome);
    if(!direct) return [];
    var parts=direct.split(' '), keys=[direct];
    if(parts.length===2) keys.push(parts[1]+' '+parts[0]);
    return keys;
  }
  (Array.isArray(items)?items:[]).forEach(function(person){
    if(!person || !norm(person.nome)) return;
    var uid=person.uid ? String(person.uid) : '';
    var keys=nameKeys(person);
    var index=uid && byUid[uid]!==undefined ? byUid[uid] : undefined;
    if(index===undefined){
      for(var i=0;i<keys.length;i++) if(byName[keys[i]]!==undefined){ index=byName[keys[i]]; break; }
    }
    if(index===undefined){
      index=result.length;
      result.push(Object.assign({},person));
    } else {
      var current=result[index];
      // Preferisci l'identità registrata, mantenendo saldi e campi locali mancanti.
      if(uid && !current.uid) current.uid=person.uid;
      ['grado','reparto','ava','nucleo'].forEach(function(field){ if(!current[field]&&person[field]) current[field]=person[field]; });
      if((!current.licenzePool||!current.licenzePool.length)&&person.licenzePool&&person.licenzePool.length) current.licenzePool=person.licenzePool;
      if(current.ferieRes===undefined&&person.ferieRes!==undefined) current.ferieRes=person.ferieRes;
    }
    var kept=result[index];
    if(kept.uid) byUid[String(kept.uid)]=index;
    nameKeys(kept).concat(keys).forEach(function(key){ byName[key]=index; });
  });
  return result;
}
window.ctDedupPersone=ctDedupPersone;
function ctEsc(value){
  return String(value==null?'':value).replace(/[&<>"']/g,function(ch){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];
  });
}
/* §37 — Riconoscimento e proprietario dei turni "Permesso Studio".
   Il turno è studio se il tipo è 'studio' OPPURE la sigla è PSTUDIO (import e
   turni rapidi usano entrambe le forme). Il proprietario è verificato su TUTTI
   gli identificativi validi (pid/uid/ownerUid vs id/uid/myPid/ct_my_pid), con
   guardia anti-omonimo: era questo il motivo per cui le ore non venivano
   scalate (il filtro guardava solo `t.tipo==='studio'` e solo `t.pid`). */
function _isTurnoStudio(t){
  if(!t) return false;
  if(String(t.tipo || '').toLowerCase() === 'studio') return true;
  return String(t.codice || '').trim().toUpperCase() === 'PSTUDIO';
}
function _studioTurnoMio(t, me){
  if(!t) return false;
  if(typeof _nfTurnoDiAltroNome === 'function' && _nfTurnoDiAltroNome(t, me)) return false;
  var ids = [];
  function pushId(v){ if(v !== undefined && v !== null && String(v) !== '' && ids.indexOf(String(v)) === -1) ids.push(String(v)); }
  if(me){ pushId(me.id); pushId(me.uid); pushId(me.myPid); }
  try { pushId(localStorage.getItem('ct_my_pid')); } catch(e){}
  if(!ids.length) return false;
  var cand = [];
  [t.pid, t.uid, t.ownerUid, t.userId].forEach(function(v){
    if(v !== undefined && v !== null && String(v) !== '' && cand.indexOf(String(v)) === -1) cand.push(String(v));
  });
  for(var i = 0; i < cand.length; i++){ if(ids.indexOf(cand[i]) !== -1) return true; }
  // Risoluzione della mia persona in rubrica (per uid oppure id) — mai per nome
  try {
    var P = lsG('ct_p', []);
    for(var j = 0; j < P.length; j++){
      var p = P[j]; if(!p) continue;
      var isMine = (me && me.uid && p.uid && String(p.uid) === String(me.uid)) ||
                   (me && me.id != null && String(p.id) === String(me.id));
      if(isMine && cand.indexOf(String(p.id)) !== -1) return true;
    }
  } catch(e){}
  return false;
}
function getPermessoStudioSummary(anno, turniOverride) {
  anno = parseInt(anno,10) || new Date().getFullYear();
  var me = lsG('ct_me', null);
  // Monte studio: cerca in ct_me, poi in ct_p / ct_u / ct_users
  // (difesa contro sincronizzazioni parziali che azzerano ct_me).
  var monteMap = me && me.permessiStudioMonte ? me.permessiStudioMonte : null;
  if(!monteMap || !Number(monteMap[String(anno)])){
    var _cand = [lsG('ct_p',[]), lsG('ct_u',[]), lsG('ct_users',[])];
    for(var _ci=0;_ci<_cand.length && (!monteMap || !Number(monteMap[String(anno)]));_ci++){
      var _arr=_cand[_ci]||[];
      for(var _pj=0;_pj<_arr.length;_pj++){
        var _pp=_arr[_pj];
        if(!_pp || !_pp.permessiStudioMonte) continue;
        var _match = me && (String(_pp.id)===String(me.id) || (_pp.uid && _pp.uid===me.uid) || _studioIsMyPid(_pp.id, me));
        if(!_match) continue;
        if(Number(_pp.permessiStudioMonte[String(anno)])){ monteMap=_pp.permessiStudioMonte; break; }
      }
    }
  }
  if(!monteMap) monteMap = {};
  var monte = Math.max(0, Number(monteMap[String(anno)]) || 0);
  var T = turniOverride || lsG('ct_t', []) || [];
  var turniStudioUtente = T.filter(function(t){
    if(!t || !_isTurnoStudio(t) || !t.data) return false;
    var dIso = (typeof _nfNormDataISO === 'function') ? _nfNormDataISO(t.data) : String(t.data);
    if(parseInt(String(dIso).slice(0,4), 10) !== anno) return false;
    return _studioTurnoMio(t, me);
  });
  var oreTurno = Number(window._STUDIO_ORE_TURNO) || _STUDIO_ORE_TURNO || 6;
  var usati = turniStudioUtente.length * oreTurno;
  return {
    anno: anno,
    monte: monte,
    usati: usati,
    rimanenti: Math.max(0, monte - usati),
    eccedenza: Math.max(0, usati - monte),
    turni: turniStudioUtente.length,
    oreTurno: oreTurno
  };
}
function renderPermessiStudio() {
  var anno = new Date().getFullYear();
  var s = getPermessoStudioSummary(anno);   /* §37 — legge sempre ct_t freschi */
  var a = document.getElementById('studio-anno'); if(a) a.textContent = anno;
  var r = document.getElementById('studio-rimanenti');
  if(r){ r.textContent = s.rimanenti + ' h'; r.style.color = s.rimanenti <= 12 ? 'var(--red)' : 'var(--blue)'; }
  var d = document.getElementById('studio-dettaglio');
  if(d){
    d.textContent = s.monte
      ? (s.usati + ' h utilizzate su ' + s.monte + ' h' + (s.eccedenza ? ' · eccedenza ' + s.eccedenza + ' h' : ''))
      : 'Monte ore non attivato.';
  }
  var p = document.getElementById('studio-progress');
  if(p) p.style.width = (s.monte > 0 ? Math.min(100, (s.usati / s.monte) * 100) : 0) + '%';
  var b = document.getElementById('studio-attiva-btn'); if(b) b.style.display = s.monte ? 'none' : 'block';
}
function attivaPermessiStudio() {
  var me = lsG('ct_me', null); if(!me){ toast('Profilo non disponibile','err'); return; }
  var anno = new Date().getFullYear();
  me.permessiStudioMonte = me.permessiStudioMonte || {};
  if(Number(me.permessiStudioMonte[String(anno)]) > 0){ renderPermessiStudio(); return; }
  me.permessiStudioMonte[String(anno)] = _STUDIO_MONTE_ANNUO;
  lsS('ct_me', me);
  var P=lsG('ct_p',[]); P.forEach(function(p){ if(_studioIsMyPid(p.id,me) || (p.uid&&p.uid===me.uid)) p.permessiStudioMonte=me.permessiStudioMonte; }); lsS('ct_p',P);
  var U=lsG('ct_u',[]); U.forEach(function(u){ if((u.uid&&u.uid===me.uid)||String(u.id)===String(me.id)) u.permessiStudioMonte=me.permessiStudioMonte; }); lsS('ct_u',U);
  var sess=lsG('ct_session',null);
  if(sess&&sess.userId&&window.FirebaseModule) window.FirebaseModule.saveUserProfile(sess.userId,{permessiStudioMonte:me.permessiStudioMonte},null).catch(function(){ toast('Ore salvate sul dispositivo; sincronizzazione cloud non riuscita','warn'); });
  renderPermessiStudio(); toast('Monte permessi studio attivato: 150 ore per il '+anno,'ok');
}

// Movimenti reversibili collegati ai turni. Ogni consumo conserva sul turno
// l'origine utilizzata, così modifica ed eliminazione possono restituirla.
function _entitlementOwner(t){return String(t.ownerUid||t.uid||t.pid||'');}
function _isRecuperoConsumatoTurno(t){return !!t&&(t.tipo==='recupero'||String(t.codice||'').trim()==='2');}
function _syncEntitlements(){var me=lsG('ct_me',null),s=lsG('ct_session',null);if(me){me.ct_recuperi=lsG('ct_recuperi',[]);me.ct_fest_sopp=lsG('ct_fest_sopp',[]);me.recuperiExtra=me.ct_recuperi.filter(function(r){return !r.usato;}).length;lsS('ct_me',me);}if(window.FirebaseModule){window.FirebaseModule.savePersona().catch(function(){});if(me&&s&&s.userId)window.FirebaseModule.saveUserProfile(s.userId,me,me.reparto).catch(function(){});}}
function _consumaLicenzaTurno(t){
  if(!t) return true;
  if(!_isFerieLicenzaTurno(t)) return true;
  /* §48 — nessuno scalo distruttivo: il saldo è calcolato dai turni.
     Qui verifichiamo solo che ci sia un giorno disponibile (le date future
     consumano i giorni "ancora liberi", quelle passate i residui ad oggi). */
  try {
    var s = getFerieSummary(t.pid);
    var iso = (_nfNormDataISO(t.data) || '').slice(0, 10);
    var futura = iso && iso > _oggi();
    var disponibili = futura ? s.libereReali : s.residueAttuali;
    if(disponibili <= 0){
      toast('Nessun giorno di ferie/licenza disponibile', 'err');
      return false;
    }
    return true;
  } catch(e){ return true; }
}
function _restituisciLicenzaTurno(t){
  /* §48 — non c'è nulla da restituire: senza scalo distruttivo il saldo si
     riallinea da solo quando il turno viene eliminato o spostato. */
  if(t && typeof t === 'object' && t.licenzaAnnoConsumata !== undefined) delete t.licenzaAnnoConsumata;
}
// ── RECUPERO ORE: giorni di licenza generati dal salvadanaio straordinari ──
// Il turno ha tipo 'licenza' + codice 'RECUPERO ORE': non scala il pool ferie/licenze,
// consuma invece le ore del salvadanaio (e le restituisce se il turno viene eliminato o modificato).
function _isRecuperoOreTurno(t){
  return !!t && (t.recuperoOre===true || String(t.codice||'').trim().toUpperCase()==='RECUPERO ORE');
}

/* ══ §48 · FERIE/LICENZE — riconoscimento canonico e calcolo dinamico ═════
   Il pool (`getFeriePool`) torna a rappresentare il MONTE BASE dell'anno:
   i giorni goduti/programmati si ricavano sempre dai turni in `ct_t`, così
   il saldo scala da solo con l'avanzare della data e si riallinea appena un
   turno viene spostato o eliminato (nessuno scalo distruttivo). */
function _isFerieLicenzaTurno(t){
  if(!t) return false;
  if(_isRecuperoOreTurno(t)) return false;                 // mai i giorni "Recupero ore"
  if(t.tipo === 'ferie') return true;
  var cod = String(t.codice || '').trim().toUpperCase();
  return cod === 'F' || cod === 'L';
}

/* Conteggio giorni F/L dell'utente (o del pid indicato) rispetto a oggi e
   alla data di riferimento del pool (`refDate`). */
function _ferieTurniInfo(pid, me, refDate){
  me = me || lsG('ct_me', null);
  var oggi = _oggi();
  var ref  = refDate || oggi;
  var info = { goduteDopoRef: 0, programmate: 0, prossima: '', refDate: ref };
  var wantPid = (pid === undefined || pid === null || pid === '')
    ? null : String(pid);
  (lsG('ct_t', []) || []).forEach(function(t){
    if(!t) return;
    if(!_isFerieLicenzaTurno(t)) return;
    var isMine = (typeof _isMioTurnoStrict === 'function') ? _isMioTurnoStrict(t, me) : false;
    var samePid = wantPid && String(t.pid) === wantPid;
    if(!isMine && !samePid) return;
    var iso = (_nfNormDataISO(t.data) || '').slice(0, 10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
    if(iso > oggi){
      info.programmate++;
      if(!info.prossima || iso < info.prossima) info.prossima = iso;
    } else if(iso > ref){
      /* giorni trascorsi DOPO la data di riferimento del pool:
         scalano automaticamente man mano che il calendario avanza */
      info.goduteDopoRef++;
    }
  });
  return info;
}

/* Data di riferimento del pool: la più vecchia tra le voci che la hanno.
   Default `_oggi()` → i turni passati PRIMA del salvataggio non azzerano mai
   il monte inserito dall'utente. */
function _ferieRefDate(pool){
  var refs = (pool || []).map(function(x){ return x && x.refDate ? String(x.refDate).slice(0,10) : ''; })
    .filter(function(x){ return /^\d{4}-\d{2}-\d{2}$/.test(x); });
  if(!refs.length) return _oggi();
  refs.sort();
  return refs[0];
}

/* Riepilogo unico usato da widget Saldi, Impostazioni e validazioni. */
function getFerieSummary(pid){
  var me = lsG('ct_me', null);
  var poolPid = (pid === undefined || pid === null || pid === '') ? (me ? me.id : '') : pid;
  var pool = [];
  try { pool = (typeof getFeriePool === 'function') ? (getFeriePool(poolPid) || []) : []; } catch(e){ pool = []; }
  var monteTotale = pool.reduce(function(a, x){ return a + (Number(x.giorni) || 0); }, 0);
  var refDate = _ferieRefDate(pool);
  var info = _ferieTurniInfo(poolPid, me, refDate);
  /* §49 — il monte è il valore base salvato dall'utente: si scalano SOLO i
     giorni trascorsi dopo `refDate` (niente doppio scalo dello storico). */
  var residueAttuali = Math.max(0, monteTotale - info.goduteDopoRef);
  var libereReali = Math.max(0, residueAttuali - info.programmate);
  return {
    monteTotale: monteTotale,
    monteBase: monteTotale,
    godute: info.goduteDopoRef,
    goduteDopoRef: info.goduteDopoRef,
    programmate: info.programmate,
    residueAttuali: residueAttuali,
    libereReali: libereReali,
    prossimaProgrammata: info.prossima || '',
    refDate: refDate,
    anni: pool
  };
}

/* Migrazione una-tantum: il vecchio modello sottraeva i giorni dal pool al
   salvataggio (anche per le date future) e li annotava sul turno con
   `licenzaAnnoConsumata`. Qui li ri-aggiunge una sola volta, così il pool
   torna a essere il monte base e i conteggi diventano dinamici. */
function _ferieRebaseV1(){
  try {
    if(localStorage.getItem('ct_ferie_rebase_v1') === '1') return 0;
    var T = lsG('ct_t', []) || [];
    var perPid = {};
    T.forEach(function(t){
      if(!t || t.licenzaAnnoConsumata === undefined || t.licenzaAnnoConsumata === null || t.licenzaAnnoConsumata === '') return;
      var key = String(t.pid === undefined || t.pid === null ? '' : t.pid);
      if(!key) return;
      perPid[key] = perPid[key] || {};
      var a = String(t.licenzaAnnoConsumata);
      perPid[key][a] = (perPid[key][a] || 0) + 1;
    });
    var changed = 0;
    Object.keys(perPid).forEach(function(pid){
      var pool = (typeof getFeriePool === 'function') ? (getFeriePool(pid) || []) : [];
      if(!pool.length) return;
      var nuovo = pool.map(function(x){
        var add = perPid[pid][String(x.anno)] || 0;
        return add ? { anno: x.anno, giorni: (Number(x.giorni) || 0) + add } : x;
      });
      try { saveFeriePool(pid, nuovo); changed++; } catch(e){}
    });
    localStorage.setItem('ct_ferie_rebase_v1', '1');
    return changed;
  } catch(e){ return 0; }
}
function _consumaRecuperoOreTurno(t){
  if(!_isRecuperoOreTurno(t))return true;
  var ore=Number(t.oreRecupero||oreGiornoLicenza());
  var s=salvadanaioOre();
  if(s.minDisponibili<ore*60){
    toast('Ore insufficienti nel salvadanaio: servono '+_minLabel(ore*60)+', disponibili '+_minLabel(s.minDisponibili),'err');
    return false;
  }
  var mov=_salvConsumoAdd(ore*60,t.data,t.id);
  t.oreRecupero=ore;t.salvadanaioMovId=mov.id;
  return true;
}
function _restituisciRecuperoOreTurno(t){
  if(!_isRecuperoOreTurno(t))return;
  _salvConsumoRemove(t.salvadanaioMovId,t.id);
  delete t.salvadanaioMovId;
}
function _consuma937Turno(t){
  if(!t||t.tipo!=='937')return true;
  var owner=_entitlementOwner(t),anno=parseInt((t.data||'').slice(0,4),10),FS=lsG('ct_fest_sopp',[]);
  if(FS.filter(function(f){return String(f.uid)===owner&&Number(f.anno)===anno&&f.usato;}).length>=4){toast('Tutte le 4 festività soppresse del '+anno+' sono già utilizzate','err');return false;}
  var m={id:Date.now()+Math.random(),uid:owner,anno:anno,data:t.data,nota:'Licenza 937',usato:true,turnoId:t.id};FS.push(m);t.festSoppMovimentoId=m.id;lsS('ct_fest_sopp',FS);renderFestSopp();return true;
}
function _restituisci937Turno(t){if(!t||t.tipo!=='937')return;var owner=_entitlementOwner(t),removed=false,FS=lsG('ct_fest_sopp',[]).filter(function(f){var match=String(f.turnoId)===String(t.id)||(t.festSoppMovimentoId&&String(f.id)===String(t.festSoppMovimentoId));if(!match&&!removed&&!f.turnoId&&f.usato&&String(f.uid)===owner&&f.data===t.data)match=true;if(match)removed=true;return !match;});lsS('ct_fest_sopp',FS);renderFestSopp();delete t.festSoppMovimentoId;}
function _consumaRecuperoTurno(t){
  if(!_isRecuperoConsumatoTurno(t))return true;
  var REC=lsG('ct_recuperi',[]),disponibili=REC.filter(function(r){return !r.usato;}).sort(function(a,b){return String(a.data||'').localeCompare(String(b.data||''))||Number(a.id)-Number(b.id);});
  if(!disponibili.length){toast('Nessun recupero festivo disponibile','err');return false;}
  var target=disponibili[0];for(var i=0;i<REC.length;i++)if(String(REC[i].id)===String(target.id)){REC[i].usato=true;REC[i].usatoDaTurnoId=t.id;break;}
  t.recuperoConsumatoId=target.id;lsS('ct_recuperi',REC);renderRecuperi();return true;
}
function _restituisciRecuperoTurno(t){if(!t||!t.recuperoConsumatoId)return;var REC=lsG('ct_recuperi',[]);for(var i=0;i<REC.length;i++)if(String(REC[i].id)===String(t.recuperoConsumatoId)){REC[i].usato=false;delete REC[i].usatoDaTurnoId;break;}lsS('ct_recuperi',REC);renderRecuperi();delete t.recuperoConsumatoId;}
function applicaMovimentiTurno(t){if(!_consumaLicenzaTurno(t))return false;if(!_consuma937Turno(t)){_restituisciLicenzaTurno(t);return false;}if(!_consumaRecuperoTurno(t)){_restituisci937Turno(t);_restituisciLicenzaTurno(t);return false;}if(!_consumaRecuperoOreTurno(t)){_restituisciRecuperoTurno(t);_restituisci937Turno(t);_restituisciLicenzaTurno(t);return false;}_syncEntitlements();return true;}
function restituisciMovimentiTurno(t){_restituisciRecuperoTurno(t);_restituisci937Turno(t);_restituisciLicenzaTurno(t);_restituisciRecuperoOreTurno(t);_syncEntitlements();}
function rimuoviRecuperoMaturatoTurno(t){
  if(!t)return;
  var REC=lsG('ct_recuperi',[]),maturato=REC.find(function(r){return String(r.id)===String(t.id);});
  if(!maturato){localStorage.removeItem('ct_rec_'+t.id);return;}
  REC=REC.filter(function(r){return String(r.id)!==String(t.id);});lsS('ct_recuperi',REC);localStorage.removeItem('ct_rec_'+t.id);
  // Se quel recupero era già stato utilizzato, prova a collegare al turno di
  // consumo il successivo recupero disponibile, sempre in ordine cronologico.
  if(maturato.usatoDaTurnoId){
    var consumo=lsG('ct_t',[]).find(function(x){return String(x.id)===String(maturato.usatoDaTurnoId);});
    if(consumo){delete consumo.recuperoConsumatoId;_consumaRecuperoTurno(consumo);lsS('ct_t',lsG('ct_t',[]));}
  }
  renderRecuperi();
}

function regAvanzaStep2(){
  var nome = document.getElementById('reg-nome').value.trim();
  var cogn = document.getElementById('reg-cognome').value.trim();
  var email = document.getElementById('reg-email').value.trim();
  var pass = document.getElementById('reg-pass').value;
  var err = document.getElementById('auth-reg-err');
  if(!nome||!cogn||!email||!pass){
    if(err){err.textContent='Compila tutti i campi obbligatori.';err.style.display='block';}
    return;
  }
  // Valida email prima di avanzare
  if(!email.toLowerCase().endsWith('@carabinieri.it')){
    if(err){err.textContent='L\'email deve essere @carabinieri.it';err.style.display='block';}
    return;
  }
  if(pass.length < 6){
    if(err){err.textContent='La password deve essere di almeno 6 caratteri.';err.style.display='block';}
    return;
  }
  if(err) err.style.display='none';
  document.getElementById('reg-step2').style.display='block';
  document.getElementById('reg-btn-avanza').style.display='none';
  document.getElementById('reg-btn-crea').style.display='block';
  // Mostra checkbox legali
  _mostraCheckboxLegali();
}

function regScegliModalita(m){
  var cp = document.getElementById('reg-card-privato');
  var cr = document.getElementById('reg-card-reparto');
  var cf = document.getElementById('reg-campi-reparto');
  if(cp) cp.style.border = m==='privato' ? '2px solid var(--blue)' : '2px solid var(--border)';
  if(cr) cr.style.border = m==='reparto' ? '2px solid var(--blue)' : '2px solid var(--border)';
  if(cf) cf.style.display = m==='reparto' ? 'block' : 'none';
  window._regModalita = m;
}

function regConferma(){
  var modalita = window._regModalita;
  var err = document.getElementById('auth-reg-err');

  // Valida che l'utente abbia scelto una modalità
  if(!modalita){
    if(err){err.textContent='Scegli come vuoi usare C-Turni (Solo per me o Reparto).';err.style.display='block';}
    return;
  }

  var reparto = '';
  if(modalita === 'reparto'){
    reparto = (document.getElementById('reg-reparto') ? document.getElementById('reg-reparto').value : '').trim();
    if(!reparto){
      if(err){err.textContent='Compila tutti i campi del reparto.';err.style.display='block';}
      return;
    }
  }

  // Valida accettazione TOS obbligatoria
  var tosEl = document.getElementById('reg-tos');
  if (!tosEl || !tosEl.checked) {
    if(err){err.textContent='Devi accettare i Termini di Servizio e la Privacy Policy per continuare.';err.style.display='block';}
    return;
  }

  var condividiTurni = true; // turni sempre visibili al reparto

  var tipoStruttura = modalita === 'reparto' ? ((document.getElementById('reg-tipo-struttura')||{}).value||'') : '';
  var specialita    = modalita === 'reparto' ? ((document.getElementById('reg-specialita')||{}).value||'') : '';

  AuthModule.register({
    nome:     document.getElementById('reg-nome').value,
    cognome:  document.getElementById('reg-cognome').value,
    email:    document.getElementById('reg-email').value,
    password: document.getElementById('reg-pass').value,
    reparto:  reparto,
    grado:    document.getElementById('reg-grado').value,
    ruolo:    'addetto',
    tipo:     specialita || tipoStruttura,
    tipoStruttura: tipoStruttura,
    modalita: modalita,
    condividiTurni: condividiTurni
  });
}

// -- INVITA COLLEGA --
function invitaCollega(){
  var me = lsG('ct_me', null);
  if(!me || !me.reparto){ toast('Devi essere in un reparto per invitare colleghi','err'); return; }
  var base = window.location.origin + window.location.pathname;
  var link = base + '?join=' + encodeURIComponent(me.reparto);
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(link).then(function(){
      toast('🔗 Link copiato! Condividilo con il collega','ok');
    }).catch(function(){ _fallbackCopyInvite(link); });
  } else { _fallbackCopyInvite(link); }
}
function _fallbackCopyInvite(link){
  var ta = document.createElement('textarea');
  ta.value = link; ta.style.position='fixed'; ta.style.opacity='0';
  document.body.appendChild(ta); ta.select();
  try{ document.execCommand('copy'); toast('🔗 Link copiato!','ok'); }
  catch(e){ toast('Link: '+link,'ok'); }
  document.body.removeChild(ta);
}

// -- LEGGI PARAMETRO ?join= ALL'AVVIO --
(function _checkJoinParam(){
  try {
    var params = new URLSearchParams(window.location.search);
    var joinId = params.get('join');
    if(!joinId) return;
    window._joinRepartoId = decodeURIComponent(joinId);
    // Mostra il form di registrazione con banner
    document.addEventListener('DOMContentLoaded', function(){
      _applyJoinParam(window._joinRepartoId);
    });
    // Fallback se DOMContentLoaded già passato
    if(document.readyState !== 'loading') _applyJoinParam(window._joinRepartoId);
  } catch(e){}
})();

function _applyJoinParam(repartoId){
  // Segna che questa registrazione viene da un invito — forza addetto+pending
  window._joinInviteReparto = repartoId;
  // Mostra overlay registrazione
  if(typeof AuthModule !== 'undefined' && AuthModule.showRegister) AuthModule.showRegister();
  // Nascondi scelta privato/reparto e precompila
  var step2 = document.getElementById('reg-step2');
  if(step2){
    // Forza modalità reparto senza mostrare la scelta
    step2.style.display = 'block';
    var cardPriv = document.getElementById('reg-card-privato');
    var cardRep  = document.getElementById('reg-card-reparto');
    if(cardPriv) cardPriv.style.display = 'none';
    if(cardRep)  cardRep.style.display  = 'none';
    // Nascondi anche i campi di selezione reparto (già precompilato)
    var campiSel = document.getElementById('reg-reparto-sel-wrap');
    if(campiSel) campiSel.style.display = 'none';
    var campi = document.getElementById('reg-campi-reparto');
    if(campi) campi.style.display = 'block';
    window._regModalita = 'reparto';
    // Precompila l'ID reparto (bloccato, non modificabile)
    var repInput = document.getElementById('reg-reparto');
    var repPrev  = document.getElementById('reg-reparto-preview');
    if(repInput){ repInput.value = repartoId; repInput.readOnly = true; }
    if(repPrev)  repPrev.textContent = repartoId;
    // Mostra banner
    var banner = document.getElementById('reg-invite-banner');
    var nomeEl = document.getElementById('reg-invite-rep-nome');
    if(banner) banner.style.display = 'block';
    // Formatta il nome leggibile dall'ID
    var nomeLeggibile = repartoId.replace(/_/g,' ').replace(/\b\w/g,function(c){return c.toUpperCase();});
    if(nomeEl) nomeEl.textContent = nomeLeggibile;
    // Nascondi il bottone "Continua" e mostra direttamente "Crea Account"
    var btnAvanza = document.getElementById('reg-btn-avanza');
    var btnCrea   = document.getElementById('reg-btn-crea');
    if(btnAvanza) btnAvanza.style.display = 'none';
    if(btnCrea)   btnCrea.style.display   = 'block';
  }
}
// Cerca in ct_p un profilo con uid===null il cui nome corrisponde a nome+cognome
// nelle varianti più comuni (cognome nome / nome cognome).
function _collegaPlaceholder(nome, cognome, uid, reparto) {
  try {
    var P = lsG('ct_p', []);
    // §26 — ANTI-OMONIMIA: vietato il match per solo nome/cognome e vietato
    // `indexOf` parziale. L'aggancio avviene SOLO per uid esatto oppure per
    // Nome+Cognome COMPLETI identici (nei due ordini).
    var sp = function(v){ return String(v||'').replace(/\s+/g,' ').trim().toLowerCase(); };
    var full1 = sp(String(cognome||'') + ' ' + String(nome||''));
    var full2 = sp(String(nome||'') + ' ' + String(cognome||''));
    var idxFound = -1;

    // 0) persona già collegata a questo stesso uid
    for (var i0 = 0; i0 < P.length; i0++) {
      if (P[i0] && uid && String(P[i0].uid) === String(uid)) { idxFound = i0; break; }
    }
    // 1) altrimenti solo nome+cognome completi (serve almeno uno spazio → no solo nome)
    if (idxFound < 0 && full1 && full1.indexOf(' ') !== -1) {
      for (var i = 0; i < P.length; i++) {
        var p = P[i]; if (!p || p.uid) continue;
        var pn = sp(p.nome);
        if (pn && (pn === full1 || pn === full2)) { idxFound = i; break; }
      }
    }

    if (idxFound >= 0) {
      if (!P[idxFound].uid) {
        P[idxFound] = Object.assign({}, P[idxFound], { uid: uid, reparto: reparto });
        lsS('ct_p', P);
        console.log('[C-Turni] Persona collegata (nome completo esatto):', P[idxFound].nome, '-> uid', uid);
      }
      localStorage.setItem('ct_my_pid', String(P[idxFound].id));
      if (window.FirebaseModule) {
        window.FirebaseModule.savePersona().catch(function(){});
      }
      if (typeof window._sanitizeMyPid === 'function') window._sanitizeMyPid(lsG('ct_me', null));
    } else {
      // Nessun placeholder trovato → crea nuova voce in ct_p per questo utente
      var nuovaPersona = {
        id: Date.now(),
        nome: (cognome + ' ' + nome).trim(),
        grado: '',
        reparto: reparto || '',
        uid: uid,
        ferieRes: 30,
        stato: 'pending'
      };
      P.push(nuovaPersona);
      lsS('ct_p', P);
      localStorage.setItem('ct_my_pid', String(nuovaPersona.id));
      if (window.FirebaseModule) {
        window.FirebaseModule.savePersona().catch(function(){});
      }
    }
  } catch(e) { console.warn('_collegaPlaceholder:', e.message); }
}

// -- Helper: seleziona tipo struttura reparto (bottoni in-app) --
function selTipoRep(prefix, val, btn) {
  var inp = document.getElementById(prefix + '-tipo-struttura') || document.getElementById(prefix + '-tipo');
  if(inp) inp.value = val;
  // Evidenzia bottone selezionato
  var container = btn ? btn.parentElement : null;
  if(container) container.querySelectorAll('.tipo-rep-btn').forEach(function(b){ b.classList.remove('sel'); });
  if(btn) btn.classList.add('sel');
  // Aggiorna preview ID
  if(prefix === 'trasf') aggiornaTrasferimentoId();
  else if(prefix === 'uniti') aggiornaUnitiId();
  else if(prefix === 'reg') aggiornaRepartoId();
}

// -- Helper: seleziona specialità reparto (bottoni in-app) --
function selSpecRep(prefix, val, btn) {
  var inp = document.getElementById(prefix + '-specialita') || document.getElementById(prefix + '-spec');
  if(inp) inp.value = val;
  var container = btn ? btn.parentElement : null;
  if(container) container.querySelectorAll('.tipo-rep-btn').forEach(function(b){ b.classList.remove('sel'); });
  if(btn) btn.classList.add('sel');
  if(prefix === 'trasf') aggiornaTrasferimentoId();
  else if(prefix === 'uniti') aggiornaUnitiId();
  else if(prefix === 'reg') aggiornaRepartoId();
}

// -- Turni Custom in Impostazioni (sezione inline) --
function selTcColImp(btn) {
  document.querySelectorAll('.tc-col-btn-imp').forEach(function(b){
    b.style.border = '3px solid transparent';
    b.style.transform = 'scale(1)';
  });
  btn.style.border = '3px solid var(--txt)';
  btn.style.transform = 'scale(1.2)';
  var col = btn.getAttribute('data-col');
  var inp = document.getElementById('tc-col-sel-imp');
  if(inp) inp.value = col;
}

function renderTurniCustomImp() {
  var el = document.getElementById('tc-list-imp');
  if(!el) return;
  var TC = lsG('ct_turni_custom', []);
  if(!TC.length) {
    el.innerHTML = '<div style="text-align:center;color:var(--txt2);padding:12px;font-size:13px">Nessun turno personalizzato.</div>';
    return;
  }
  el.innerHTML = TC.map(function(tc) {
    var bg = _TC_COLORI[tc.col] || _TC_COLORI.mattina;
    return '<div style="display:flex;align-items:center;gap:10px;padding:8px 10px;background:var(--card);border:1px solid var(--border);border-radius:12px;margin-bottom:6px">'
      + '<div style="width:36px;height:36px;border-radius:10px;background:'+bg+';display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0">'+(tc.emoji||'⏰')+'</div>'
      + '<div style="flex:1;min-width:0"><div style="font-size:12px;font-weight:700;color:var(--txt)">'+tc.nome+' <span style="font-size:10px;background:var(--bg2);padding:1px 5px;border-radius:5px;color:var(--txt2)">'+tc.codice+'</span></div>'
      + '<div style="font-size:11px;color:var(--txt2)">'+tc.oraIn+' – '+tc.oraFi+'</div></div>'
      + '<button onclick="delTurnoCustom('+tc.id+');renderTurniCustomImp();" style="background:none;border:none;color:var(--txt3);cursor:pointer;font-size:14px;padding:4px;appearance:none;-webkit-appearance:none">🗑</button>'
      + '</div>';
  }).join('');
}

function salvaTurnoCustomImp() {
  var nome   = (document.getElementById('tc-nome-imp')||{}).value.trim();
  var codice = ((document.getElementById('tc-codice-imp')||{}).value||'').trim().toUpperCase();
  var oraIn  = (document.getElementById('tc-ora-in-imp')||{}).value || '08:00';
  var oraFi  = (document.getElementById('tc-ora-fi-imp')||{}).value || '16:00';
  var emoji  = (document.getElementById('tc-emoji-imp')||{}).value.trim() || '⏰';
  var col    = (document.getElementById('tc-col-sel-imp')||{}).value || 'mattina';
  if(!nome) { toast('Inserisci un nome','err'); return; }
  if(!codice || codice.length < 2) { toast('Inserisci un codice (min 2 car.)','err'); return; }
  var TC = lsG('ct_turni_custom', []);
  if(TC.find(function(x){ return x.codice === codice; })) { toast('Codice già usato','err'); return; }
  TC.push({id:Date.now(),nome:nome,codice:codice,oraIn:oraIn,oraFi:oraFi,emoji:emoji,col:col});
  lsS('ct_turni_custom', TC);
  ['tc-nome-imp','tc-codice-imp','tc-emoji-imp'].forEach(function(id){ var el=document.getElementById(id); if(el) el.value=''; });
  var oi = document.getElementById('tc-ora-in-imp'); if(oi) oi.value='08:00';
  var of = document.getElementById('tc-ora-fi-imp'); if(of) of.value='16:00';
  var oi_lbl = document.getElementById('tc-ora-in-imp-lbl'); if(oi_lbl) oi_lbl.textContent='08:00';
  var of_lbl = document.getElementById('tc-ora-fi-imp-lbl'); if(of_lbl) of_lbl.textContent='16:00';
  renderTurniCustomImp();
  _aggiungiOpzioniCustomAlSelect();
  toast('✅ Turno personalizzato aggiunto','ok');
}

// -- Helper: priorità todo (bottoni in-app) --
function setTdPrio(val, btn) {
  var inp = document.getElementById('td-prio');
  if(inp) inp.value = val;
  document.querySelectorAll('#m-todo .tipo-rep-btn').forEach(function(b){ b.classList.remove('sel'); });
  if(btn) btn.classList.add('sel');
}

// -- Helper: avviso agenda (bottoni in-app) --
function setAgNotif(val, btn) {
  var inp = document.getElementById('ag-notif');
  if(inp) inp.value = String(val);
  document.querySelectorAll('#m-agenda .tipo-rep-btn').forEach(function(b){ b.classList.remove('sel'); });
  if(btn) btn.classList.add('sel');
}

// -- Reset m-todo quando si apre --
var _origOpenM_todo = null; // gestito in openM

function aggiornaStatoReparto(){
  var me = lsG('ct_me', null);
  var info = document.getElementById('stato-reparto-info');
  var btnU = document.getElementById('btn-unisciti-reparto');
  var btnS = document.getElementById('btn-scollegati-reparto');
  var btnT = document.getElementById('btn-trasferimento');
  if(!me || !info) return;
  var rep = me.reparto || '';
  if(_isPrivato(rep)){
    info.innerHTML = '👤 Sei in <strong>Modalità Personale</strong>. I tuoi turni sono privati.';
    if(btnU){ btnU.style.display='inline-flex'; }
    if(btnS){ btnS.style.display='none'; }
    if(btnT){ btnT.style.display='none'; }
  } else {
    info.innerHTML = '🏠 Sei nel reparto: <strong style="color:var(--blue)">' + rep + '</strong>';
    if(btnU){ btnU.style.display='none'; }
    if(btnS){ btnS.style.display='inline-flex'; }
    if(btnT){ btnT.style.display='inline-flex'; }
  }
}
function apriTrasferimento(){
  // Il form trasferimento è ora dentro Opzioni Avanzate — apri quel pannello
  var sec = document.getElementById('sec-opz-avanzate');
  var arr = document.getElementById('arr-opz-avanzate');
  if(sec && !sec.classList.contains('open')){
    sec.classList.add('open');
    if(arr) arr.style.transform = 'rotate(90deg)';
  }
  if(sec) sec.scrollIntoView({behavior:'smooth', block:'nearest'});
}
function chiudiTrasferimento(){
  // stub — il form è sempre visibile dentro Opzioni Avanzate
}
function resetTurniUtente(){
  var me = lsG('ct_me', null);
  if(!me){ toast('Sessione non trovata','err'); return; }
  ctConfirm('Eliminare TUTTI i tuoi turni?', {title:'Reset Turni', ico:'🗑️', ok:'Elimina', danger:true}).then(function(ok){
    if(!ok) return;
    var uid = me.uid || me.id;
    var myPid = parseInt(localStorage.getItem('ct_my_pid')||'0');
    // Rimuovi da localStorage
    var T = lsG('ct_t', []).filter(function(t){
      return !(t.pid == myPid || t.pid === uid || (me.uid && t.uid === me.uid));
    });
    lsS('ct_t', T);
    // Rimuovi da Firebase con writeBatch
    if(window.FirebaseModule) {
      window.FirebaseModule.deleteTurniUtente(uid, myPid).then(function(){
        toast('Tutti i tuoi turni eliminati','ok');
        renderTurni(); renderOggi(); stats(); aggiornaWidget();
        if(typeof renderCal === 'function') renderCal();
      }).catch(function(e){ toast('Errore: '+e.message,'err'); });
    } else {
      toast('Tutti i tuoi turni eliminati (locale)','ok');
      renderTurni(); renderOggi(); stats(); aggiornaWidget();
    }
  });
}

// -- Reset Totale Dati: elimina tutti i turni dalla collezione Firestore --
function resetTotaleFirestore(){
  var me = lsG('ct_me', null);
  if(!me){ toast('Sessione non trovata','err'); return; }
  ctConfirm('Eliminare TUTTI i turni del reparto da Firestore?<br><small>Il tuo profilo NON verrà eliminato.</small>', {title:'Reset Totale', ico:'⚠️', ok:'Elimina tutto', danger:true}).then(function(ok){
    if(!ok) return;
    var rep = (me.reparto||'').toLowerCase().replace(/\s+/g,'_');
    var isPrivato = !rep || rep.startsWith('privato_');
    // Pulisci localStorage turni
    lsS('ct_t', []);
    if(typeof renderTurni==='function') renderTurni();
    if(typeof renderOggi==='function') renderOggi();
    if(typeof stats==='function') stats();
    if(typeof aggiornaWidget==='function') aggiornaWidget();
    if(!window._fbGetDocs || !window._fbCollection || !window._fbDeleteDoc || !window._fbDoc || !window._fbDb || isPrivato){
      toast('Turni eliminati (locale)', 'ok');
      return;
    }
    toast('Eliminazione turni in corso...', 'ok');
    (async function(){
      try {
        // Elimina SOLO i turni — mai il profilo utente
        var snap = await window._fbGetDocs(window._fbCollection(window._fbDb, 'reparti', rep, 'turni'));
        var dels = [];
        snap.forEach(function(d){ dels.push(window._fbDeleteDoc(window._fbDoc(window._fbDb, 'reparti', rep, 'turni', d.id))); });
        await Promise.all(dels);
        // Ripristina il profilo utente nel reparto corrente (per sicurezza)
        if(me.uid && window.FirebaseModule) {
          window.FirebaseModule.saveUserProfile(me.uid, me, rep).catch(function(){});
        }
        toast('🗑 Tutti i turni eliminati da Firestore', 'ok');
        setTimeout(function(){ location.reload(); }, 1200);
      } catch(e) {
        console.warn('resetTotaleFirestore:', e.message);
        toast('Errore: ' + e.message, 'err');
      }
    })();
  });
}

// -- Apri selezione reparto iniziale (Trasferimento) --
function apriSelezioneReparto(){
  // Porta l'utente alla sezione impostazioni > stato reparto e apre il form trasferimento
  vaiBN('imp', 4);
  setTimeout(function(){
    var secRep = document.getElementById('sec-stato-reparto');
    if(secRep) secRep.scrollIntoView({behavior:'smooth', block:'center'});
    apriTrasferimento();
  }, 200);
}

function apriUnitiReparto(){
  var f = document.getElementById('uniti-reparto-form');
  if(f){
    f.style.display = 'block';
    setTimeout(function(){ f.scrollIntoView({behavior:'smooth', block:'nearest'}); }, 50);
  }
  var btnU = document.getElementById('btn-unisciti-reparto');
  if(btnU) btnU.style.display = 'none';
}

function chiudiUnitiReparto(){
  var f = document.getElementById('uniti-reparto-form');
  if(f) f.style.display='none';
  aggiornaStatoReparto();
}

function aggiornaUnitiId(){
  var t = (document.getElementById('uniti-tipo')||{}).value||'';
  var s = (document.getElementById('uniti-spec')||{}).value||'';
  var c = ((document.getElementById('uniti-sede')||{}).value||'').trim().toLowerCase().replace(/\s+/g,'_');
  var id = [t,s,c].filter(Boolean).join('_');
  var prev = document.getElementById('uniti-reparto-preview');
  if(prev) prev.textContent = id || '—';
  // Feedback visivo: controlla se il reparto esiste
  var hint = document.getElementById('uniti-reparto-hint');
  if(!hint || !id || !window.FirebaseModule) return;
  clearTimeout(window._unitiHintTimer);
  window._unitiHintTimer = setTimeout(async function(){
    try {
      var existing = await window.FirebaseModule.getUsersByReparto(id);
      if(existing.length > 0){
        var cmd = existing.find(function(u){ return (u.ruolo==='comandante'||u.ruolo==='vice') && (u.stato==='approved'||u.stato==='approvato'); });
        hint.innerHTML = '✅ Reparto trovato. Potrai unirti dopo l\'approvazione del Comandante' + (cmd ? ' (<strong>'+(cmd.grado||'')+' '+cmd.nome+' '+cmd.cognome+'</strong>)' : '') + '.';
        hint.style.background = 'rgba(6,214,160,.08)';
        hint.style.borderColor = 'rgba(6,214,160,.3)';
        hint.style.color = 'var(--green)';
      } else {
        hint.innerHTML = '🚀 Nuovo reparto: sarai il primo iscritto e diventerai automaticamente <strong>Comandante</strong>.';
        hint.style.background = 'rgba(41,121,255,.07)';
        hint.style.borderColor = 'rgba(41,121,255,.2)';
        hint.style.color = 'var(--blue)';
      }
      hint.style.display = 'block';
    } catch(e){ hint.style.display = 'none'; }
  }, 600);
}

async function confermaUnitiReparto(){
  var t = (document.getElementById('uniti-tipo')||{}).value||'';
  var s = (document.getElementById('uniti-spec')||{}).value||'';
  var c = ((document.getElementById('uniti-sede')||{}).value||'').trim().toLowerCase().replace(/\s+/g,'_');
  var id = [t,s,c].filter(Boolean).join('_');
  if(!id){ toast('Compila tutti i campi reparto','err'); return; }
  var me = lsG('ct_me', null);
  if(!me){ toast('Sessione non trovata','err'); return; }
  var vecchioRep = me.reparto || '';

  // Logica pioniere: controlla se il reparto esiste già con un Comandante
  var isPioniere = false;
  if(window.FirebaseModule) {
    try {
      var esistenti = await window.FirebaseModule.getUsersByReparto(id);
      var haCmd = esistenti.some(function(u){
        return u.ruolo === 'comandante' && (u.stato === 'approved' || u.stato === 'approvato');
      });
      isPioniere = (esistenti.length === 0 || !haCmd);
    } catch(e) { isPioniere = true; }
  } else { isPioniere = true; }

  me.reparto = id;
  me.ruolo = isPioniere ? 'comandante' : 'addetto';
  me.stato = isPioniere ? 'approved' : 'pending';
  lsS('ct_me', me);

  // Pulisci dati vecchio reparto
  lsS('ct_p', []);
  lsS('ct_t', []);
  localStorage.removeItem('ct_my_pid');

  if(window.FirebaseModule){
    try {
      await window.FirebaseModule.saveUserProfile(me.uid || me.id, me, id);
      if(vecchioRep && vecchioRep !== id){
        await window.FirebaseModule.migraTurniPersonali(vecchioRep, id, me.uid || me.id);
      }
      if(isPioniere){
        try { await window.FirebaseModule.loadReparto(id); } catch(e){}
      }
    } catch(e){ toast('Errore Firebase: '+e.message,'err'); return; }
  }

  chiudiUnitiReparto();
  aggiornaStatoReparto();
  if(isPioniere){
    toast('Sei il primo del reparto "'+id.replace(/_/g,' ')+'". Sei il Comandante!','ok');
    if(typeof aggUI==='function') aggUI();
    if(typeof renderDash==='function') renderDash();
    if(typeof vaiBN==='function') vaiBN('dash',0);
  } else {
    toast('Richiesta inviata. In attesa di approvazione.','ok');
    _showPendingScreen(me);
  }
}

function scollegaReparto(){
  var me = lsG('ct_me', null);
  if(!me) return;
  var rep = me.reparto || '';
  if(_isPrivato(rep)){ toast('Sei già in modalità personale','ok'); return; }
  ctConfirm('Vuoi davvero uscire dal reparto "<strong>'+rep+'</strong>"?<br><small>I tuoi turni di servizio futuri verranno rimossi. Le ferie rimarranno.</small>', {title:'Esci dal Reparto', ico:'⚠️', ok:'Esci', danger:true}).then(function(ok){
    if(!ok) return;
    var uid = me.uid || me.id;
    var vecchioRep = rep;
    me.reparto = 'privato_' + uid;
    me.ruolo = 'addetto';
    me.stato = 'approved';
    lsS('ct_me', me);
    lsS('ct_p', []);
    lsS('ct_t', []);
    localStorage.removeItem('ct_my_pid');
    if(window.FirebaseModule){
      window.FirebaseModule.eliminaTurniServizioReparto(vecchioRep, uid).then(function(){
        window.FirebaseModule.migraTurniPersonali(vecchioRep, 'privato_'+uid, uid).then(function(){
          window.FirebaseModule.savePersonale();
          toast('Scollegato dal reparto. Ora sei in modalità personale.','ok');
          aggiornaStatoReparto();
          if(typeof aggUI==='function') aggUI();
          if(typeof renderDash==='function') renderDash();
        });
      }).catch(function(e){ toast('Errore: '+e.message,'err'); });
    } else {
      toast('Scollegato.','ok');
      aggiornaStatoReparto();
      if(typeof renderDash==='function') renderDash();
    }
  });
}

// ---- GESTIONE COMANDO ----
function _renderStatoComando(){
  var me = lsG('ct_me', null);
  var sec = document.getElementById('sec-stato-comando');
  if(!sec || !me) return;
  var isCom = me.ruolo === 'comandante';
  var isVice = me.ruolo === 'vice';
  if(!isCom && !isVice){ sec.style.display='none'; return; }
  sec.style.display='block';
  var info = document.getElementById('stato-comando-info');
  if(info) info.innerHTML = isCom ? '👑 Sei il <strong>Comandante</strong> del reparto.' : '⭐ Sei il <strong>Vice Comandante</strong> del reparto.';
  var btnPassa = document.getElementById('btn-passa-comando');
  var btnPromuovi = document.getElementById('btn-promuovi-vice');
  var btnDegrada = document.getElementById('btn-degrada-vice');
  if(btnPassa) btnPassa.style.display = isCom ? 'inline-flex' : 'none';
  if(btnPromuovi) btnPromuovi.style.display = isCom ? 'inline-flex' : 'none';
  // Mostra "Rimuovi Vice" solo se esiste già un vice
  var U = lsG('ct_users', []);
  if(!U.length) U = lsG('ct_u', []);
  var hasVice = U.some(function(u){ return u.ruolo==='vice' && u.stato==='approved'; });
  var nVice = U.filter(function(u){ return u.ruolo==='vice' && u.stato==='approved'; }).length;
  if(btnDegrada) btnDegrada.style.display = (isCom && hasVice) ? 'inline-flex' : 'none';
  if(btnDegrada && nVice > 1) btnDegrada.textContent = 'Rimuovi Vice (' + nVice + ')';
}

function _popolaSelectMembri(selId, escludiRuoli){
  var sel = document.getElementById(selId);
  if(!sel) return;
  var me = lsG('ct_me', null);
  var myRep = (me && me.reparto) ? me.reparto.toLowerCase() : '';
  // Usa ct_users (Firebase) come fonte principale, ct_u come fallback
  var rawU = lsG('ct_users', []);
  if(!rawU.length) rawU = lsG('ct_u', []);
  var U = rawU.filter(function(u){
    if(u.stato !== 'approved') return false;
    if(me && (u.uid||u.id) === (me.uid||me.id)) return false;
    if(escludiRuoli && escludiRuoli.indexOf(u.ruolo) !== -1) return false;
    // Filtra per reparto se disponibile
    if(myRep && u.reparto && u.reparto.toLowerCase() !== myRep) return false;
    return true;
  });
  sel.innerHTML = '<option value="">-- Seleziona membro --</option>';
  U.forEach(function(u){
    var opt = document.createElement('option');
    opt.value = u.uid || u.id;
    var nomeDisplay = ((u.cognome||'') + ' ' + (u.nome||'')).trim() || u.nome || u.email || '';
    opt.textContent = nomeDisplay + (u.grado ? ' (' + u.grado + ')' : '');
    sel.appendChild(opt);
  });
}

function apriPassaComando(){
  _popolaSelectMembri('sel-nuovo-comandante', ['comandante']);
  document.getElementById('form-passa-comando').style.display='block';
  document.getElementById('form-promuovi-vice').style.display='none';
}

function apriPromuoviVice(){
  _popolaSelectMembri('sel-nuovo-vice', ['comandante','vice']);
  document.getElementById('form-promuovi-vice').style.display='block';
  document.getElementById('form-passa-comando').style.display='none';
}

function confermaPassaComando(){
  var uid = document.getElementById('sel-nuovo-comandante').value;
  if(!uid){ toast('Seleziona un membro','err'); return; }
  ctConfirm('Sei sicuro di voler trasferire il comando?<br><small>Diventerai un Addetto.</small>', {title:'Passa il Comando', ico:'🗑️', ok:'Trasferisci', danger:true}).then(function(ok){
    if(!ok) return;
    AuthModule._cambiaRuolo(uid, 'comandante').then(function(){
      var me = lsG('ct_me', null);
      if(me){ me.ruolo='addetto'; lsS('ct_me',me); }
      document.getElementById('form-passa-comando').style.display='none';
      toast('Comando trasferito','ok');
      _renderStatoComando();
      if(typeof aggUI==='function') aggUI();
    }).catch(function(e){ toast('Errore: '+e.message,'err'); });
  });
}

function confermaPromuoviVice(){
  var uid = document.getElementById('sel-nuovo-vice').value;
  if(!uid){ toast('Seleziona un membro','err'); return; }
  AuthModule._cambiaRuolo(uid, 'vice').then(function(){
    document.getElementById('form-promuovi-vice').style.display='none';
    toast('Membro promosso a Vice Comandante','ok');
    _renderStatoComando();
  }).catch(function(e){ toast('Errore: '+e.message,'err'); });
}

function degradaVice(){
  var U = lsG('ct_users', []);
  if(!U.length) U = lsG('ct_u', []);
  // Multi-vice: mostra lista di tutti i vice per scegliere quale degradare
  var viceList = U.filter(function(u){ return u.ruolo==='vice' && u.stato==='approved'; });
  if(!viceList.length){ toast('Nessun Vice trovato','err'); return; }
  if(viceList.length === 1) {
    var vice = viceList[0];
    ctConfirm('Rimuovere il ruolo di Vice Comandante a <strong>'+(vice.nome||'')+' '+(vice.cognome||'')+'</strong>?', {title:'Rimuovi Vice', ico:'⚠️', ok:'Rimuovi', danger:true}).then(function(ok){
      if(!ok) return;
      var uid = vice.uid || vice.id;
      AuthModule._cambiaRuolo(uid, 'addetto').then(function(){
        toast('Vice rimosso','ok');
        _renderStatoComando();
      }).catch(function(e){ toast('Errore: '+e.message,'err'); });
    });
  } else {
    // Più vice — mostra selezione
    var opts = viceList.map(function(v){
      return '<option value="'+(v.uid||v.id)+'">'+(v.grado||'')+' '+(v.nome||'')+' '+(v.cognome||'')+'</option>';
    }).join('');
    var html = '<div id="m-degrada-vice" style="position:fixed;inset:0;z-index:200000;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center">'+
      '<div style="background:var(--card);border-radius:20px;padding:20px;max-width:320px;width:90%">'+
      '<div style="font-size:15px;font-weight:800;margin-bottom:14px">Rimuovi Vice Comandante</div>'+
      '<select id="sel-degrada-vice" class="fc" style="margin-bottom:14px">'+opts+'</select>'+
      '<div style="display:flex;gap:10px">'+
      '<button class="btn btn-g btn-sm" style="flex:1" onclick="document.getElementById(\'m-degrada-vice\').remove()">Annulla</button>'+
      '<button class="btn btn-d btn-sm" style="flex:1" onclick="(function(){var uid=document.getElementById(\'sel-degrada-vice\').value;document.getElementById(\'m-degrada-vice\').remove();AuthModule._cambiaRuolo(uid,\'addetto\').then(function(){toast(\'Vice rimosso\',\'ok\');_renderStatoComando();});})()">Rimuovi</button>'+
      '</div></div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
  }
}

// ════════════════════════════════════════════════════════════════
// MENU COMANDO — gestione personale e ufficio (Comandante/Vice)
// ════════════════════════════════════════════════════════════════
function _isComandoUI(){
  var me = lsG('ct_me', null);
  return !!(me && (me.ruolo === 'comandante' || me.ruolo === 'vice' || me.ruolo === 'superadmin' || me.id === 1));
}
function _isComandanteUI(){
  var me = lsG('ct_me', null);
  return !!(me && (me.ruolo === 'comandante' || me.ruolo === 'superadmin' || me.id === 1));
}
// Editor degli AVVISI del Comandante (Bacheca + hero in Agenda):
// Comandante, Vice e Super amministratore possono pubblicare, modificare
// ed eliminare. Gli Addetti (utenze normali) possono SOLO leggere l'avviso
// e confermarne la lettura: per loro i pulsanti Modifica/Elimina non
// vengono nemmeno generati (controllo applicato anche in fase di azione).
function _isAvvisiEditor(){
  var me = lsG('ct_me', null);
  /* §57 — il Superadmin (UID-locked) può sempre modificare la bacheca,
     qualunque sia il ruolo del suo profilo di reparto. */
  try {
    var sess = lsG('ct_session', null) || {};
    var uid = String(sess.userId || (me && me.uid) || '');
    if(uid === '37YGzwsnLMRbsNEhi5sgzVP5Ixx1') return true;
  } catch(e){}
  return !!(me && (me.ruolo === 'comandante' || me.ruolo === 'vice' || me.ruolo === 'superadmin' || me.id === 1));
}
// Uid dell'utente corrente — chiave delle conferme di lettura
function _meAvvisiUid(){
  var me = lsG('ct_me', null) || {};
  return String(me.uid || me.id || '');
}

// Stato richieste: cache locale + flag caricamento
window._richieste = [];
window._richLoaded = false;

function _richSave(arr){
  window._richieste = arr || [];
  lsS('ct_rich', window._richieste);
}
function _richLoad(){
  try { window._richieste = lsG('ct_rich', []) || []; } catch(e){ window._richieste = []; }
  return window._richieste;
}

// Richieste "aperte" per badge
function _countRichiesteAperte(tipo){
  _richLoad();
  var t = tipo || 'cambio_turno';
  return window._richieste.filter(function(r){
    if((r.tipo||'cambio_turno') !== t) return false;
    return r.stato === 'attesa_collega' || r.stato === 'attesa_comando' || r.stato === 'nuova';
  }).length;
}

function _aggiornaBadgeComando(){
  var badge = document.getElementById('badge-comando-aperte');
  var n = _countRichiesteAperte('cambio_turno');
  if(badge){
    if(n > 0){ badge.style.display = 'inline-block'; badge.textContent = n > 99 ? '99+' : String(n); }
    else { badge.style.display = 'none'; badge.textContent = '0'; }
  }
  // Aggiorna anche la lista "le mie richieste" (lato militare, calendario)
  if(typeof _renderMieRichieste === 'function') _renderMieRichieste();
}

function _nomeUtente(uidOrObj, fallback){
  if(typeof uidOrObj === 'object' && uidOrObj) return ((uidOrObj.nome||'')+' '+(uidOrObj.cognome||'')).trim() || uidOrObj.nome || uidOrObj.email || fallback || '';
  var uid = uidOrObj;
  if(!uid) return fallback || '';
  var U = lsG('ct_users', []); if(!U.length) U = lsG('ct_u', []);
  var u = U.find(function(x){ return String(x.uid)===String(uid) || String(x.id)===String(uid); });
  if(u) return ((u.cognome||'')+' '+(u.nome||'')).trim() || u.nome || uid;
  return fallback || uid;
}

function _ruoloCanVedereComando(){
  return _isComandoUI();
}

// Rendering pagina Comando
function renderComando(){
  var wrap = document.getElementById('pg-comando-wrap');
  if(!wrap) return;
  if(!_ruoloCanVedereComando()){
    wrap.innerHTML = '<div style="padding:20px;color:var(--txt2);text-align:center">🔒 Accesso riservato a Comandante e Vice.</div>';
    return;
  }
  _richLoad();
  var nRichieste = _countRichiesteAperte('cambio_turno');
  var html = '';

  // Banner delega (Blocco extra 11)
  var delega = lsG('ct_delega', null);
  if(delega && delega.attiva){
    html += '<div style="background:rgba(212,175,55,.1);border:1px solid var(--gold);border-radius:14px;padding:12px 14px;margin-bottom:16px">'
      + '<div style="font-size:12px;font-weight:800;color:var(--gold)">👑 Delega comando attiva</div>'
      + '<div style="font-size:12px;color:var(--txt2);margin-top:4px">Comando retto da <strong>'+ _nomeUtente(delega.aUid, 'Vice') +'</strong>'
      + (delega.al ? ' fino al ' + fmtD(delega.al) : '')
      + '.</div></div>';
  }

  // Sezione Richieste cambio turno
  html += '<div class="m3-list-group-title">🔁 Richieste cambio turno</div>';
  html += '<div class="m3-list-group">'
    + '<div class="m3-row" style="padding:12px 14px">'
    + '<div style="font-size:13px;color:var(--txt2)">'
    + (nRichieste > 0
        ? 'Ci sono <strong style="color:var(--red)">'+nRichieste+'</strong> richiesta/e in attesa da valutare.'
        : 'Nessuna richiesta di cambio turno in attesa.')
    + '</div></div>'
    + (nRichieste > 0 ? '<div id="pg-cmd-richieste-lista"></div>' : '')
    + '</div>';

  // Compiti assegnati (Blocco 3)
  html += '<div class="m3-list-group-title">✅ Compiti e appuntamenti</div>';
  html += '<div class="m3-list-group">'
    + '<div class="m3-row tap" onclick="openM(\'m-todo\')">'
    + '<div class="m3-row-ico" style="background:rgba(66,133,244,.12)">🔟</div>'
    + '<div class="m3-row-body"><div class="m3-row-title">Assegna un compito</div><div class="m3-row-sub">Promemoria con scadenza per uno o pi&ugrave; militari</div></div>'
    + '<div class="m3-row-right">›</div></div>'
    + '<div class="m3-row tap" onclick="openM(\'m-agenda\')">'
    + '<div class="m3-row-ico" style="background:rgba(212,175,55,.12)">📑</div>'
    + '<div class="m3-row-body"><div class="m3-row-title">Assegna un appuntamento</div><div class="m3-row-sub">Fissa un impegno per il reparto</div></div>'
    + '<div class="m3-row-right">›</div></div>'
    + '</div>';
  html += '<div id="pg-cmd-compiti-lista" class="m3-list-group" style="margin-top:8px"></div>';

  // Bacheca avvisi del Comando (Blocco 4)
  html += '<div class="m3-list-group-title">📣 Bacheca</div>';
  html += '<div class="m3-list-group">'
    + '<div class="m3-row tap" onclick="apriBacheca()">'
    + '<div class="m3-row-ico" style="background:rgba(212,175,55,.12)">📣</div>'
    + '<div class="m3-row-body"><div class="m3-row-title">Nuovo avviso</div><div class="m3-row-sub">Pubblica un avviso per tutto il reparto</div></div>'
    + '<div class="m3-row-right">›</div></div>'
    + '<div id="pg-cmd-bacheca-lista"></div>'
    + '</div>';

  // Situazione e statistiche (Blocco 5/12)
  html += '<div class="m3-list-group-title">📊 Situazione e statistiche</div>';
  html += '<div class="m3-list-group"><div class="m3-row" style="padding:12px 14px">'
    + '<div id="pg-cmd-situazione" style="width:100%;font-size:13px;color:var(--txt2)">Copertura dei prossimi 7 giorni in aggiornamento...</div>'
    + '</div></div>';

  // Gestione turni + trasferimento militare — spostati da Impostazioni (solo Comando)
  html += _cmdGestioneTurniHtml();
  html += _cmdTrasferimentoHtml();

  // Link esistenti: membri
  html += '<div class="m3-list-group-title">👥 Personale</div>';
  html += '<div class="m3-list-group">'
    + '<div class="m3-row tap" onclick="window._persFrom=\'comando\';vaiBN(\'pers\',0)">'
    + '<div class="m3-row-ico" style="background:rgba(0,200,83,.12)">👥</div>'
    + '<div class="m3-row-body"><div class="m3-row-title">Gestisci Personale</div><div class="m3-row-sub">Visualizza e gestisci il personale del reparto</div></div>'
    + '<div class="m3-row-right">›</div></div>'
    + '<div class="m3-row tap" onclick="vaiBN(\'membri\',0)">'
    + '<div class="m3-row-ico" style="background:rgba(200,16,46,.12)">👥</div>'
    + '<div class="m3-row-body"><div class="m3-row-title">Approvazione Militari</div><div class="m3-row-sub">Approva o rifiuta le richieste di accesso</div></div>'
    + '<div class="m3-row-right">›</div></div>'
    + '</div>';

  wrap.innerHTML = html;
  _aggiornaBadgeComando();
  if(document.getElementById('pg-cmd-richieste-lista')) _renderRichiesteComando();
  if(document.getElementById('pg-cmd-compiti-lista')) _renderCompitiComando();
  if(document.getElementById('pg-cmd-bacheca-lista')) _renderBachecaComando();
  if(document.getElementById('pg-cmd-situazione')) _renderSituazioneComando();
  if(document.getElementById('trasf-militare')) _renderTrasfMilitari();
}

function _renderRichiesteComando(){
  var el = document.getElementById('pg-cmd-richieste-lista');
  if(!el) return;
  var aperte = window._richieste.filter(function(r){ return r.stato==='attesa_collega' || r.stato==='attesa_comando' || r.stato==='nuova'; });
  aperte.sort(function(a,b){ return (b.creataIl||0) - (a.creataIl||0); });
  var html = aperte.map(function(r){
    var rich = _nomeUtente(r.richiedenteUid, r.richiedenteNome||'Richiedente');
    var verso = _nomeUtente(r.versoUid, r.versoNome||'Collega');
    var stLbl = r.stato==='attesa_comando' ? '<span style="color:var(--gold)">attesa comando</span>'
              : r.stato==='attesa_collega' ? '<span style="color:var(--blue)">attesa collega</span>'
              : '<span style="color:var(--txt2)">nuova</span>';
    var mio = r.mioTurno || {};
    var suo = r.versoTurno || {};
    return '<div style="padding:12px 14px;border-top:1px solid var(--border);border-bottom:1px solid var(--border);margin-bottom:8px">'
      + '<div style="font-size:13px;font-weight:700">'+rich+' ⇆ '+verso+'</div>'
      + '<div style="font-size:12px;color:var(--txt2);margin-top:4px">'
      + (mio.tipo||'--') + ' ' + (fmtD(mio.data)||'') + (mio.codice ? ' ('+mio.codice+')' : '')
      + ' ↔ '
      + (suo.tipo||'--') + ' ' + (fmtD(suo.data)||'') + (suo.codice ? ' ('+suo.codice+')' : '')
      + '</div>'
      + '<div style="font-size:11px;color:var(--txt3);margin-top:3px">Stato: '+stLbl+(r.confermatoVoce ? ' · <span style="color:var(--blue);font-weight:700">collega sentito a voce</span>' : '')+'</div>'
      + (r.stato==='attesa_collega'
          ? '<div style="display:flex;gap:8px;margin-top:8px">'
            + '<button class="btn btn-p btn-sm" style="flex:1;font-size:11px" onclick="fsmCambioTurno(\''+r.id+'\',\'collega_accetta\')">✓ Accetta (come collega)</button>'
            + '<button class="btn btn-sm" style="flex:1;font-size:11px;background:rgba(200,16,46,.1);color:var(--red);border-color:rgba(200,16,46,.3)" onclick="fsmCambioTurno(\''+r.id+'\',\'collega_rifiuta\')">✕ Rifiuta</button>'
            + '</div>'
          : '')
      + (r.stato==='attesa_comando'
          ? '<div style="display:flex;gap:8px;margin-top:6px">'
            + '<button class="btn btn-g btn-sm" style="flex:1;font-size:11px" onclick="fsmCambioTurno(\''+r.id+'\',\'comando_approva\')">👑 Approva (comando)</button>'
            + '<button class="btn btn-sm" style="flex:1;font-size:11px;background:rgba(200,16,46,.1);color:var(--red);border-color:rgba(200,16,46,.3)" onclick="fsmCambioTurno(\''+r.id+'\',\'comando_rifiuta\')">✕ Rifiuta</button>'
            + '</div>'
          : '')
      + '</div>';
  }).join('');
  el.innerHTML = html || '<div style="padding:10px;color:var(--txt3);font-size:12px">Nessuna richiesta aperta</div>';
}

// Lista compiti/appuntamenti assegnati (Blocco 3) nella pagina Comando
function _renderCompitiComando(){
  var el = document.getElementById('pg-cmd-compiti-lista');
  if(!el) return;
  var oggi = _oggi();
  var TD = lsG('ct_td_condivisi', []).filter(function(t){ return t.assegnatoA && t.assegnatoA.length; });
  var AG = lsG('ct_ag_condivisa', []).filter(function(a){ return a.assegnatoA && a.assegnatoA.length; });
  TD.sort(function(a,b){
    var fa = (a.stato==='fatto' || a.done) ? 1 : 0;
    var fb = (b.stato==='fatto' || b.done) ? 1 : 0;
    if(fa !== fb) return fa - fb;
    return String(a.data||'9999-99-99').localeCompare(String(b.data||'9999-99-99'));
  });
  AG.sort(function(a,b){ return String(a.data||'').localeCompare(String(b.data||'')); });

  var html = TD.map(function(t){
    var destinatari = t.assegnatoNomi ? ctEsc(t.assegnatoNomi.join(', ')) : '';
    var scad = t.data ? '📅 ' + String(t.data).split('-').reverse().join('/') : '';
    var fatto = (t.stato==='fatto' || t.done);
    var badge = fatto
      ? '<span style="font-size:9px;font-weight:800;color:var(--green);background:rgba(6,214,160,.16);border-radius:6px;padding:2px 6px">✓ Fatto'+(t.fattoDa?' da '+ctEsc(t.fattoDa):'')+'</span>'
      : '<span style="font-size:9px;font-weight:800;color:var(--gold);background:rgba(212,175,55,.16);border-radius:6px;padding:2px 6px">📥 Da fare</span>';
    return '<div class="m3-row" style="padding:11px 14px;align-items:flex-start">'
      + '<div class="m3-row-ico" style="background:rgba(66,133,244,.12)">🔟</div>'
      + '<div class="m3-row-body"><div class="m3-row-title">'+ctEsc(t.tit)+'</div>'
      + '<div class="m3-row-sub">👥 '+destinatari+(scad?' &middot; '+scad:'')+'</div>'
      + '<div style="margin-top:5px;display:flex;gap:5px;align-items:center;flex-wrap:wrap">'+badge
      + '<button class="btn btn-sm btn-g" style="font-size:10px;padding:3px 8px" onclick="toggleTodoCondiviso('+t.id+')">'+(fatto?'Riapri':'Segna fatto')+'</button>'
      + '</div></div></div>';
  }).join('');

  html += AG.map(function(a){
    var destinatari = a.assegnatoNomi ? ctEsc(a.assegnatoNomi.join(', ')) : '';
    var quando = String(a.data).split('-').reverse().join('/') + (a.ora ? ' 🕐 ' + a.ora : '');
    var passato = String(a.data) < oggi;
    return '<div class="m3-row" style="padding:11px 14px;align-items:flex-start'+(passato?';opacity:.55':'')+'">'
      + '<div class="m3-row-ico" style="background:rgba(212,175,55,.12)">📑</div>'
      + '<div class="m3-row-body"><div class="m3-row-title">'+ctEsc(a.tit)+'</div>'
      + '<div class="m3-row-sub">👥 '+destinatari+' &middot; 📅 '+quando+(a.luogo?' &middot; 📍 '+ctEsc(a.luogo):'')+'</div>'
      + '</div></div>';
  }).join('');

  if(!html){
    el.style.display = 'none';
    el.innerHTML = '';
    return;
  }
  el.style.display = 'block';
  el.innerHTML = html;
}

// ════════════════════════════════════════════════════════════════
// GESTIONE TURNI in Menu Comando — carica Excel, orari preset, turni custom
// (spostate da Impostazioni: visibili solo a Comandante/Vice)
function _cmdGestioneTurniHtml(){
  var h = '<div class="m3-list-group-title">📅 Gestione turni</div>';
  h += '<div class="m3-list-group">'
    + '<div class="m3-row tap" onclick="document.getElementById(\'xi\').click()">'
    + '<div class="m3-row-ico" style="background:rgba(0,200,83,.12)">📊</div>'
    + '<div class="m3-row-body"><div class="m3-row-title">Carica turni da Excel</div><div class="m3-row-sub">Importa un file .xlsx con i turni del reparto</div></div>'
    + '<div class="m3-row-right">›</div></div>'
    + '<div class="m3-row tap" onclick="toggleImpSec(\'orari-body\',\'arr-orari\');renderOrariPreset();">'
    + '<div class="m3-row-ico" style="background:rgba(0,188,212,.12)">⏰</div>'
    + '<div class="m3-row-body"><div class="m3-row-title">Orari preset turni</div><div class="m3-row-sub">Personalizza gli orari di ogni tipo di turno</div></div>'
    + '<div class="m3-row-right" id="arr-orari">›</div></div>'
    + '<div id="orari-body" class="imp-sub"><div style="padding:14px;border-top:1px solid var(--border)">'
    + '<div style="font-size:11px;color:var(--txt2);margin-bottom:10px">⏰ Modifica gli orari preset per ogni tipo di turno e premi Salva.</div>'
    + '<div id="orari-preset-list"></div>'
    + '<div id="orari-ok" class="smsg" style="margin-top:8px">✓ Salvato!</div>'
    + '<button onclick="resetOrariPreset()" style="width:100%;padding:10px;border-radius:10px;background:rgba(200,16,46,.08);color:var(--red);border:1px solid rgba(200,16,46,.25);font-size:12px;font-weight:700;cursor:pointer;margin-top:8px">↻ Ripristina default</button>'
    + '</div></div>'
    + '<div class="m3-row tap" onclick="apriTurniCustom()">'
    + '<div class="m3-row-ico" style="background:rgba(255,159,67,.12)">📅</div>'
    + '<div class="m3-row-body"><div class="m3-row-title">Turni Personalizzati</div><div class="m3-row-sub">Crea e gestisci tipi di turno custom</div></div>'
    + '<div class="m3-row-right">›</div></div>'
    + '</div>';
  return h;
}
// TRASFERIMENTO MILITARE in Menu Comando — il Comandante sposta un dipendente
// (form spostato da Impostazioni > Opzioni Avanzate)
function _cmdTrasferimentoHtml(){
  var h = '<div class="m3-list-group-title">🚨 Trasferimento militare</div>';
  h += '<div class="m3-list-group">'
    + '<div style="padding:12px 14px;font-size:12px;color:var(--txt2);line-height:1.6">Seleziona il militare e la nuova struttura: al raggiungimento il Comandante del reparto destinatario ne curerà l\'approvazione.</div>'
    + '<div id="cmd-trasf" style="padding:0 14px 14px">'
    + '<div class="fg" style="margin-bottom:8px"><label>Militare</label>'
    + '<select class="fc" id="trasf-militare"><option value="">Caricamento...</option></select></div>'
    + '<div class="fg" style="margin-bottom:8px"><label>Tipo Struttura</label>'
    + '<div id="trasf-tipo-btns" style="display:flex;flex-wrap:wrap;gap:6px">'
    + '<button type="button" class="tipo-rep-btn" data-val="stazione" onclick="selTipoRep(\'trasf\',\'stazione\',this)">Stazione</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="nucleo" onclick="selTipoRep(\'trasf\',\'nucleo\',this)">Nucleo</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="compagnia" onclick="selTipoRep(\'trasf\',\'compagnia\',this)">Compagnia</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="distaccamento" onclick="selTipoRep(\'trasf\',\'distaccamento\',this)">Distaccamento</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="tenenza" onclick="selTipoRep(\'trasf\',\'tenenza\',this)">Tenenza</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="gruppo" onclick="selTipoRep(\'trasf\',\'gruppo\',this)">Gruppo</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="legione" onclick="selTipoRep(\'trasf\',\'legione\',this)">Legione</button>'
    + '</div><input type="hidden" id="trasf-tipo-struttura" value=""></div>'
    + '<div class="fg" style="margin-bottom:8px"><label>Specialità</label>'
    + '<div id="trasf-spec-btns" style="display:flex;flex-wrap:wrap;gap:6px">'
    + '<button type="button" class="tipo-rep-btn" data-val="territoriale" onclick="selSpecRep(\'trasf\',\'territoriale\',this)">Territoriale</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="forestale" onclick="selSpecRep(\'trasf\',\'forestale\',this)">Forestale</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="radiomobile" onclick="selSpecRep(\'trasf\',\'radiomobile\',this)">Radiomobile</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="norm" onclick="selSpecRep(\'trasf\',\'norm\',this)">N.O.R.M.</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="sis" onclick="selSpecRep(\'trasf\',\'sis\',this)">S.I.S.</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="ros" onclick="selSpecRep(\'trasf\',\'ros\',this)">R.O.S.</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="gis" onclick="selSpecRep(\'trasf\',\'gis\',this)">G.I.S.</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="noe" onclick="selSpecRep(\'trasf\',\'noe\',this)">N.O.E.</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="nas" onclick="selSpecRep(\'trasf\',\'nas\',this)">N.A.S.</button>'
    + '<button type="button" class="tipo-rep-btn" data-val="nit" onclick="selSpecRep(\'trasf\',\'nit\',this)">N.I.T.</button>'
    + '</div><input type="hidden" id="trasf-specialita" value=""></div>'
    + '<div class="fg" style="margin-bottom:8px"><label>Sede / Città</label><input type="text" class="fc" id="trasf-sede" placeholder="Es. Varazze" oninput="aggiornaTrasferimentoId()"></div>'
    + '<div style="margin-bottom:10px;padding:8px 12px;background:rgba(41,121,255,.07);border-radius:10px;border:1px solid rgba(41,121,255,.15)">'
    + '<div style="font-size:10px;font-weight:700;color:var(--txt2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Nuovo Reparto</div>'
    + '<div id="trasf-reparto-preview" style="font-size:13px;font-weight:700;color:var(--blue);font-family:monospace">—</div></div>'
    + '<button class="btn btn-p btn-sm" style="width:100%" onclick="comandoTrasferisciMilitare()">➔ Trasferisci militare</button>'
    + '</div></div>';
  return h;
}
// Militari trasferibili: membri approvati dello stesso reparto (escluso sé)
function _trasfMilitari(){
  var me = lsG('ct_me', null) || {};
  var myUid = String(me.uid || me.id || '');
  var repMe = String(me.reparto || '');
  var out = [], seen = {};
  (lsG('ct_users', []) || []).forEach(function(u){
    if(!u || !u.uid) return;
    if(u.stato && u.stato !== 'approved') return;
    if(u.ruolo === 'superadmin') return;
    if(String(u.uid) === myUid) return;
    if(repMe && u.reparto && String(u.reparto) !== repMe) return;
    var nome = ((u.nome || '') + ' ' + (u.cognome || '')).trim() || u.email || u.uid;
    seen[String(u.uid)] = true;
    out.push({ uid: String(u.uid), nome: nome });
  });
  (lsG('ct_p', []) || []).forEach(function(p){
    if(!p || !p.uid) return;
    if(String(p.uid) === myUid || seen[String(p.uid)]) return;
    if(repMe && p.reparto && String(p.reparto) !== repMe) return;
    var nome = ((p.grado ? p.grado + ' ' : '') + (p.nome || '') + ' ' + (p.cognome || '')).trim();
    seen[String(p.uid)] = true;
    out.push({ uid: String(p.uid), nome: nome || String(p.uid) });
  });
  out.sort(function(a, b){ return String(a.nome).localeCompare(String(b.nome)); });
  return out;
}
function _renderTrasfMilitari(){
  var sel = document.getElementById('trasf-militare');
  if(!sel) return;
  var list = _trasfMilitari();
  sel.innerHTML = list.length
    ? '<option value="">Seleziona un militare...</option>' + list.map(function(m){
        return '<option value="' + ctEsc(m.uid) + '">' + ctEsc(m.nome) + '</option>';
      }).join('')
    : '<option value="">Nessun militare collegato</option>';
}
async function comandoTrasferisciMilitare(){
  if(!_isComandanteUI()){ toast('Operazione riservata a Comandante e Super amministratore', 'err'); return; }
  var uid = String((document.getElementById('trasf-militare') || {}).value || '');
  var tipo = String((document.getElementById('trasf-tipo-struttura') || {}).value || '');
  var spec = String((document.getElementById('trasf-specialita') || {}).value || '');
  var sede = String((document.getElementById('trasf-sede') || {}).value || '').trim().toLowerCase().replace(/\s+/g, '_');
  if(!uid || !tipo || !spec || !sede){ toast('Seleziona il militare e compila tutti i dati del nuovo reparto', 'err'); return; }
  var nuovoReparto = [tipo, spec, sede].join('_');
  var me = lsG('ct_me', null) || {};
  var vecchioReparto = String(me.reparto || '');
  if(!window.FirebaseModule || typeof window.FirebaseModule.trasferisciUtenteReparto !== 'function'){
    toast('Firebase non è pronto: impossibile completare il trasferimento', 'err');
    return;
  }
  var militare = (lsG('ct_users', []) || []).find(function(u){ return String(u.uid || u.id) === uid; }) ||
    (lsG('ct_p', []) || []).find(function(p){ return String(p.uid) === uid; });
  var nome = _nomeUtente(militare || uid, uid);
  if(!await ctConfirm('Trasferire <strong>' + ctEsc(nome) + '</strong> nel reparto <strong>' + ctEsc(nuovoReparto.replace(/_/g, ' ')) + '</strong>?<br><small>Il militare sarà posto in attesa dell\'approvazione del Comando destinatario.</small>', {title:'Trasferimento militare', ico:'⚠️', ok:'Trasferisci'})) return;
  try {
    ctSpinner(true, 'Trasferimento del militare in corso...');
    await window.FirebaseModule.trasferisciUtenteReparto(uid, vecchioReparto, nuovoReparto);
    ctSpinner(false);
    toast('Militare trasferito e inviato al Comando del reparto destinatario', 'ok');
    renderComando();
  } catch(e) {
    ctSpinner(false);
    toast('Errore trasferimento: ' + (e.message || e), 'err');
  }
}
// BACHECA — avvisi del Comando per tutto il reparto (Blocco 4)
// collezione: reparti/{rep}/bacheca — documenti con tipo:'avviso'
// ════════════════════════════════════════════════════════════════
function _bachecaCarica(){ try { return lsG('ct_bacheca', []) || []; } catch(e){ return []; } }
function _bachecaSalvaCache(arr){ lsS('ct_bacheca', arr || []); }
// Avvisi attivi: esclude scaduti e documenti non 'avviso'; urgente in testa
function _bachecaAttivi(){
  var oggi = _oggi();
  return _bachecaCarica().filter(function(a){
    if(!a || a.tipo !== 'avviso') return false;
    if(a.scade && String(a.scade) < oggi) return false;
    return true;
  }).sort(function(a,b){
    var ua = a.urgente ? 0 : 1, ub = b.urgente ? 0 : 1;
    if(ua !== ub) return ua - ub;
    return String(b.creataIl || '').localeCompare(String(a.creataIl || ''));
  });
}
// ── CONFERMA DI LETTURA (Addetti) ─────────────────────────────
// Ogni avviso porta con sé la mappa a.letture = { uid: timestamp },
// scritta dal lettore al momento della conferma. Il Comando vede il
// conteggio delle conferme; nessun Addetto può toccare titolo/testo.
function _avvisiLetture(a){
  return (a && a.letture && typeof a.letture === 'object') ? a.letture : {};
}
function _avvisiLettoDa(a){
  var m = _avvisiLetture(a), n = 0;
  for(var k in m){ if(Object.prototype.hasOwnProperty.call(m, k) && m[k]) n++; }
  return n;
}
function _avvisiLetto(a){
  var uid = _meAvvisiUid();
  return !!(uid && _avvisiLetture(a)[uid]);
}
// Membri approvati del reparto: denominatore delle conferme di lettura
function _avvisiMembri(){
  var me = lsG('ct_me', null) || {};
  var repMe = String(me.reparto || '').toLowerCase().replace(/\s+/g, '_');
  return lsG('ct_users', []).filter(function(m){
    if(!m || m.stato !== 'approved' || m.ruolo === 'superadmin') return false;
    if(repMe && m.reparto && String(m.reparto).toLowerCase().replace(/\s+/g, '_') !== repMe) return false;
    return true;
  });
}
// Blocco riutilizzabile mostrato sotto ogni avviso:
//  • Comandante/Vice  → conteggio "Letto da N / totali"
//  • Addetti          → pulsante "Confermo di aver letto" oppure stato
//                       "Lettura confermata" (dopo la conferma)
function _avvisiChipLettura(a, isEditor){
  var letti = _avvisiLettoDa(a);
  if(isEditor){
    var tot = _avvisiMembri().length;
    return '<div class="av-letti' + (letti ? ' has' : '') + '">✓ Letto da ' + letti + (tot ? ' / ' + tot : '') + '</div>';
  }
  if(_avvisiLetto(a)){
    return '<div class="av-ack is-done">✓ Lettura confermata</div>';
  }
  return '<button class="av-ack" onclick="_bachecaConfermaLettura(\'' + a.id + '\')">✓ Confermo di aver letto</button>';
}
// Registra la conferma di lettura dell'utente corrente (solo lettura:
// non modifica alcun altro campo dell'avviso).
function _bachecaConfermaLettura(id){
  var uid = _meAvvisiUid();
  if(!uid){ toast('Accedi per confermare la lettura', 'err'); return; }
  var arr = _bachecaCarica();
  var a = null;
  for(var i = 0; i < arr.length; i++){ if(String(arr[i].id) === String(id)){ a = arr[i]; break; } }
  if(!a) return;
  var letture = _avvisiLetture(a);
  if(letture[uid]) return;                       // già confermato
  letture[uid] = Date.now();
  a.letture = letture;
  _bachecaSalvaCache(arr);
  _renderBachecaComando();
  renderBachecaDash();
  renderAvvisiAgenda();
  if(window.FirebaseModule && typeof window.FirebaseModule.saveBachecaLettura === 'function'){
    try { window.FirebaseModule.saveBachecaLettura(String(a.id), letture); }
    catch(err){ console.warn('saveBachecaLettura:', err.message); }
  }
  toast('Lettura confermata', 'ok');
}
window._bachecaEditId = null;
// Apre il modal bacheca (nuovo avviso o modifica di uno esistente)
function apriBacheca(id){
  if(!_isAvvisiEditor()){ toast('Operazione riservata a Comandante e Vice', 'err'); return; }
  window._bachecaEditId = id || null;
  var arr = _bachecaCarica();
  var a = id ? arr.find(function(x){ return String(x.id) === String(id); }) : null;
  var t = document.getElementById('bc-titolo'); if(t) t.value = a ? (a.titolo || '') : '';
  var s = document.getElementById('bc-testo');  if(s) s.value = a ? (a.testo || '') : '';
  var u = document.getElementById('bc-urgente'); if(u) u.checked = a ? !!a.urgente : false;
  var d = document.getElementById('bc-scade');  if(d) d.value = (a && a.scade) ? a.scade : '';
  var e = document.getElementById('bc-err');    if(e) e.style.display = 'none';
  var tt = document.getElementById('bc-title'); if(tt) tt.innerHTML = a ? '✎ Modifica avviso' : '📣 Nuovo avviso';
  openM('m-bacheca');
}
// Salva (crea o aggiorna) l'avviso: cache locale + Firestore + notifiche
function salvaBacheca(){
  if(!_isAvvisiEditor()){ toast('Operazione riservata a Comandante e Vice', 'err'); return; }
  var t = document.getElementById('bc-titolo');
  var titolo = t ? String(t.value || '').trim() : '';
  if(!titolo){
    var e = document.getElementById('bc-err');
    if(e){ e.textContent = 'Inserisci un titolo per l’avviso.'; e.style.display = 'block'; }
    toast('Titolo obbligatorio', 'err');
    return;
  }
  var me = lsG('ct_me', null) || {};
  var s = document.getElementById('bc-testo');
  var u = document.getElementById('bc-urgente');
  var d = document.getElementById('bc-scade');
  var arr = _bachecaCarica();
  var id = window._bachecaEditId || (Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
  var idx = -1;
  for(var i = 0; i < arr.length; i++){ if(String(arr[i].id) === String(id)){ idx = i; break; } }
  var old = idx >= 0 ? arr[idx] : null;
  var avviso = {
    id: id, tipo: 'avviso',
    titolo: titolo,
    testo: s ? String(s.value || '').trim() : '',
    urgente: u ? !!u.checked : false,
    scade: (d && d.value) ? d.value : null,
    da: _nomeUtente(me.uid || me.id, 'Comando'),
    daUid: me.uid || me.id,
    creataIl: old ? (old.creataIl || Date.now()) : Date.now(),
    aggiornatoIl: Date.now()
  };
  if(idx >= 0) arr[idx] = avviso; else arr.push(avviso);
  _bachecaSalvaCache(arr);
  _renderBachecaComando();
  renderBachecaDash();
  closeM('m-bacheca');
  window._bachecaEditId = null;
  var _prefsBacheca = lsG('ct_notif_prefs', {});
  if(!old && _prefsBacheca.bacheca !== false){
    // Nuovo avviso: notifica in-app a tutti i membri, push solo se urgente
    var myUid = String(avviso.daUid || '');
    var repMe = String(me.reparto || '').toLowerCase().replace(/\s+/g, '_');
    lsG('ct_users', []).forEach(function(m){
      if(m.stato !== 'approved' || m.ruolo === 'superadmin') return;
      if(m.reparto && repMe && String(m.reparto).toLowerCase().replace(/\s+/g, '_') !== repMe) return;
      var mu = m.uid || m.id;
      if(!mu || String(mu) === myUid) return;
      _cambioTurnoNotifica(mu, '📢 ' + avviso.titolo, avviso.testo || 'Nuovo avviso in bacheca del comando', '📢');
      if(avviso.urgente && window.FirebaseModule && typeof window.FirebaseModule.schedulePush === 'function'){
        try { window.FirebaseModule.schedulePush(mu, '📢 ' + avviso.titolo, avviso.testo || 'Avviso del comando', new Date().toISOString(), _nfTagBacheca(avviso.id)).catch(function(){}); } catch(err){}
      }
    });
  }
  if(window.FirebaseModule && typeof window.FirebaseModule.saveBacheca === 'function'){
    try { window.FirebaseModule.saveBacheca(avviso).catch(function(err){ console.warn('saveBacheca:', err.message); }); } catch(err){ console.warn('saveBacheca:', err.message); }
  }
  toast(old ? 'Avviso aggiornato' : 'Avviso pubblicato in bacheca', 'ok');
}
// Elimina un avviso dalla bacheca (con conferma)
function delBacheca(id){
  if(!_isAvvisiEditor()){ toast('Operazione riservata a Comandante e Vice', 'err'); return; }
  ctConfirm('Eliminare questo avviso dalla bacheca?', {title:'Elimina avviso', ico:'🗑️', ok:'Elimina', danger:true}).then(function(ok){
    if(!ok) return;
    var arr = _bachecaCarica().filter(function(x){ return String(x.id) !== String(id); });
    _bachecaSalvaCache(arr);
    _renderBachecaComando();
    renderBachecaDash();
    if(window.FirebaseModule && typeof window.FirebaseModule.deleteBacheca === 'function'){
      try { window.FirebaseModule.deleteBacheca(id); } catch(err){ console.warn('deleteBacheca:', err.message); }
    }
    toast('Avviso eliminato', 'ok');
  });
}
// Lista avvisi nella pagina Comando (Blocco 4)
function _renderBachecaComando(){
  var el = document.getElementById('pg-cmd-bacheca-lista');
  if(!el) return;
  // Ruoli: la gestione della bacheca è riservata a Comandante e Vice.
  if(!_isAvvisiEditor()){
    el.innerHTML = '<div style="padding:10px;color:var(--txt3);font-size:12px">Solo Comandante e Vice possono gestire gli avvisi del Comando.</div>';
    return;
  }
  var arr = _bachecaAttivi();
  var html = arr.map(function(a){
    var badge = a.urgente
      ? '<span style="font-size:9px;font-weight:800;color:var(--red);background:rgba(200,16,46,.16);border-radius:6px;padding:2px 6px">🚨 URGENTE</span>'
      : '<span style="font-size:9px;font-weight:800;color:var(--blue);background:rgba(66,133,244,.16);border-radius:6px;padding:2px 6px">📣 AVVISO</span>';
    var scad = a.scade
      ? '<span style="font-size:9px;font-weight:800;color:var(--gold);background:rgba(212,175,55,.16);border-radius:6px;padding:2px 6px">📅 fino al ' + fmtD(a.scade) + '</span>'
      : '';
    var _nL = _avvisiLettoDa(a), _nTot = _avvisiMembri().length;
    var lettChip = '<span style="font-size:9px;font-weight:800;color:' + (_nL ? 'var(--green)' : 'var(--txt3)') + ';background:' + (_nL ? 'rgba(6,214,160,.14)' : 'var(--surface-tint)') + ';border-radius:6px;padding:2px 6px">✓ letto da ' + _nL + (_nTot ? '/' + _nTot : '') + '</span>';
    return '<div class="m3-row" style="padding:11px 14px;align-items:flex-start">'
      + '<div class="m3-row-ico" style="background:rgba(212,175,55,.12)">📣</div>'
      + '<div class="m3-row-body"><div class="m3-row-title">' + ctEsc(a.titolo) + '</div>'
      + (a.testo ? '<div class="m3-row-sub">' + ctEsc(a.testo) + '</div>' : '')
      + '<div style="margin-top:5px;display:flex;gap:5px;align-items:center;flex-wrap:wrap">' + badge + scad + lettChip
      + '<span style="font-size:9px;color:var(--txt3)">da ' + ctEsc(a.da || 'Comando') + '</span></div>'
      + '<div style="display:flex;gap:8px;margin-top:8px">'
      + '<button class="btn btn-sm btn-g" style="font-size:10px;padding:3px 8px" onclick="apriBacheca(\'' + a.id + '\')">✎ Modifica</button>'
      + '<button class="btn btn-sm" style="font-size:10px;padding:3px 8px;background:rgba(200,16,46,.1);color:var(--red);border-color:rgba(200,16,46,.3)" onclick="delBacheca(\'' + a.id + '\')">🗑 Elimina</button>'
      + '</div></div></div>';
  }).join('');
  el.innerHTML = html || '<div style="padding:10px;color:var(--txt3);font-size:12px">Nessun avviso attivo</div>';
}
// Banner Bacheca sulla dashboard, visibile a tutto il reparto (Blocco 4)
function renderBachecaDash(){
  var el = document.getElementById('bacheca-dash');
  if(!el) return;
  var arr = _bachecaAttivi();
  if(!arr.length){ el.style.display = 'none'; el.innerHTML = ''; return; }
  el.style.display = 'block';
  var cmd = _isAvvisiEditor();
  el.innerHTML = '<div style="margin-top:14px">'
    + '<div class="m3-list-group-title" style="margin:0 0 8px">📣 Bacheca reparto</div>'
    + arr.slice(0, 3).map(function(a){
        var b = a.urgente ? '<span style="font-size:9px;font-weight:800;color:var(--red);background:rgba(200,16,46,.16);border-radius:6px;padding:2px 6px">🚨 URGENTE</span>' : '';
        return '<div style="background:' + (a.urgente ? 'rgba(200,16,46,.08)' : 'var(--bg2)') + ';border:1px solid ' + (a.urgente ? 'rgba(200,16,46,.3)' : 'var(--border)') + ';border-radius:14px;padding:11px 14px;margin-bottom:8px">'
          + '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><span style="font-size:13px;font-weight:800;color:var(--txt)">' + ctEsc(a.titolo) + '</span>' + b + '</div>'
          + (a.testo ? '<div style="font-size:12px;color:var(--txt2);margin-top:4px">' + ctEsc(a.testo) + '</div>' : '')
          + '<div style="font-size:10px;color:var(--txt3);margin-top:5px">' + ctEsc(a.da || 'Comando') + (a.scade ? ' &middot; fino al ' + fmtD(a.scade) : '') + '</div>'
          + _avvisiChipLettura(a, cmd)
          + '</div>';
      }).join('')
    + (arr.length > 3 ? '<div style="font-size:11px;color:var(--txt3);text-align:center">+ ' + (arr.length - 3) + ' altri avvisi</div>' : '')
    + '</div>';
}
// ── AVVISI DEL COMANDANTE nella pagina Agenda ─────────────────
// Visibili a tutti i militari del reparto (fonte: bacheca del comando).
// Il comando dispone anche dei pulsanti Modifica/Elimina.
function renderAvvisiAgenda(){
  var el = document.getElementById('agenda-avvisi-list');
  if(!el) return;
  var arr = _bachecaAttivi();
  // Ruoli: solo Comandante/Vice ricevono i pulsanti di gestione; per
  // gli Addetti viene generato il solo pulsante di conferma lettura.
  var cmd = _isAvvisiEditor();
  var btnNuovo = document.getElementById('ag-avvisi-nuovo');
  if(btnNuovo) btnNuovo.style.display = cmd ? 'inline-flex' : 'none';
  var cnt = document.getElementById('ag-avvisi-count');
  if(cnt){
    cnt.textContent = String(arr.length);
    var _hot = arr.some(function(a){ return !!a.urgente; });
    if(cnt.classList) cnt.classList.toggle('hot', _hot);
    cnt.style.display = arr.length ? '' : 'none';
  }
  // La hero card in cima all'Agenda non deve mai lasciare "spazio vuoto":
  // se non ci sono avvisi si nasconde del tutto (la pagina parte pulita),
  // ma resta visibile quando l'utente filtra esplicitamente su "Avvisi",
  // dove mostriamo lo stato vuoto. La visibilità è gestita qui (e non in
  // filtraAgendaPg) così tiene conto sia del filtro sia degli avvisi.
  var filtroAg = (typeof _agPgFiltro === 'string') ? _agPgFiltro : 'tutto';
  var mostraSezione = (filtroAg === 'tutto' || filtroAg === 'avvisi');
  var hero = document.getElementById('ag-section-avvisi');
  if(hero){
    hero.classList.toggle('is-empty', !arr.length);
    hero.style.display = (mostraSezione && (arr.length || filtroAg === 'avvisi')) ? 'block' : 'none';
  }
  if(!arr.length){
    el.innerHTML = '<div class="ag-hero-empty">'
      + '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">'
      + '<path d="M3 10v4l14 5V5L3 10z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'
      + '<path d="M6 14.5V17a2 2 0 002 2h1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
      + '</svg>'
      + '<span>Nessun avviso del Comando &mdash; le disposizioni appariranno qui</span>'
      + '</div>';
    return;
  }
  el.innerHTML = arr.map(function(a){
    var urgente = !!a.urgente;
    var badge = urgente
      ? '<span style="font-size:9px;font-weight:800;color:var(--red);background:rgba(200,16,46,.16);border-radius:6px;padding:2px 6px">🚨 URGENTE</span>'
      : '<span style="font-size:9px;font-weight:800;color:var(--gold);background:rgba(212,175,55,.16);border-radius:6px;padding:2px 6px">📣 DISPOSIZIONE</span>';
    var scad = a.scade
      ? '<span style="font-size:9px;font-weight:800;color:var(--txt2);background:var(--surface-tint);border-radius:6px;padding:2px 6px">📅 fino al ' + fmtD(a.scade) + '</span>'
      : '';
    var azioni = cmd
      ? '<div style="display:flex;gap:8px;margin-top:8px">'
        + '<button class="btn btn-sm btn-g" style="font-size:10px;padding:3px 8px" onclick="apriBacheca(\'' + a.id + '\')">✎ Modifica</button>'
        + '<button class="btn btn-sm" style="font-size:10px;padding:3px 8px;background:rgba(200,16,46,.1);color:var(--red);border-color:rgba(200,16,46,.3)" onclick="delBacheca(\'' + a.id + '\')">🗑 Elimina</button>'
        + '</div>'
      : '';
    // Stato/azione di lettura: conteggio per il Comando, conferma per gli Addetti
    var lettura = _avvisiChipLettura(a, cmd);
    return '<div class="ag-avviso-card' + (urgente ? ' urg' : '') + '">'
      + '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">'
      + '<span style="font-size:14px;font-weight:800;color:var(--txt)">' + ctEsc(a.titolo) + '</span>' + badge + '</div>'
      + (a.testo ? '<div style="font-size:12px;color:var(--txt2);line-height:1.5">' + ctEsc(a.testo) + '</div>' : '')
      + '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px">'
      + '<span style="font-size:10px;color:var(--txt3)">👤 da ' + ctEsc(a.da || 'Comando') + '</span>' + scad + '</div>'
      + azioni
      + lettura
      + '</div>';
  }).join('');
}

// ── SITUAZIONE / COPERTURA — prossimi giorni (Blocco 5) ────────
// Ritorna n giorni da oggi con i turni di servizio assegnati
function _coperturaGiorni(n){
  var giorni = [];
  var T = lsG('ct_t', []);
  for(var i = 0; i < (n || 7); i++){
    var d = new Date();
    d.setDate(d.getDate() + i);
    var ds = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    var turni = T.filter(function(t){ return String(t.data) === ds && _cambioTurnoIsServizio(t); })
      .map(function(t){ return { nome: t.pnome || _nomeUtente(t.uid, 'Militare'), codice: _cambioTurnoCodTipo(t) }; });
    giorni.push({ data: ds, oggi: i === 0, turni: turni, scoperto: turni.length === 0 });
  }
  return giorni;
}
function _renderSituazioneComando(){
  var el = document.getElementById('pg-cmd-situazione');
  if(!el) return;
  var giorni = _coperturaGiorni(7);
  var scoperti = giorni.filter(function(g){ return g.scoperto; }).length;
  var html = '<div style="font-size:12px;color:var(--txt2);margin-bottom:6px">Copertura dei prossimi 7 giorni — solo turni di servizio (M/ML/P/PL/N/S).</div>';
  html += giorni.map(function(g){
    var corpo = g.scoperto
      ? '<span style="color:var(--red);font-weight:800">⚠ SCOPERTO</span>'
      : g.turni.map(function(t){ return '<span style="font-size:10px;font-weight:700;background:rgba(66,133,244,.14);color:var(--blue);border-radius:6px;padding:2px 6px">' + ctEsc(t.nome) + ' (' + ctEsc(t.codice) + ')</span>'; }).join(' ');
    return '<div style="display:flex;align-items:flex-start;gap:8px;padding:7px 0;border-top:1px solid var(--border)">'
      + '<span style="font-size:11px;font-weight:800;color:' + (g.scoperto ? 'var(--red)' : (g.oggi ? 'var(--gold)' : 'var(--txt2)')) + ';min-width:74px">' + (g.oggi ? 'Oggi ' : '') + fmtD(g.data) + '</span>'
      + '<span style="display:flex;gap:5px;flex-wrap:wrap;flex:1">' + corpo + '</span>'
      + '</div>';
  }).join('');
  html += '<div style="font-size:12px;margin-top:8px;font-weight:700;color:' + (scoperti ? 'var(--red)' : 'var(--green)') + '">'
    + (scoperti ? '⚠ ' + scoperti + ' giorno/i scoperto/i nei prossimi 7 giorni' : '✔ Copertura completa per i prossimi 7 giorni')
    + '</div>';
  el.innerHTML = html;
}
// ════════════════════════════════════════════════════════════════
// FLUSSO CAMBIO TURNO — macchina a stati (Blocco 2)
// stati: attesa_collega → attesa_comando → approvata | rifiutata_*
// ════════════════════════════════════════════════════════════════
function _cambioTurnoFind(rid){
  _richLoad();
  return window._richieste.find(function(r){ return String(r.id)===String(rid); });
}
function _cambioTurnoCodTipo(t){
  return (t && t.codice) ? String(t.codice) : ((t && t.tipo) || '');
}
function _cambioTurnoIsServizio(t){
  var c = _cambioTurnoCodTipo(t).toUpperCase();
  return ['M','ML','P','PL','N','S'].indexOf(c) !== -1;
}
function _cambioTurnoValidaRichiesta(r){
  var esiti = { ok:true, errs:[] };
  if(r.stato === 'scaduta'){ esiti.ok = false; esiti.errs.push('Richiesta scaduta: i turni sono cambiati nel frattempo.'); return esiti; }
  if(!r.mioTurno || !r.versoTurno){ esiti.ok = false; esiti.errs.push('Dati turni incompleti.'); return esiti; }
  var oggi = _oggi();
  if(r.mioTurno.data && String(r.mioTurno.data) < oggi){ esiti.ok = false; esiti.errs.push('Non si possono scambiare turni nel passato.'); return esiti; }
  if(r.versoTurno.data && String(r.versoTurno.data) < oggi){ esiti.ok = false; esiti.errs.push('Non si possono scambiare turni nel passato.'); return esiti; }
  if(!_cambioTurnoIsServizio(r.mioTurno) || !_cambioTurnoIsServizio(r.versoTurno)){
    esiti.ok = false; esiti.errs.push('Si possono scambiare solo turni di servizio (M/ML/P/PL/N/S).'); return esiti;
  }
  return esiti;
}
// Confronta i turni correnti con quelli fotografati nella richiesta (rileva "stale")
function _cambioTurnoConCheck(r, T){
  var tMio = T.find(function(t){ return String(t.id)===String(r.mioTurno.id); });
  var tSuo = T.find(function(t){ return String(t.id)===String(r.versoTurno.id); });
  if(!tMio || !tSuo){ r.stato = 'scaduta'; return false; }
  var eq = function(a,b){
    return a && b && String(a.pid)===String(b.pid) && String(a.data)===String(b.data) && String(a.tipo||a.codice||'')===String(b.tipo||b.codice||'');
  };
  if(!eq(tMio, r.mioTurno) || !eq(tSuo, r.versoTurno)){ r.stato = 'scaduta'; return false; }
  return true;
}
function _cambioTurnoLog(r, da, azione, dettaglio){
  if(!r.log) r.log = [];
  r.log.push({ da: da, azione: azione, dettaglio: dettaglio || '', il: new Date().toISOString() });
  if(r.log.length > 60) r.log = r.log.slice(-60);
}
function _cambioTurnoNotifica(uid, titolo, sub, ico, extra){
  if(!uid) return;
  var n = { id: Date.now()+Math.random(), tipo:'turni', titolo:titolo, sub:sub||'', ico:ico||'🔁', colore:'var(--blue)', ts:new Date().toISOString(), letta:false };
  if(extra && typeof extra === 'object'){ Object.keys(extra).forEach(function(k){ n[k] = extra[k]; }); }
  var sess = lsG('ct_session', null);
  if(sess && sess.userId && String(sess.userId)===String(uid)){
    var NL = lsG('ct_notifiche', []);
    NL.unshift(n); if(NL.length>100) NL=NL.slice(0,100);
    lsS('ct_notifiche', NL);
    aggiornaBadgeNotif();
  }
  if(window.FirebaseModule && typeof window.FirebaseModule.saveNotifica === 'function'){
    try { window.FirebaseModule.saveNotifica(uid, n).catch(function(){}); } catch(e){}
  }
}
function _cambioTurnoSalva(r){
  _richLoad();
  var idx = -1;
  for(var i=0;i<window._richieste.length;i++){ if(String(window._richieste[i].id)===String(r.id)){ idx=i; break; } }
  var esisteva = idx >= 0;
  if(esisteva) window._richieste[idx] = r; else window._richieste.push(r);
  _richSave(window._richieste);
  var sess = lsG('ct_session', null);
  var rep = (sess && sess.reparto) ? String(sess.reparto).toLowerCase().replace(/\s+/g,'_') : '';
  if(rep && window.FirebaseModule){
    try {
      if(!esisteva && typeof window.FirebaseModule.saveRichiesta === 'function'){
        // Nuova richiesta: attesa collega, oppure attesa comando se il richiedente conferma il contatto verbale.
        window.FirebaseModule.saveRichiesta(rep, r).catch(function(e){ console.warn('saveRichiesta:', e.message); });
      } else if(typeof window.FirebaseModule.updateRichiesta === 'function'){
        var patch = {};
        ['stato','confermatoVoce','rispostaCollega','rispostaComando','eseguitaIl','log'].forEach(function(k){ if(r[k]!==undefined) patch[k]=r[k]; });
        window.FirebaseModule.updateRichiesta(rep, r.id, patch).catch(function(e){ console.warn('updateRichiesta:', e.message); });
      }
    } catch(e){ console.warn('salva richiesta:', e.message); }
  }
  _aggiornaBadgeComando();
  var pagCmd = document.getElementById('pag-comando');
  if(pagCmd && pagCmd.classList.contains('on') && typeof renderComando === 'function') renderComando();
}

// Esegue lo swap atomico: cambia la PERSONA assegnata a ciascun turno (id invariati)
function _cambioTurnoScambia(r){
  var T = lsG('ct_t', []);
  var tMio = T.find(function(t){ return String(t.id)===String(r.mioTurno.id); });
  var tSuo = T.find(function(t){ return String(t.id)===String(r.versoTurno.id); });
  if(!tMio || !tSuo) return { ok:false, err:'Turno non trovato.' };
  var pMio = tMio.pid, nMio = tMio.pnome, uMio = tMio.uid;
  tMio.pid = tSuo.pid; tMio.pnome = tSuo.pnome; tMio.uid = tSuo.uid;
  tSuo.pid = pMio; tSuo.pnome = nMio; tSuo.uid = uMio;
  // Marca lo scambio per il registro
  tMio.scambiatoCon = r.versoTurno.id; tSuo.scambiatoCon = r.mioTurno.id;
  lsS('ct_t', T);
  if(window.FirebaseModule && typeof window.FirebaseModule.saveTurni === 'function'){
    try { window.FirebaseModule.saveTurni(T).catch(function(){}); } catch(e){ console.warn('saveTurni swap:', e.message); }
  }
  return { ok:true, T:T };
}

// Funzione centrale: fsmCambioTurno(rid, azione)
//   collega_accetta | collega_rifiuta | comando_approva | comando_rifiuta
function fsmCambioTurno(rid, azione){
  var r = _cambioTurnoFind(rid);
  if(!r){ toast('Richiesta non trovata','err'); return; }
  var me = lsG('ct_me', null);
  if(!me){ toast('Sessione non trovata','err'); return; }
  var myUid = me.uid || me.id;
  var isCom = _isComandoUI();

  if(azione === 'collega_accetta' || azione === 'collega_rifiuta'){
    if(r.stato !== 'attesa_collega'){ toast('Richiesta non più in attesa del collega','err'); return; }
    if(String(r.versoUid) !== String(myUid) && !isCom){ toast('Solo il collega coinvolto può rispondere','err'); return; }
    if(azione === 'collega_rifiuta'){
      r.stato = 'rifiutata_collega';
      r.rispostaCollega = { esito:'rifiutata', da:myUid, il:new Date().toISOString() };
      _cambioTurnoLog(r, myUid, 'collega_rifiuta', '');
      _cambioTurnoSalva(r);
      _cambioTurnoNotifica(r.richiedenteUid, 'Cambio turno rifiutato dal collega', 'Il collega ha rifiutato lo scambio di turno.', '✕');
      toast('Richiesta rifiutata','ok');
      return;
    }
    r.stato = 'attesa_comando';
    r.rispostaCollega = { esito:'accettata', da:myUid, il:new Date().toISOString() };
    _cambioTurnoLog(r, myUid, 'collega_accetta', '');
    _cambioTurnoSalva(r);
    _cambioTurnoNotifica(r.richiedenteUid, 'Cambio turno accettato dal collega', 'In attesa di approvazione del comando.', '✓');
    var cmd = lsG('ct_users', []).find(function(u){ return (u.ruolo==='comandante'||u.ruolo==='vice') && u.stato==='approved'; });
    if(cmd && cmd.uid){
      _cambioTurnoNotifica(cmd.uid, 'Richiesta cambio turno da approvare',
        _nomeUtente(r.richiedenteUid, 'Un militare') + ' e ' + _nomeUtente(r.versoUid, 'un collega') + ' chiedono lo scambio.', '👑');
    }
    toast('Collega ha accettato: ora serve l\'approvazione del comando','ok');
    return;
  }

  if(azione === 'comando_approva' || azione === 'comando_rifiuta'){
    if(!isCom){ toast('Solo Comandante/Vice può decidere','err'); return; }
    if(r.stato !== 'attesa_comando'){ toast('Richiesta non in attesa del comando','err'); return; }
    if(azione === 'comando_rifiuta'){
      r.stato = 'rifiutata_comando';
      r.rispostaComando = { esito:'rifiutata', da:myUid, il:new Date().toISOString() };
      _cambioTurnoLog(r, myUid, 'comando_rifiuta', '');
      _cambioTurnoSalva(r);
      _cambioTurnoNotifica(r.richiedenteUid, 'Cambio turno rifiutato dal comando', 'Il Comandante ha rifiutato lo scambio di turni.', '✕');
      _cambioTurnoNotifica(r.versoUid, 'Cambio turno rifiutato dal comando', 'Il Comandante ha rifiutato lo scambio di turni.', '✕');
      toast('Richiesta rifiutata','ok');
      return;
    }
    var v = _cambioTurnoValidaRichiesta(r);
    if(!v.ok){ r.stato = 'scaduta'; _cambioTurnoSalva(r); toast(v.errs.join(' '),'err'); return; }
    var T = lsG('ct_t', []);
    if(!_cambioTurnoConCheck(r, T)){
      _cambioTurnoSalva(r);
      toast('Richiesta scaduta: i turni sono cambiati. Invia una nuova richiesta.','err');
      return;
    }
    var swap = _cambioTurnoScambia(r);
    if(!swap.ok){ toast(swap.err,'err'); return; }
    r.stato = 'approvata';
    r.eseguitaIl = new Date().toISOString();
    r.rispostaComando = { esito:'approvata', da:myUid, il:new Date().toISOString() };
    _cambioTurnoLog(r, myUid, 'comando_approva', 'swap eseguito');
    _cambioTurnoSalva(r);
    _cambioTurnoNotifica(r.richiedenteUid, 'Cambio turno APPROVATO', 'Il tuo scambio di turno è stato eseguito.', '✓');
    _cambioTurnoNotifica(r.versoUid, 'Cambio turno APPROVATO', 'Il tuo scambio di turno è stato eseguito.', '✓');
    if(typeof renderTurni === 'function') renderTurni();
    if(typeof renderOggi === 'function') renderOggi();
    if(typeof renderCal === 'function') renderCal();
    if(typeof stats === 'function') stats();
    if(typeof aggiornaWidget === 'function') aggiornaWidget();
    toast('Cambio turno eseguito','ok');
    return;
  }
  toast('Azione non riconosciuta','err');
}

// ════════════════════════════════════════════════════════════════
// COMPITI E APPUNTAMENTI ASSEGNATI (Blocco 3) — solo Comando
// Riusa todo_condivisi / agenda_condivisa con campi assegnatario
// ════════════════════════════════════════════════════════════════
window._assegnaState = { td:{tutto:false,uids:[]}, ag:{tutto:false,uids:[]} };

// Elenco militari collegati (uid + nome) — esclude l'utente corrente
function _assegnaMilitari(){
  var me = lsG('ct_me', null);
  var myUid = String(me ? (me.uid || me.id || '') : '');
  var out = [], seen = {};
  function add(uid, nome){
    if(!uid || seen[uid] || String(uid) === myUid) return;
    seen[uid] = true;
    out.push({ uid: String(uid), nome: nome || String(uid) });
  }
  (lsG('ct_users', []) || []).forEach(function(u){
    if(!u || !u.uid) return;
    if(u.stato && u.stato !== 'approved') return;
    if(u.ruolo === 'superadmin') return;
    var nome = ((u.nome || '') + ' ' + (u.cognome || '')).trim() || u.email || u.uid;
    add(u.uid, nome);
  });
  (lsG('ct_p', []) || []).forEach(function(p){
    if(!p || !p.uid) return;
    var nome = ((p.grado ? p.grado + ' ' : '') + (p.nome || '') + ' ' + (p.cognome || '')).trim();
    add(p.uid, nome);
  });
  out.sort(function(a,b){ return String(a.nome).localeCompare(String(b.nome)); });
  return out;
}

function _renderAssegnaList(kind){
  var el = document.getElementById(kind + '-assegna-list');
  if(!el) return;
  var st = window._assegnaState[kind];
  if(!st) st = window._assegnaState[kind] = { tutto:false, uids:[] };
  var militari = _assegnaMilitari();
  if(!militari.length){
    el.innerHTML = '<div style="font-size:12px;color:var(--txt3);padding:6px 2px">Nessun collega collegato al momento.</div>';
    return;
  }
  var html = '<button type="button" class="tipo-rep-btn' + (st.tutto ? ' sel' : '') + '" '
    + 'style="width:100%;text-align:left;margin-bottom:6px" onclick="assegnaTutto(\'' + kind + '\')">'
    + '👥 Tutto il reparto</button>';
  html += militari.map(function(m){
    var on = !st.tutto && st.uids.indexOf(m.uid) !== -1;
    return '<label style="display:flex;align-items:center;gap:9px;padding:9px 10px;background:var(--bg2);border:1px solid '
      + (on ? 'var(--blue)' : 'var(--border)') + ';border-radius:10px;cursor:pointer;font-size:13px;font-weight:600">'
      + '<input type="checkbox"' + (on ? ' checked' : '') + ' style="width:16px;height:16px;accent-color:var(--blue);flex-shrink:0" '
      + 'onchange="assegnaToggle(\'' + kind + '\',\'' + m.uid + '\',this.checked)">'
      + '<span>' + ctEsc(m.nome) + '</span></label>';
  }).join('');
  el.innerHTML = html;
}

function assegnaToggle(kind, uid, on){
  var st = window._assegnaState[kind];
  if(!st) st = window._assegnaState[kind] = { tutto:false, uids:[] };
  uid = String(uid);
  var i = st.uids.indexOf(uid);
  if(on && i === -1) st.uids.push(uid);
  if(!on && i !== -1) st.uids.splice(i, 1);
  if(on) st.tutto = false;
  _syncAssegnaUI(kind);
}
function assegnaTutto(kind){
  var st = window._assegnaState[kind];
  if(!st) st = window._assegnaState[kind] = { tutto:false, uids:[] };
  st.tutto = !st.tutto;
  if(st.tutto) st.uids = [];
  _syncAssegnaUI(kind);
}
function assegnaReset(kind){
  window._assegnaState[kind] = { tutto:false, uids:[] };
  _syncAssegnaUI(kind);
}
function _syncAssegnaUI(kind){
  _renderAssegnaList(kind);
  var st = window._assegnaState[kind] || {tutto:false,uids:[]};
  var b = document.getElementById(kind + '-assegna-reset');
  if(b) b.style.display = (st.tutto || st.uids.length) ? 'inline-block' : 'none';
  // Un elemento assegnato vive nella lista condivisa: spunta "condividi" come promemoria visivo
  if(st.tutto || st.uids.length){
    var chk = document.getElementById(kind === 'td' ? 'td-condividi' : 'ag-condividi');
    if(chk) chk.checked = true;
  }
}
function apriAssegna(kind){
  var l = document.getElementById(kind + '-assegna-list');
  if(!l) return;
  if(l.style.display === 'none' || l.style.display === ''){
    l.style.display = 'grid';
    _syncAssegnaUI(kind);
  } else {
    l.style.display = 'none';
  }
}

// Restituisce la selezione corrente o null
function _assegnaGet(kind){
  var st = window._assegnaState[kind];
  if(!st || (!st.tutto && !st.uids.length)) return null;
  if(st.tutto) return { tutto:true, uids:[], nomi:['Tutto il reparto'] };
  var militari = _assegnaMilitari();
  return {
    tutto: false,
    uids: st.uids.slice(),
    nomi: st.uids.map(function(u){
      var m = militari.find(function(x){ return String(x.uid) === String(u); });
      return m ? m.nome : u;
    })
  };
}

// Campi da unire all'item salvato (todo e agenda condividono lo stesso formato)
function _assegnaCampi(kind){
  var a = _assegnaGet(kind);
  if(!a) return null;
  var me = lsG('ct_me', null);
  var nomeMe = me ? (((me.nome || '') + ' ' + (me.cognome || '')).trim() || 'Comando') : 'Comando';
  return {
    assegnatoA: a.tutto ? ['tutto'] : a.uids,
    assegnatoNomi: a.nomi,
    assegnatoDa: nomeMe,
    assegnatoDaUid: me ? (me.uid || me.id || '') : '',
    stato: 'assegnato'
  };
}

// Notifica in-app + push ai destinatari dell'assegnazione
function _assegnaNotifica(item, kind){
  if(!item || !item.assegnatoA || !item.assegnatoA.length) return;
  var tit = (kind === 'ag' ? 'Appuntamento' : 'Compito') + ' assegnato: ' + (item.tit || '');
  var sub = 'Assegnato da ' + (item.assegnatoDa || 'Comando')
    + (item.data ? ' — per il ' + String(item.data).split('-').reverse().join('/') : '');
  var uids = item.assegnatoA.slice();
  if(uids.indexOf('tutto') !== -1) uids = _assegnaMilitari().map(function(m){ return m.uid; });
  uids = uids.filter(function(u){ return u && u !== 'tutto'; });
  uids.forEach(function(uid){
    _cambioTurnoNotifica(uid, tit, sub, '🔟');
    if(window.FirebaseModule && typeof window.FirebaseModule.schedulePush === 'function'){
      try {
        window.FirebaseModule.schedulePush(uid, 'C-Turni — ' + tit, sub,
          new Date(Date.now() + 5000).toISOString()).catch(function(){});
      } catch(e){}
    }
  });
}

// Reparto normalizzato dell'utente corrente (per salvataggi condivisi)
function _repartoCorrente(){
  var me = lsG('ct_me', null);
  var rep = (me && me.reparto) ? String(me.reparto).toLowerCase().replace(/\s+/g, '_') : null;
  var sess = lsG('ct_session', null);
  if(!rep && sess && sess.reparto) rep = String(sess.reparto).toLowerCase().replace(/\s+/g, '_');
  return rep;
}

// ════════════════════════════════════════════════════════════════
// MODAL RICHIESTA CAMBIO TURNO — creazione (Blocco 2)
// ════════════════════════════════════════════════════════════════
window._cambioSel = { mioId:null, versoPid:null, versoUid:'', versoNome:'', versoTurnoId:null };
window._cambioNota = '';
window._cambioConfermatoVoce = false;

function _turniFuturiServizio(matchFn){
  var oggi = _oggi();
  return lsG('ct_t', []).filter(function(t){
    return String(t.data) >= oggi && _cambioTurnoIsServizio(t) && matchFn(t);
  }).sort(function(a,b){ return String(a.data).localeCompare(String(b.data)); });
}
function _cambioMieiTurni(){
  var me = lsG('ct_me', null);
  var myUid = me ? String(me.uid || me.id || '') : '';
  var myPid = me ? String(me.id != null ? me.id : '') : '';
  return _turniFuturiServizio(function(t){
    return (t.uid != null && String(t.uid) === myUid) || (t.pid != null && String(t.pid) === myPid);
  });
}
function _cambioColleghiFuturi(){
  var me = lsG('ct_me', null);
  var myUid = me ? String(me.uid || me.id || '') : '';
  var myPid = me ? String(me.id != null ? me.id : '') : '';
  var m = {};
  _turniFuturiServizio(function(){ return true; }).forEach(function(t){
    var pid = String(t.pid != null ? t.pid : (t.uid != null ? t.uid : ''));
    if(!pid) return;
    if(pid === myPid || String(t.uid != null ? t.uid : '') === myUid) return;
    if(!m[pid]) m[pid] = { pid: pid, uid: t.uid || '', nome: t.pnome || _nomeUtente(t.uid, 'Collega ' + pid), n: 0 };
    if(!m[pid].uid && t.uid) m[pid].uid = t.uid;
    m[pid].n++;
  });
  return Object.keys(m).map(function(k){ return m[k]; })
    .sort(function(a,b){ return String(a.nome).localeCompare(String(b.nome)); });
}
function _cambioTurniCollega(pid){
  return _turniFuturiServizio(function(t){ return String(t.pid != null ? t.pid : '') === String(pid); });
}
function _fmtTurnoT(t){
  if(!t) return '--';
  return (t.tipo || '--') + ' ' + (fmtD(t.data) || '') + (t.codice ? ' (' + t.codice + ')' : '');
}

function apriCambioTurno(){
  window._cambioSel = { mioId:null, versoPid:null, versoUid:'', versoNome:'', versoTurnoId:null };
  window._cambioNota = '';
  window._cambioConfermatoVoce = false;
  renderCambioTurnoModal();
  openM('m-cambio-turno');
}
function ctCambioSelMio(id){
  window._cambioSel.mioId = (String(window._cambioSel.mioId) === String(id)) ? null : id;
  _ctCambioSalvaNota();
  renderCambioTurnoModal();
}
function ctCambioSelCollega(pid, uid){
  _ctCambioSalvaNota();
  var s = window._cambioSel;
  if(String(s.versoPid) === String(pid)){
    s.versoPid = null; s.versoUid = ''; s.versoNome = ''; s.versoTurnoId = null;
  } else {
    var c = _cambioColleghiFuturi().find(function(x){ return String(x.pid) === String(pid); });
    s.versoPid = pid;
    s.versoUid = (c && c.uid) ? c.uid : (uid || '');
    s.versoNome = c ? c.nome : '';
    s.versoTurnoId = null;
  }
  renderCambioTurnoModal();
}
function ctCambioSelSuo(id){
  _ctCambioSalvaNota();
  window._cambioSel.versoTurnoId = (String(window._cambioSel.versoTurnoId) === String(id)) ? null : id;
  renderCambioTurnoModal();
}
function _ctCambioSalvaNota(){
  var n = document.getElementById('ct-cambio-nota');
  if(n) window._cambioNota = n.value;
  var v = document.getElementById('ct-cambio-voce');
  if(v) window._cambioConfermatoVoce = !!v.checked;
}

function renderCambioTurnoModal(){
  var body = document.getElementById('ct-cambio-body');
  if(!body) return;
  var s = window._cambioSel;
  var miei = _cambioMieiTurni();
  var colleghi = _cambioColleghiFuturi();
  // Gli onclick usano l'entità HTML &#39; (apice) per evitare escape nei nomi
  function chip(label, on, fnCall){
    return '<button type="button" class="tipo-rep-btn' + (on ? ' sel' : '') + '" '
      + 'style="flex:none;text-align:left;font-size:12px" onclick="' + fnCall + '">' + label + '</button>';
  }
  var html = '';
  html += '<div class="fg" style="margin-bottom:0"><label>🔁 1. Il tuo turno (da scambiare)</label>'
    + '<div style="display:flex;flex-wrap:wrap;gap:6px">'
    + (miei.length
        ? miei.map(function(t){
            return chip(ctEsc(_fmtTurnoT(t)), String(s.mioId)===String(t.id),
              'ctCambioSelMio(&#39;' + t.id + '&#39;)');
          }).join('')
        : '<div style="font-size:12px;color:var(--txt3)">Nessun turno di servizio futuro assegnato a te.</div>')
    + '</div></div>';
  html += '<div class="fg" style="margin-bottom:0"><label>👥 2. Il collega</label>'
    + '<div style="display:flex;flex-wrap:wrap;gap:6px">'
    + (colleghi.length
        ? colleghi.map(function(c){
            return chip(ctEsc(c.nome) + ' <span style="opacity:.6">(' + c.n + ')</span>',
              String(s.versoPid)===String(c.pid),
              'ctCambioSelCollega(&#39;' + c.pid + '&#39;,&#39;' + (c.uid || '') + '&#39;)');
          }).join('')
        : '<div style="font-size:12px;color:var(--txt3)">Nessun collega con turni futuri.</div>')
    + '</div></div>';
  if(s.versoPid){
    var suoi = _cambioTurniCollega(s.versoPid);
    html += '<div class="fg" style="margin-bottom:0"><label>🔁 3. Turno del collega (con cui scambiare)</label>'
      + '<div style="display:flex;flex-wrap:wrap;gap:6px">'
      + (suoi.length
          ? suoi.map(function(t){
              return chip(ctEsc(_fmtTurnoT(t)), String(s.versoTurnoId)===String(t.id),
                'ctCambioSelSuo(&#39;' + t.id + '&#39;)');
            }).join('')
          : '<div style="font-size:12px;color:var(--txt3)">Questo collega non ha turni futuri utili.</div>')
      + '</div></div>';
  }
  html += '<div class="fg" style="margin-bottom:0"><label>Nota (facoltativa)</label>'
    + '<textarea class="fc app-fc" id="ct-cambio-nota" rows="2" style="resize:none" '
    + 'placeholder="Motivo dello scambio...">' + ctEsc(window._cambioNota || '') + '</textarea></div>';
  html += '<label style="display:flex;align-items:flex-start;gap:9px;padding:10px 12px;border-radius:10px;background:rgba(66,133,244,.08);border:1px solid rgba(66,133,244,.24);font-size:12px;color:var(--txt2);cursor:pointer">'
    + '<input id="ct-cambio-voce" type="checkbox" style="width:17px;height:17px;accent-color:var(--blue);flex-shrink:0"'
    + (window._cambioConfermatoVoce ? ' checked' : '') + ' onchange="_ctCambioSalvaNota()">'
    + '<span><strong style="color:var(--txt)">Collega già sentito a voce</strong><br>Invia direttamente la richiesta al Comando, senza richiedere l\'accettazione dall\'app.</span></label>';
  var pronto = s.mioId && s.versoPid && s.versoTurnoId;
  html += '<div style="font-size:12px;color:var(--txt2);background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:10px 12px">'
    + (pronto
        ? (window._cambioConfermatoVoce
            ? '✅ Pronto: il collega è già stato sentito a voce; la richiesta andrà al comando.'
            : '✅ Pronto: prima accetta il collega, poi approva il comando.')
        : '👥 Seleziona il tuo turno, il collega e il suo turno per continuare.')
    + '</div>';
  body.innerHTML = html;
}

// Crea la richiesta: attesa collega, oppure attesa comando se il collega è già stato sentito a voce.
function creaRichiestaCambio(){
  var s = window._cambioSel;
  var me = lsG('ct_me', null);
  if(!me){ toast('Sessione non trovata','err'); return; }
  if(!s.mioId){ toast('Scegli il tuo turno','err'); return; }
  if(!s.versoPid){ toast('Scegli il collega','err'); return; }
  if(!s.versoTurnoId){ toast('Scegli il turno del collega','err'); return; }
  var T = lsG('ct_t', []);
  var tMio = T.find(function(t){ return String(t.id) === String(s.mioId); });
  var tSuo = T.find(function(t){ return String(t.id) === String(s.versoTurnoId); });
  if(!tMio || !tSuo){ toast('Turni non trovati: aggiorna la pagina','err'); return; }
  var collega = _cambioColleghiFuturi().find(function(c){ return String(c.pid) === String(s.versoPid); });
  if(!collega){ toast('Collega non trovato','err'); return; }
  if(!collega.uid){ toast('Collega non collegato all\'app: impossibile notificarlo','err'); return; }
  if(!me.uid){ toast('Utente non collegato: accedi di nuovo','err'); return; }
  var nomeMe = ((me.nome || '') + ' ' + (me.cognome || '')).trim() || 'Un militare';
  _ctCambioSalvaNota();
  var nota = window._cambioNota || '';
  var confermatoVoce = !!window._cambioConfermatoVoce;
  var now = new Date().toISOString();
  var r = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2,7),
    tipo: 'cambio_turno',
    stato: confermatoVoce ? 'attesa_comando' : 'attesa_collega',
    creataIl: Date.now(),
    creataIlISO: now,
    richiedenteUid: me.uid,
    richiedentePid: me.id,
    richiedenteNome: nomeMe,
    mioTurno: { id: tMio.id, pid: tMio.pid, data: tMio.data, tipo: tMio.tipo, codice: tMio.codice || '', orario: tMio.orario || tMio.ore || '' },
    versoUid: collega.uid,
    versoPid: collega.pid,
    versoNome: collega.nome,
    versoTurno: { id: tSuo.id, pid: tSuo.pid, data: tSuo.data, tipo: tSuo.tipo, codice: tSuo.codice || '', orario: tSuo.orario || tSuo.ore || '' },
    nota: nota,
    confermatoVoce: confermatoVoce,
    rispostaCollega: confermatoVoce ? { esito:'confermato_a_voce', da:me.uid, il:now } : null,
    rispostaComando: null,
    log: [{ da: me.uid, azione: confermatoVoce ? 'crea_confermato_a_voce' : 'crea', dettaglio: nota, il: now }]
  };
  var v = _cambioTurnoValidaRichiesta(r);
  if(!v.ok){ toast(v.errs.join(' '), 'err'); return; }
  _cambioTurnoSalva(r);
  // Se confermato a voce, avvisa direttamente il comando; altrimenti notifica il collega.
  var sub = nomeMe + ' vuole scambiare il ' + _fmtTurnoT(tMio) + ' con il tuo ' + _fmtTurnoT(tSuo) + '.';
  if(confermatoVoce){
    var cmd = lsG('ct_users', []).find(function(u){ return (u.ruolo==='comandante'||u.ruolo==='vice'||u.ruolo==='superadmin') && u.stato==='approved'; });
    if(cmd && cmd.uid) _cambioTurnoNotifica(cmd.uid, 'Cambio turno da approvare',
      nomeMe + ' dichiara di avere già sentito a voce ' + collega.nome + '.', '👑');
  } else {
    _cambioTurnoNotifica(r.versoUid, 'Richiesta cambio turno', sub, '🔁',
      { azione: 'approva_richiesta', richiestaId: r.id });
  }
  if(window.FirebaseModule && typeof window.FirebaseModule.schedulePush === 'function'){
    try {
      window.FirebaseModule.schedulePush(r.versoUid, 'C-Turni — Richiesta cambio turno', sub,
        new Date(Date.now() + 5000).toISOString()).catch(function(){});
    } catch(e){}
  }
  window._cambioNota = '';
  window._cambioConfermatoVoce = false;
  closeM('m-cambio-turno');
  toast(confermatoVoce ? 'Richiesta inviata: in attesa del comando' : 'Richiesta inviata: in attesa del collega','ok');
  _aggiornaBadgeComando();
}

// Lista "le mie richieste" (lato militare) nel calendario
function _renderMieRichieste(){
  var wrap = document.getElementById('mie-richieste-wrap');
  var el = document.getElementById('mie-richieste-list');
  if(!el) return;
  var me = lsG('ct_me', null);
  if(!me){ if(wrap) wrap.style.display = 'none'; return; }
  var myUid = String(me.uid || me.id || '');
  _richLoad();
  var mie = window._richieste.filter(function(r){
    return String(r.richiedenteUid) === myUid || String(r.versoUid) === myUid;
  });
  if(!mie.length){ if(wrap) wrap.style.display = 'none'; el.innerHTML = ''; return; }
  if(wrap) wrap.style.display = 'block';
  var aperte = mie.filter(function(r){ return r.stato === 'attesa_collega' || r.stato === 'attesa_comando'; });
  aperte.sort(function(a,b){ return (b.creataIl || 0) - (a.creataIl || 0); });
  var chiuse = mie.filter(function(r){ return r.stato !== 'attesa_collega' && r.stato !== 'attesa_comando'; });
  chiuse.sort(function(a,b){ return (b.creataIl || 0) - (a.creataIl || 0); });
  chiuse = chiuse.slice(0, 5);
  var statoLbl = {
    attesa_collega: 'In attesa del collega', attesa_comando: 'In attesa del comando',
    approvata: 'Approvata ✓', rifiutata_collega: 'Rifiutata dal collega',
    rifiutata_comando: 'Rifiutata dal comando', scaduta: 'Scaduta', annullata: 'Annullata'
  };
  function riga(r){
    var mio = String(r.richiedenteUid) === myUid;
    var altra = mio ? _nomeUtente(r.versoUid, r.versoNome || 'Collega')
                    : _nomeUtente(r.richiedenteUid, r.richiedenteNome || 'Richiedente');
    var t1 = r.mioTurno || {}, t2 = r.versoTurno || {};
    var h = '<div style="padding:11px 14px;border-top:1px solid var(--border)">'
      + '<div style="font-size:13px;font-weight:700">' + ctEsc(String(altra)) + '</div>'
      + '<div style="font-size:12px;color:var(--txt2);margin-top:3px">'
      + ctEsc(_fmtTurnoT(t1)) + ' ↔ ' + ctEsc(_fmtTurnoT(t2)) + '</div>'
      + '<div style="font-size:11px;color:var(--txt3);margin-top:3px">' + (statoLbl[r.stato] || ctEsc(String(r.stato))) + '</div>';
    if(!mio && r.stato === 'attesa_collega'){
      h += '<div style="display:flex;gap:8px;margin-top:8px">'
        + '<button class="btn btn-p btn-sm" style="flex:1;font-size:11px" onclick="fsmCambioTurno(&#39;' + r.id + '&#39;,&#39;collega_accetta&#39;)">✓ Accetta</button>'
        + '<button class="btn btn-sm" style="flex:1;font-size:11px;background:rgba(200,16,46,.1);color:var(--red);border-color:rgba(200,16,46,.3)" onclick="fsmCambioTurno(&#39;' + r.id + '&#39;,&#39;collega_rifiuta&#39;)">✕ Rifiuta</button>'
        + '</div>';
    }
    if(mio && r.stato === 'attesa_collega'){
      h += '<div style="display:flex;gap:8px;margin-top:8px">'
        + '<button class="btn btn-g btn-sm" style="flex:1;font-size:11px" onclick="annullaRichiestaCambio(&#39;' + r.id + '&#39;)">✖ Annulla</button>'
        + '</div>';
    }
    return h + '</div>';
  }
  var out = '';
  if(aperte.length){
    out += '<div style="padding:9px 14px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.6px;color:var(--txt2)">In corso</div>'
      + aperte.map(riga).join('');
  }
  if(chiuse.length){
    out += '<div style="padding:9px 14px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.6px;color:var(--txt3)">Storico</div>'
      + chiuse.map(riga).join('');
  }
  el.innerHTML = out;
}

function annullaRichiestaCambio(rid){
  var r = _cambioTurnoFind(rid);
  if(!r){ toast('Richiesta non trovata','err'); return; }
  var me = lsG('ct_me', null);
  if(!me || String(r.richiedenteUid) !== String(me.uid || me.id)){ toast('Solo il richiedente può annullare','err'); return; }
  if(r.stato !== 'attesa_collega' && r.stato !== 'attesa_comando'){ toast('Richiesta già chiusa','err'); return; }
  r.stato = 'annullata';
  _cambioTurnoLog(r, me.uid || me.id, 'annulla', '');
  _cambioTurnoSalva(r);
  _cambioTurnoNotifica(r.versoUid, 'Richiesta cambio turno annullata', 'Il richiedente ha annullato la richiesta.', '✖');
  toast('Richiesta annullata','ok');
  _aggiornaBadgeComando();
}

// ---- COMPRIMI IMMAGINE ----
function comprImg(file,cb){
  var TARGET=150;
  var img=new Image(),url=URL.createObjectURL(file);
  img.onload=function(){
    var cv=document.createElement('canvas');
    cv.width=TARGET;cv.height=TARGET;
    var ctx=cv.getContext('2d');
    var side=Math.min(img.width,img.height);
    var sx=(img.width-side)/2;
    var sy=(img.height-side)/2;
    ctx.drawImage(img,sx,sy,side,side,0,0,TARGET,TARGET);
    URL.revokeObjectURL(url);
    cb(cv.toDataURL('image/jpeg',0.65));
  };
  img.onerror=function(){URL.revokeObjectURL(url);cb(null);};
  img.src=url;
}

// ---- INIT ----
document.addEventListener('scroll', function(){
  var c = document.querySelector('.cont');
  var hdr = document.querySelector('.hdr');
  if(hdr && c) hdr.classList.toggle('scrolled', c.scrollTop > 8);
}, true);
window.addEventListener("DOMContentLoaded",function(){
  // -- Timeout emergenza splash: nasconde dopo 8s se Firebase non risponde --
  // Non nasconde se Firebase sta ancora autenticando (evita flash login)
  window._splashEmergencyTimer = setTimeout(function(){
    if(typeof window._hideSplash === 'function') window._hideSplash();
    else {
      var s = document.getElementById('splash-screen');
      if(s){ s.style.opacity='0'; s.style.visibility='hidden'; setTimeout(function(){s.remove();},500); }
    }
  }, 8000);
  // L'account dimostrativo non deve mai entrare nei dati di produzione.
  if(location.hostname==='localhost'||location.hostname==='127.0.0.1'){
    var U=lsG("ct_u",[]);
    var _adminIdx=-1;for(var _ai=0;_ai<U.length;_ai++){if(U[_ai].id===1||U[_ai].nome==='admin'){_adminIdx=_ai;break;}}
    var _adminObj={id:1,nome:'Gerry',cognome:'Scotti',pw:'admin',grado:'Gen.',ruolo:'comandante',reparto:'Varazze',nucleo:'Stazione Varazze',tipo:'ter',stato:'approved',ava:null};
    if(_adminIdx>=0)U[_adminIdx]=Object.assign({},U[_adminIdx],_adminObj);else U.push(_adminObj);
    lsS('ct_u',U);
  }




  var dtOggi = new Date().toLocaleDateString('en-CA');
  document.getElementById("mt-data").value = dtOggi;
  var lblMtData = document.getElementById("lbl-mt-data");
  if(lblMtData) lblMtData.textContent = dtOggi.split('-').reverse().join('/');
  document.querySelectorAll(".modal").forEach(function(m){
    m.addEventListener("click",function(e){if(e.target===m)closeM(m.id);});
  });
  var me=lsG("ct_me",null);
  // -- Auth & Sync init --
  // Aspetta CDB.ready + FirebaseModule prima di inizializzare
  function _initAuth() {
    if(typeof AuthModule !== "undefined") AuthModule.init();
    // Renderizza subito con dati dalla cache CDB (evita dashboard vuota al refresh)
    var _me = lsG("ct_me", null);
    if(_me) {
      // Segna sync pending finché Firebase non completa (evita "Riposo" prematuro)
      window._widgetSyncPending = true;
      aggUI();
      aggiornaWidget();
      if(typeof renderWidgetProssimo === "function") renderWidgetProssimo(_me);
      if(typeof renderWidgetMeteo    === "function") renderWidgetMeteo(_me);
      if(typeof renderTurni          === "function") renderTurni();
      if(typeof renderOggi           === "function") renderOggi();
      if(typeof stats                === "function") stats();
    }
    // Mostra popup novità sempre (loggato o no)
    if(typeof _checkNovita === 'function') _checkNovita();
    initPWA();
  }
  // Aspetta che CDB sia pronto (migrazione da localStorage completata) prima di avviare
  (window.CDB ? CDB.ready : Promise.resolve()).then(function() {
    if(window.FirebaseModule) {
      _initAuth();
    } else {
      window.addEventListener('firebase-ready', _initAuth, { once: true });
      setTimeout(function() { if(typeof AuthModule !== "undefined") _initAuth(); }, 8000);
    }
  });
  scheduleNotifMattutina();
  caricaTema();
  caricaTraspSfondo();   // §23 — ripristina la trasparenza sfondo scelta
  aggiornaBadgeNotif();
  // Fallback: nascondi splash dopo 6s se Firebase non risponde
  setTimeout(function(){
    if(typeof window._hideSplash === 'function') window._hideSplash();
  }, 6000);
  // Schedula notifiche appuntamenti salvati
  lsG("ct_ag",[]).forEach(function(a){if(a.notif>0)schedulaNotifAgenda(a);});
  // Pulizia widget obsoleti dal localStorage
  (function _cleanObsoleteWidgets(){
    var obsolete = ['turno', 'meteo', 'squadra', 'turni-oggi'];
    var cfg = JSON.parse(localStorage.getItem('ct_dash_widgets') || 'null');
    if(cfg) {
      var changed = false;
      obsolete.forEach(function(k){ if(k in cfg){ delete cfg[k]; changed = true; } });
      if(changed) localStorage.setItem('ct_dash_widgets', JSON.stringify(cfg));
    }
    var order = JSON.parse(localStorage.getItem('ct_dash_order') || 'null');
    if(order) {
      var newOrder = order.filter(function(k){ return obsolete.indexOf(k) === -1; });
      if(newOrder.length !== order.length) localStorage.setItem('ct_dash_order', JSON.stringify(newOrder));
    }
  })();

  // ── Pub/Sub: aggiorna UI automaticamente quando i dati cambiano ──────────
  // §43 — DEBOUNCE: più eventi ravvicinati (login, tab, Firestore) producono
  // UN SOLO giro di render per frame-group, senza svuotare/riscrivere il DOM
  // più volte di seguito (era questa la causa dei flash dell'interfaccia).
  function _nfBatchRender(key, fn, ms){
    window._nfBatch = window._nfBatch || {};
    if(window._nfBatch[key]) return;
    window._nfBatch[key] = setTimeout(function(){
      window._nfBatch[key] = null;
      try { fn(); } catch(e){ console.warn('[batch]', key, e && e.message); }
    }, (ms || 90));
  }
  // Aspetta che CDB sia pronto prima di registrare i listener
  (window.CDB ? CDB.ready : Promise.resolve()).then(function() {
    if(!window.AppState) return;

    // Turni aggiornati → ri-renderizza tutto ciò che dipende da ct_t
    AppState.on('change:ct_t', function() {
      _nfBatchRender('ct_t', function() {
        if(typeof renderTurni  === 'function') renderTurni();
        if(typeof renderOggi   === 'function') renderOggi();
        if(typeof stats        === 'function') stats();
        if(typeof aggiornaWidget === 'function') {
          var _me = lsG('ct_me', null);
          if(_me) aggiornaWidget();
        }
        /* §36 — i permessi studio dipendono dai turni: rinfresca anche le ore */
        if(typeof renderPermessiStudio === 'function') renderPermessiStudio();
        if(typeof _nfRenderOreUI === 'function') _nfRenderOreUI();
        if(typeof renderCal === 'function') renderCal();
        /* §48 — saldo ferie dinamico (i giorni F/L goduti/programmati cambiano) */
        try { if(typeof renderFeriePool === 'function') renderFeriePool(); } catch(e){}
        try { if(typeof renderWidgetSaldi === 'function') renderWidgetSaldi(); } catch(e){}
        /* §46 — ricostruisci la coda notifiche dai dati aggiornati */
        try { if(typeof _nfNotifQueueRebuild === 'function') _nfNotifQueueRebuild(); } catch(e){}
      });
    });

    // Persone aggiornate → ri-renderizza stats e widget
    AppState.on('change:ct_p', function() {
      _nfBatchRender('ct_p', function() {
        if(typeof stats === 'function') stats();
      });
    });

    // Profilo utente aggiornato → aggiorna UI header e widget
    AppState.on('change:ct_me', function(me) {
      _nfBatchRender('ct_me', function() {
        if(typeof aggUI === 'function') aggUI();
        if(me && typeof aggiornaWidget === 'function') aggiornaWidget();
        if(typeof aggiornaHeroCard === 'function') aggiornaHeroCard();
      });
    });

    // Agenda aggiornata → ri-renderizza agenda
    AppState.on('change:ct_ag', function() {
      _nfBatchRender('ct_ag', function() {
        if(typeof renderAgenda === 'function') renderAgenda();
        /* §46 — coda notifiche anche per l'agenda */
        try { if(typeof _nfNotifQueueRebuild === 'function') _nfNotifQueueRebuild(); } catch(e){}
      });
    });

    // Sync Firebase completata → refresh completo (un solo giro)
    AppState.on('sync:complete', function() {
      _nfBatchRender('sync', function() {
        /* §36/§37 — prima di ogni altro render: ore, salvadanaio e studio dal cloud */
        if(typeof _nfRenderOreUI === 'function') _nfRenderOreUI();
        var _me = lsG('ct_me', null);
        if(!_me) return;
        if(typeof aggUI            === 'function') aggUI();
        if(typeof aggiornaWidget   === 'function') aggiornaWidget();
        if(typeof renderTurni      === 'function') renderTurni();
        if(typeof renderOggi       === 'function') renderOggi();
        if(typeof stats            === 'function') stats();
        if(typeof renderCal        === 'function') renderCal();
        /* §48 — ricalcola il saldo ferie anche dopo la sync dal cloud */
        try { if(typeof renderFeriePool === 'function') renderFeriePool(); } catch(e){}
        try { if(typeof renderWidgetSaldi === 'function') renderWidgetSaldi(); } catch(e){}
      }, 120);
    });
  });
});

// ---- AUTH ----
function swTab(t){
  document.getElementById("tab-acc").classList.toggle("on",t==="acc");
  document.getElementById("tab-reg").classList.toggle("on",t==="reg");
  document.getElementById("f-acc").style.display=t==="acc"?"block":"none";
  document.getElementById("f-reg").style.display=t==="reg"?"block":"none";
  // scroll top del form
  window.scrollTo(0,0);
}
// ---- NOTIFICHE PRE-TURNO ----
function initNotifiche(){
  if(!("Notification" in window))return;
  // NON richiedere permesso automaticamente — solo aggiorna lo stato UI
  aggNotifStatus();
  controllaNotifiche();
  setInterval(controllaNotifiche,60000);
  // Schedula push pre-turno su Firestore (funziona anche con app chiusa)
  setTimeout(schedulaPreTurniFirebase, 3000);
  // Reschedule automatico: ogni ora ricontrolla (copre cambio giorno e nuovi turni)
  setInterval(function(){
    // Reset lista schedulati se è un nuovo giorno
    var todayKey = new Date().toISOString().slice(0,10);
    var lastDay = localStorage.getItem('ct_push_sched_day');
    if(lastDay !== todayKey){
      lsS("ct_push_scheduled",[]);
      localStorage.setItem('ct_push_sched_day', todayKey);
    }
    schedulaPreTurniFirebase();
  }, 3600000); // ogni ora
}
// -- ANTI-DOPPIE NOTIFICHE ---------------------------------------------
// Filtra i turni dell'utente e rimuove i duplicati IDENTICI (stesso pid/uid,
// stessa data, tipo e orario) che nascono dai merge multi-device. Senza questo
// un turno duplicato in ct_t genera due notifiche identiche (bug "doppie".
function _turniMieiUnici(T, me){
  var out = [], visti = {};
  (T || []).forEach(function(t){
    if(!_isMioTurnoStrict(t, me)) return;
    var k = [String(t.pid || t.uid || t.ownerUid || ''), t.data || '', t.tipo || '', t.orario || ''].join('|');
    if(visti[k]) return;
    visti[k] = 1;
    out.push(t);
  });
  return out;
}

/* ══════════════════════════════════════════════════════════════════════
   §46 · NOTIFICHE IBRIDE — tag deterministico, registro invii (localStorage
   + IndexedDB), coda locale, verifica rapida su Firebase, apertura app.
   ══════════════════════════════════════════════════════════════════════ */
var CT_NOTIF_DB = 'ct-notif-db';

function _nfIdb(){
  return new Promise(function(res, rej){
    if(!('indexedDB' in window)){ rej(new Error('no idb')); return; }
    var rq = indexedDB.open(CT_NOTIF_DB, 1);
    rq.onupgradeneeded = function(){
      var db = rq.result;
      if(!db.objectStoreNames.contains('sent'))  db.createObjectStore('sent',  { keyPath: 'tag' });
      if(!db.objectStoreNames.contains('queue')) db.createObjectStore('queue', { keyPath: 'tag' });
    };
    rq.onsuccess = function(){ res(rq.result); };
    rq.onerror = function(){ rej(rq.error); };
  });
}
function _nfIdbAll(store){
  return _nfIdb().then(function(db){
    return new Promise(function(res){
      var rq = db.transaction(store, 'readonly').objectStore(store).getAll();
      rq.onsuccess = function(){ res(rq.result || []); };
      rq.onerror = function(){ res([]); };
    });
  }).catch(function(){ return []; });
}
function _nfIdbPut(store, obj){
  return _nfIdb().then(function(db){
    return new Promise(function(res){
      var tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(obj);
      tx.oncomplete = function(){ res(true); };
      tx.onerror = function(){ res(false); };
    });
  }).catch(function(){ return false; });
}
function _nfIdbClear(store){
  return _nfIdb().then(function(db){
    return new Promise(function(res){
      var tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).clear();
      tx.oncomplete = function(){ res(true); };
      tx.onerror = function(){ res(false); };
    });
  }).catch(function(){ return false; });
}

/* Tag deterministici (identici lato locale e lato push FCM) */
function _nfTagTurno(t){
  var iso = (_nfNormDataISO(t && t.data) || '').slice(0, 10);
  var cod = _nfCodPulito(t && (t.codice || t.tipo)).toUpperCase();
  return 'ct-turno-' + iso + '-' + cod;
}
function _nfTagAgenda(id){ return 'ct-ag-' + String(id); }
function _nfTagBacheca(id){ return 'ct-bacheca-' + String(id); }
function _nfTagTodo(id){ return 'ct-td-' + String(id); }

/* Registro invii: localStorage (veloce) + IDB (condiviso col Service Worker) */
function _nfSentMap(){
  var raw = null;
  try { raw = JSON.parse(localStorage.getItem('ct_notif_sent') || 'null'); } catch(e){ raw = null; }
  if(Array.isArray(raw)){                      // migrazione dal vecchio array
    var m = {};
    raw.forEach(function(k){ m[String(k)] = Date.now(); });
    _nfSentSave(m);
    return m;
  }
  return (raw && typeof raw === 'object') ? raw : {};
}
function _nfSentSave(m){
  try { localStorage.setItem('ct_notif_sent', JSON.stringify(m)); } catch(e){}
}
/* Tag già notificato? Finestra predefinita 12 ore; pulizia a 7 giorni. */
function _nfNotifSeen(tag, winMs){
  if(!tag) return false;
  var m = _nfSentMap();
  var ts = Number(m[tag]) || 0;
  if(!ts) return false;
  var w = winMs || (12 * 3600 * 1000);
  if((Date.now() - ts) > w){ delete m[tag]; _nfSentSave(m); return false; }
  return true;
}
function _nfNotifMark(tag){
  if(!tag) return;
  var m = _nfSentMap();
  m[tag] = Date.now();
  var cut = Date.now() - 7 * 24 * 3600 * 1000;
  Object.keys(m).forEach(function(k){ if(!(Number(m[k]) > cut)) delete m[k]; });
  _nfSentSave(m);
  try { _nfIdbPut('sent', { tag: tag, ts: m[tag] }); } catch(e){}
}
/* Importa nel localStorage i tag marcati dal Service Worker (IDB). */
function _nfNotifSyncFromIdb(){
  return _nfIdbAll('sent').then(function(all){
    if(!all || !all.length) return;
    var m = _nfSentMap(), chg = false;
    all.forEach(function(r){
      if(r && r.tag && !m[r.tag]){ m[r.tag] = Number(r.ts) || Date.now(); chg = true; }
    });
    if(chg) _nfSentSave(m);
  }).catch(function(){});
}

/* Mostra una notifica con tag + renotify:false (mai doppioni a livello OS). */
function _nfShow(title, opts){
  opts = opts || {};
  var tag = opts.tag || '';
  if(tag && _nfNotifSeen(tag)) return false;
  if(tag) _nfNotifMark(tag);
  var o = {
    body: opts.body || '',
    icon: opts.icon || _NOTIF_ICON,
    tag: tag || undefined,
    renotify: false,
    data: { url: opts.url || './index.html', tag: tag }
  };
  try {
    if('serviceWorker' in navigator && navigator.serviceWorker.ready){
      navigator.serviceWorker.ready.then(function(reg){
        try { reg.showNotification(title, o); } catch(e){}
      }).catch(function(){});
      return true;
    }
  } catch(e){}
  try {
    if('Notification' in window && Notification.permission === 'granted'){
      new Notification(title, o);
      return true;
    }
  } catch(e){}
  return false;
}

/* ── Coda locale dei prossimi 7 giorni (turni + agenda) in IndexedDB ── */
function _nfNotifQueueRebuild(_force){
  try {
    if(!_force && (!('Notification' in window) || Notification.permission !== 'granted')) return Promise.resolve(0);
    var me = lsG('ct_me', null);
    if(!me) return Promise.resolve(0);
    var prefs  = lsG('ct_notif_prefs', {});
    var preMin = _nfAnticipoMin();   // §47 — sempre l'anticipo scelto dall'utente
    var T   = _turniMieiUnici(lsG('ct_t', []), me);
    var AG  = lsG('ct_ag', []) || [];
    var now = new Date();
    var jobs = [];
    var ORI = { mattina: '06:00', pomeriggio: '14:00', notte: '22:00' };
    for(var d = 0; d <= 7; d++){
      var dt = new Date(now.getTime());
      dt.setDate(dt.getDate() + d);
      var ds = dt.getFullYear() + '-' + ('0'+(dt.getMonth()+1)).slice(-2) + '-' + ('0'+dt.getDate()).slice(-2);

      if(prefs.preturno !== false && preMin > 0){
        T.filter(function(t){ return t && t.data === ds; }).forEach(function(t){
          var orStr = (t.orario && String(t.orario).split('-')[0].trim()) || ORI[t.tipo] || '';
          if(!/^\d{1,2}:\d{2}$/.test(orStr)) return;
          var p  = orStr.split(':');
          var at = new Date(ds.replace(/-/g, '/'));
          at.setHours(parseInt(p[0],10), parseInt(p[1],10), 0, 0);
          var fireAt = at.getTime() - preMin * 60000;
          if(fireAt <= Date.now()) return;
          var cod = _nfCodPulito(t.codice || t.tipo).toUpperCase();
          var _funT = _getNotifTesto(t, preMin, _notifFunAttivo());
          jobs.push({
            tag: _nfTagTurno(t), fireAt: fireAt,
            title: (_funT && _funT.titolo) ? _funT.titolo : ('⏰ C-Turni — Turno ' + cod),
            body: (_funT && _funT.testo) ? _funT.testo : ('Inizio alle ' + orStr + (t.orario ? ' · ' + t.orario : '')),
            url: './index.html#cal', tipo: 'turno',
            refId: String(t.id || ''), dataISO: ds,
            ora: orStr, startTs: at.getTime()
          });
        });
      }

      if(prefs.agenda !== false){
        AG.filter(function(a){ return a && a.data === ds; }).forEach(function(a){
          var orA = String(a.ora || '').trim();
          var at2 = new Date(ds.replace(/-/g, '/'));
          if(/^\d{1,2}:\d{2}$/.test(orA)){
            var q = orA.split(':');
            at2.setHours(parseInt(q[0],10), parseInt(q[1],10), 0, 0);
          } else at2.setHours(8, 0, 0, 0);
          var fa = at2.getTime() - 30 * 60000;
          if(fa <= Date.now()) return;
          jobs.push({
            tag: _nfTagAgenda(a.id), fireAt: fa,
            title: '📅 ' + (a.tit || 'Appuntamento'),
            body: (orA ? orA + ' · ' : '') + (a.luogo || 'Agenda'),
            url: './index.html#ag', tipo: 'agenda',
            refId: String(a.id || ''), dataISO: ds
          });
        });
      }
    }
    return _nfIdbClear('queue').then(function(){
      return jobs.reduce(function(ch, j){ return ch.then(function(){ return _nfIdbPut('queue', j); }); }, Promise.resolve(true));
    }).then(function(){ return jobs.length; }).catch(function(){ return 0; });
  } catch(e){ return Promise.resolve(0); }
}

/* Verifica rapida su Firestore (max 2.5s). true = usa i dati locali,
   false = evento eliminato (non notificare), oggetto = dati aggiornati. */
function _nfNotifVerify(j){
  return new Promise(function(resolve){
    var settled = false;
    var done = function(v){ if(!settled){ settled = true; resolve(v); } };
    var timer = setTimeout(function(){ done(true); }, 2500);
    /* §60 — se il turno è già iniziato non c'è nulla da notificare */
    if(_nfJobPassato(j)){ clearTimeout(timer); done(false); return; }
    try {
      if(j.tipo !== 'turno'){ clearTimeout(timer); done(true); return; }
      if(!navigator.onLine){ clearTimeout(timer); done(true); return; }
      var sess = lsG('ct_session', null);
      if(!sess || !sess.userId || !window.FirebaseModule || !window.FirebaseModule.fetchTurniOnce){
        clearTimeout(timer); done(true); return;
      }
      window.FirebaseModule.fetchTurniOnce().then(function(list){
        clearTimeout(timer);
        if(!list || !list.length){ done(true); return; }
        var hit = null;
        list.forEach(function(x){ if(!hit && x && String(x.id) === String(j.refId)) hit = x; });
        if(!hit){
          list.forEach(function(x){
            if(hit || !x) return;
            var iso = (_nfNormDataISO(x.data) || '').slice(0,10);
            if(iso === j.dataISO && _nfTagTurno(x) === j.tag) hit = x;
          });
        }
        if(!hit){ done(false); return; }
        var cod = _nfCodPulito(hit.codice || hit.tipo).toUpperCase();
        var o   = String(hit.orario || '').trim();
        done({ title: '⏰ C-Turni — Turno ' + cod,
               body: (o ? 'Orario ' + o : 'Turno aggiornato'),
               url: './index.html#cal' });
      }).catch(function(){ clearTimeout(timer); done(true); });
    } catch(e){ clearTimeout(timer); done(true); }
  });
}

/* §60 — il turno è già iniziato? In quel caso la notifica è inutile. */
function _nfJobPassato(j){
  try {
    if(!j || j.tipo !== 'turno') return false;
    var startTs = Number(j.startTs) || 0;
    if(!startTs && j.dataISO && j.ora){
      var p = String(j.ora).split(':');
      var d = new Date(String(j.dataISO).replace(/-/g, '/'));
      d.setHours(parseInt(p[0], 10) || 0, parseInt(p[1], 10) || 0, 0, 0);
      startTs = d.getTime();
    }
    return startTs > 0 && startTs <= Date.now();
  } catch(e){ return false; }
}

/* Esegue la coda: dedupe → verifica → notifica */
function _nfNotifQueueRun(_force){
  try {
    if(!_force && (!('Notification' in window) || Notification.permission !== 'granted')) return;
    var now = Date.now();
    _nfNotifSyncFromIdb().then(function(){ return _nfIdbAll('queue'); }).then(function(all){
      var due = (all || []).filter(function(j){
        return j && j.tag && Number(j.fireAt) <= now && (now - Number(j.fireAt)) < 6 * 3600 * 1000;
      });
      if(!due.length) return;
      return due.reduce(function(ch, j){
        return ch.then(function(){
          if(_nfNotifSeen(j.tag)) return;
          /* §60 — niente notifiche per turni già iniziati */
          if(_nfJobPassato(j)){ _nfNotifMark(j.tag); return; }
          return _nfNotifVerify(j).then(function(res){
            if(res === false){ _nfNotifMark(j.tag); return; }
            var job = (res && typeof res === 'object') ? res : j;
            _nfShow(job.title, { body: job.body, tag: j.tag, url: job.url || j.url });
          });
        });
      }, Promise.resolve());
    }).catch(function(){});
  } catch(e){}
}

var _nfNotifStarted = false;
function _nfNotifQueueStart(){
  if(_nfNotifStarted) return;
  _nfNotifStarted = true;
  var rebuildAndRun = function(){
    try { _nfNotifQueueRebuild().then(function(){ try { _nfNotifQueueRun(); } catch(e){} }); }
    catch(e){ try { _nfNotifQueueRun(); } catch(e2){} }
  };
  setTimeout(rebuildAndRun, 2500);
  document.addEventListener('visibilitychange', function(){
    if(document.visibilityState === 'visible') rebuildAndRun();
  });
  /* §60 — al rientro in primo piano / al ritorno della rete: invio immediato */
  window.addEventListener('focus', function(){ rebuildAndRun(); });
  window.addEventListener('online', function(){ rebuildAndRun(); });
  window.addEventListener('pageshow', function(){ rebuildAndRun(); });
  /* §60 — polling leggero a 30s SOLO con app visibile */
  setInterval(function(){
    if(document.visibilityState === 'visible'){
      try { _nfNotifQueueRun(); } catch(e){}
    }
  }, 30 * 1000);
  try {
    if('serviceWorker' in navigator){
      navigator.serviceWorker.ready.then(function(reg){
        try {
          if(reg.periodicSync && reg.periodicSync.register){
            reg.periodicSync.register('ct-notif-check', { minInterval: 15 * 60 * 1000 }).catch(function(){});
          }
        } catch(e){}
        try { if(reg.active) reg.active.postMessage({ type: 'RUN_QUEUE' }); } catch(e){}
      }).catch(function(){});
    }
  } catch(e){}
}

/* Apertura della tab richiesta da notifica (postMessage) o da hash URL */
function _nfTabDaHash(){
  try {
    var h = String(location.hash || '').replace('#', '').toLowerCase().trim();
    if(!h) return;
    var map = { cal:'cal', calendario:'cal', ag:'ag', agenda:'ag', dash:'dash', home:'dash',
                comando:'comando', cmd:'comando', imp:'imp', impostazioni:'imp',
                rep:'rep', pers:'pers', turni:'turni', membri:'membri' };
    var t = map[h];
    if(t && typeof vaiBN === 'function'){
      setTimeout(function(){ try { vaiBN(t, 0); } catch(e){} }, 500);
    }
  } catch(e){}
}
try {
  if('serviceWorker' in navigator){
    navigator.serviceWorker.addEventListener('message', function(ev){
      var d = ev.data || {};
      if(d && d.type === 'OPEN_TAB' && d.tab){ try { vaiBN(d.tab, 0); } catch(e){} }
    });
  }
  window.addEventListener('hashchange', _nfTabDaHash);
} catch(e){}

function controllaNotifiche(){
  if(Notification.permission!=="granted")return;
  var me=lsG("ct_me",null);if(!me)return;
  if(typeof window._sanitizeMyPid === 'function') window._sanitizeMyPid(me);   // §26
  var prefs=lsG("ct_notif_prefs",{mattina:true,todo:true,agenda:true,festivi:true,preturno:true});
  if(prefs.preturno===false)return;
  var preMin=_nfAnticipoMin();   // §47 — ore di anticipo configurate
  if(preMin<=0)return;
  var T=_turniMieiUnici(lsG("ct_t",[]), me);
  var ORI={mattina:"06:00",pomeriggio:"14:00",notte:"22:00"};
  var now=new Date();
  for(var dayOff=0; dayOff<=1; dayOff++){
    var checkDate=new Date(now);checkDate.setDate(checkDate.getDate()+dayOff);
    var ds=checkDate.getFullYear()+'-'+('0'+(checkDate.getMonth()+1)).slice(-2)+'-'+('0'+checkDate.getDate()).slice(-2);
    T.filter(function(t){return t.data===ds;}).forEach(function(t){
      var orStr=(t.orario&&t.orario.split('-')[0].trim())||ORI[t.tipo]||"06:00";
      // FIX orario legale/solare: costruisci la data in ora locale, non UTC
      var parts=orStr.split(':');
      var turnoTime=new Date(ds.replace(/-/g,'/'));
      turnoTime.setHours(parseInt(parts[0],10),parseInt(parts[1],10),0,0);
      var diff=(turnoTime-now)/60000;
      /* §46 — tag DETERMINISTICO + registro invii: un solo avviso per turno
         (12h di finestra), identico a quello usato dalla push FCM. */
      var notifTag=_nfTagTurno(t);
      if(diff>0&&diff<=(preMin+5)&&!_nfNotifSeen(notifTag)){
        var titoloPre="\u23F0 C-Turni \u2014 Turno tra "+(diff>=60?Math.round(diff/60)+"h":Math.round(diff)+" min");
        var bodyPre="Turno "+(t.codice||t.tipo||'').toUpperCase()+" alle "+orStr;
        _nfShow(titoloPre,{ body: bodyPre, tag: notifTag, url:'./index.html#cal' });
      }
    });
  }
}

// Schedula in anticipo le push pre-turno su Firestore (funziona anche con app chiusa)
function schedulaPreTurniFirebase(){
  var sess=lsG("ct_session",null);
  if(!sess||!sess.userId||!window.FirebaseModule)return;
  var me=lsG("ct_me",null);if(!me)return;
  if(typeof window._sanitizeMyPid === 'function') window._sanitizeMyPid(me);   // §26
  var prefs=lsG("ct_notif_prefs",{preturno:true});
  if(prefs.preturno===false)return;
  var preMin=_nfAnticipoMin(); if(preMin<=0)return;
  var T=_turniMieiUnici(lsG("ct_t",[]), me);
  var ORI={mattina:"06:00",pomeriggio:"14:00",notte:"22:00"};
  var now=new Date();
  var todayKey=now.toISOString().slice(0,10);
  // Reset lista schedulati se è un nuovo giorno
  var lastDay=localStorage.getItem('ct_push_sched_day');
  if(lastDay!==todayKey){
    lsS("ct_push_scheduled",[]);
    localStorage.setItem('ct_push_sched_day',todayKey);
  }
  var scheduled=lsG("ct_push_scheduled",[]);
  // Controlla i prossimi 7 giorni
  for(var dayOff=0;dayOff<=6;dayOff++){
    var checkDate=new Date(now);checkDate.setDate(checkDate.getDate()+dayOff);
    var ds=checkDate.getFullYear()+'-'+('0'+(checkDate.getMonth()+1)).slice(-2)+'-'+('0'+checkDate.getDate()).slice(-2);
    T.filter(function(t){return t.data===ds;}).forEach(function(t){
      var orStr=(t.orario&&t.orario.split('-')[0].trim())||ORI[t.tipo]||"06:00";
      // Valida formato HH:MM — salta turni senza orario numerico (riposo, ferie, ecc.)
      if(!/^\d{1,2}:\d{2}$/.test(orStr))return;
      // FIX orario legale/solare: costruisci la data in ora locale, non UTC
      var _parts=orStr.split(':');
      var turnoTime=new Date(ds.replace(/-/g,'/'));
      turnoTime.setHours(parseInt(_parts[0],10),parseInt(_parts[1],10),0,0);
      if(isNaN(turnoTime.getTime()))return; // data non valida
      var scheduleAt=new Date(turnoTime.getTime()-(preMin*60000));
      if(scheduleAt<=now)return;
      // Chiave di dedup sull'IDENTITÀ del turno (pid/uid + data + tipo): evita
      // push duplicate quando lo stesso turno è presente con id diversi.
      var pushId=[String(t.pid||t.uid||t.ownerUid||''),t.data,t.tipo||'',preMin].join('_');
      if(scheduled.indexOf(pushId)!==-1)return;
      var titoloPre="\u23F0 C-Turni \u2014 Turno tra "+(preMin>=60?Math.round(preMin/60)+"h":preMin+" min");
      var bodyPre="Turno "+(t.codice||t.tipo||'').toUpperCase()+" alle "+orStr;
      window.FirebaseModule.schedulePush(sess.userId,titoloPre,bodyPre,scheduleAt.toISOString(),_nfTagTurno(t)).catch(function(){});
      scheduled.push(pushId);
    });
  }
  lsS("ct_push_scheduled",scheduled);
}


// ---- FERIE ----
var _ferieTemp=30;
function caricaSaldoFerie(){
  var me=lsG("ct_me",null);if(!me)return;
  caricaPoolLicenzeMe();
  renderFeriePoolOnImp();
  var fs=document.getElementById("ferie-saldo-n");
  if(fs){var fv=me.ferie||30;fs.textContent=fv;fs.style.color=fv<5?"var(--red)":fv<15?"var(--gold)":"var(--green)";}
  renderRecuperi();
  renderPermessiStudio();
}
function aggSeldoFerie_onImp(){caricaSaldoFerie();}
function aggiornaSaldoFerie(){caricaSaldoFerie();}
function aggiornaContatore(){
  var nEl=document.getElementById("ferie-saldo-n");
  if(!nEl)return;
  nEl.textContent=_ferieTemp;
  nEl.style.color=_ferieTemp>10?"var(--teal)":_ferieTemp>0?"var(--gold)":"var(--red)";
}

function getLicenzePool(pid){
  var P=lsG("ct_p",[]);
  // Confronto per id/uid con coerzione di tipo: `x.id===pid` falliva quando
  // l'id era numerico e il pid una stringa (o viceversa) → il pool risultava
  // vuoto e il contatore licenze non mostrava nulla.
  var p=P.find(function(x){return String(x.id)===String(pid)||(x.uid&&String(x.uid)===String(pid));});
  if(!p)return[];
  var pool=p.licenzePool||[];
  pool.sort(function(a,b){return a.anno-b.anno;});
  return pool;
}
function aggiungiRimanenzaAnnoUtente(){
  var me=lsG("ct_me",null);
  if(!me){toast("Devi essere loggato","err");return;}
  var annoStr=prompt("Anno della rimanenza? (es. 2025)");
  if(!annoStr)return;
  var anno=parseInt(annoStr);
  if(isNaN(anno)||anno<2000||anno>2100){toast("Anno non valido","err");return;}
  var giorniStr=prompt("Giorni di licenza rimanenti dal "+anno+"?");
  if(!giorniStr)return;
  var giorni=parseInt(giorniStr);
  if(isNaN(giorni)||giorni<1||giorni>365){toast("Numero giorni non valido","err");return;}
  var P=lsG("ct_p",[]);
  for(var i=0;i<P.length;i++){
    if(String(P[i].id)===String(me.id)||(me.uid&&String(P[i].uid)===String(me.uid))){
      var pool=P[i].licenzePool||[];
      var es=pool.find(function(x){return x.anno===anno;});
      if(es){
        ctConfirm('Esiste già rimanenza '+anno+' ('+es.giorni+' gg). Sostituire?', {title:'Rimanenza esistente', ico:'📅', ok:'Sostituisci'}).then(function(ok){
          if(!ok) return;
          es.giorni=giorni;
          lsS("ct_p",P); caricaPoolLicenzeMe(); caricaSaldoFerie();
          _syncFerieFirebase();
          toast('Rimanenza aggiornata','ok');
        });
        return;
      }else{
        pool.push({anno:anno,giorni:giorni});
      }
      pool.sort(function(a,b){return a.anno-b.anno;});
      P[i].licenzePool=pool;
      P[i].ferieRes=pool.reduce(function(s,x){return s+x.giorni;},0);
      me.ferie=P[i].ferieRes;
      lsS("ct_me",me);
      break;
    }
  }
  lsS("ct_p",P);
  caricaPoolLicenzeMe();
  caricaSaldoFerie();
  _syncFerieFirebase();
  toast("📅 Rimanenza "+anno+": "+giorni+" giorni salvata","ok");
}
function rimuoviRimanenzaAnno(pid,anno){
  ctConfirm('Rimuovere la rimanenza per l\'anno '+anno+'?', {title:'Rimuovi Rimanenza', ico:'🗑️', ok:'Rimuovi', danger:true}).then(function(ok){
    if(!ok) return;
    var P=lsG("ct_p",[]);
    for(var i=0;i<P.length;i++){
      if(String(P[i].id)===String(pid)||(P[i].uid&&String(P[i].uid)===String(pid))){
        P[i].licenzePool=(P[i].licenzePool||[]).filter(function(x){return x.anno!==anno;});
        P[i].ferieRes=P[i].licenzePool.reduce(function(s,x){return s+x.giorni;},0);
        var me=lsG("ct_me",null);
        if(me&&(String(me.id)===String(pid)||(me.uid&&String(me.uid)===String(pid)))){me.ferie=P[i].ferieRes;lsS("ct_me",me);}
        break;
      }
    }
    lsS("ct_p",P);
    caricaPoolLicenzeMe();
    caricaSaldoFerie();
    _syncFerieFirebase();
    toast("🏖️ Rimanenza "+anno+" eliminata","ok");
  });
}
function caricaPoolLicenzeMe(){
  var me=lsG("ct_me",null);
  if(!me)return;
  var el=document.getElementById("pool-licenze-me");
  if(!el)return;
  var P=lsG("ct_p",[]);
  var p=P.find(function(x){return x.id===me.id||x.uid===me.uid;});
  // Fallback: cerca anche in ct_users (Firebase sync)
  if(!p){
    var CU=lsG("ct_users",[]);
    var cu=CU.find(function(x){return x.uid===me.uid||x.id===me.id;});
    if(cu&&cu.licenzePool&&cu.licenzePool.length) p=cu;
  }
  // Fallback: usa ct_me direttamente
  if(!p&&me.licenzePool&&me.licenzePool.length) p=me;
  if(!p){el.innerHTML='<div style="font-size:11px;color:var(--txt2);text-align:center;padding:8px">Nessun profilo trovato</div>';return;}
  var pool=(p.licenzePool||[]).slice().sort(function(a,b){return a.anno-b.anno;});
  var annoC=new Date().getFullYear();
  if(!pool.length){
    el.innerHTML='<div style="font-size:11px;color:var(--txt2);padding:6px 0;text-align:center">Nessuna rimanenza &mdash; usa il tasto + per aggiungerne una</div>';
    return;
  }
  el.innerHTML=pool.map(function(x){
    var col=x.giorni<=5?"var(--red)":(x.anno<annoC?"var(--gold)":"var(--green)");
    var badge=x.anno<annoC?'<span style="font-size:9px;background:rgba(212,175,55,.15);color:var(--gold);padding:1px 6px;border-radius:10px;margin-left:6px">ANNO PREC.</span>':"";
    return '<div style="display:flex;align-items:center;gap:8px;padding:7px 10px;background:var(--bg);border-radius:9px;margin-bottom:5px">'
      +'<div style="flex:1">'
      +'<span style="font-size:13px;font-weight:700;color:'+col+'">'+x.anno+'</span>'
      +'<span style="font-size:11px;color:var(--txt2);margin-left:6px">'+x.giorni+' gg rimanenti</span>'
      +badge+'</div>'
      +'<button onclick="rimuoviRimanenzaAnno('+p.id+','+x.anno+')" style="background:none;border:none;color:var(--txt3);cursor:pointer;font-size:15px;padding:2px 4px;appearance:none;-webkit-appearance:none">🗑</button>'
      +'</div>';
  }).join("");
}

// --------------------------------------------------
// FERIE & LICENZE POOL MULTI-ANNO  v2.6.2
// (Aggiunto su base v2.5.9  funzioni vecchie intatte)
// --------------------------------------------------
var _annoEditCorrente = null;
var _giorniEditTemp   = 0;

function getFeriePool(pid){
  // Cerca in ct_p (fonte principale), poi ct_u, ct_users, ct_me
  var P=lsG("ct_p",[]);
  var p=P.find(function(x){return String(x.id)===String(pid)||(x.uid&&String(x.uid)===String(pid));});
  if(p&&p.licenzePool&&p.licenzePool.length)
    return p.licenzePool.slice().sort(function(a,b){return a.anno-b.anno;});
  // Fallback ct_u
  var U=lsG("ct_u",[]);
  var u=U.find(function(x){return String(x.id)===String(pid)||(x.uid&&String(x.uid)===String(pid));});
  if(u&&u.licenzePool&&u.licenzePool.length)
    return u.licenzePool.slice().sort(function(a,b){return a.anno-b.anno;});
  // Fallback ct_users (Firebase)
  var CU=lsG("ct_users",[]);
  var cu=CU.find(function(x){return String(x.id)===String(pid)||(x.uid&&String(x.uid)===String(pid));});
  if(cu&&cu.licenzePool&&cu.licenzePool.length)
    return cu.licenzePool.slice().sort(function(a,b){return a.anno-b.anno;});
  // Fallback ct_me
  var me=lsG("ct_me",null);
  if(me&&(String(me.id)===String(pid)||(me.uid&&String(me.uid)===String(pid)))&&me.licenzePool&&me.licenzePool.length)
    return me.licenzePool.slice().sort(function(a,b){return a.anno-b.anno;});
  return [];
}

function saveFeriePool(pid,pool,touchRef){
  pool.sort(function(a,b){return a.anno-b.anno;});
  /* §49 — ogni voce porta la sua `refDate` (data di riferimento del monte).
     Con `touchRef` (salvataggio/modifica dell'utente) la base si riallinea a
     oggi; altrimenti si conserva quella esistente e si completa solo se manca. */
  var _today = (typeof _oggi === 'function') ? _oggi() : new Date().toISOString().slice(0,10);
  pool = pool.map(function(x){
    var c = { anno: x.anno, giorni: x.giorni };
    var rd = (!touchRef && x.refDate) ? String(x.refDate).slice(0,10) : _today;
    c.refDate = /^\d{4}-\d{2}-\d{2}$/.test(rd) ? rd : _today;
    return c;
  });
  var tot=pool.reduce(function(s,x){return s+x.giorni;},0);
  // Salva in ct_u
  var U=lsG("ct_u",[]);
  var trovato=false;
  for(var i=0;i<U.length;i++){
    if(String(U[i].id)===String(pid)||(U[i].uid&&String(U[i].uid)===String(pid))){U[i].licenzePool=pool;U[i].ferie=tot;U[i].ferieRes=tot;trovato=true;break;}
  }
  if(!trovato){ U.push({id:pid,licenzePool:pool,ferie:tot,ferieRes:tot}); }
  lsS("ct_u",U);
  // Salva anche in ct_p (fonte primaria di getFeriePool) — evita che Firebase lo sovrascriva senza licenze
  var P=lsG("ct_p",[]);
  var trovatoP=false;
  for(var j=0;j<P.length;j++){
    if(String(P[j].id)===String(pid)||(P[j].uid&&String(P[j].uid)===String(pid))){P[j].licenzePool=pool;P[j].ferie=tot;P[j].ferieRes=tot;trovatoP=true;break;}
  }
  if(!trovatoP){ P.push({id:pid,licenzePool:pool,ferie:tot,ferieRes:tot}); }
  lsS("ct_p",P);
  // Aggiorna ct_me
  var me=lsG("ct_me",null);
  if(me&&(String(me.id)===String(pid)||(me.uid&&String(me.uid)===String(pid)))){me.licenzePool=pool;me.ferie=tot;me.ferieRes=tot;lsS("ct_me",me);}
  // Aggiorna UI
  var fs=document.getElementById("ferie-saldo-n");
  if(fs){fs.textContent=tot;fs.style.color=tot<5?"var(--red)":tot<15?"var(--gold)":"var(--green)";}
  var ft=document.getElementById("ferie-totale");
  if(ft){ft.textContent=tot+" gg";ft.style.color=tot<=5?"var(--red)":tot<=15?"var(--gold)":"var(--teal)";}
  // Aggiorna ANCHE il dettaglio per anno: senza questo il contatore restava
  // fermo al valore precedente dopo l'immissione/il consumo di un giorno
  // (bug "il contatore licenze non calcola quando vengono immesse").
  try {
    if (typeof renderFeriePool === 'function') renderFeriePool();
    if (typeof caricaPoolLicenzeMe === 'function') caricaPoolLicenzeMe();
  } catch(e){}
  // Sync Firebase
  _syncFerieFirebase();
}

function renderFeriePool(){
  var me=lsG("ct_me",null); if(!me)return;
  var el=document.getElementById("ferie-pool-list"); if(!el)return;
  var pool=getFeriePool(me.id);
  // fallback: leggi dal ct_me se ct_u non ha ancora il pool
  if(!pool.length&&me.licenzePool&&me.licenzePool.length){
    pool=me.licenzePool.slice().sort(function(a,b){return a.anno-b.anno;});
  }
  var annoC=new Date().getFullYear();
  var tot=pool.reduce(function(s,x){return s+x.giorni;},0);
  /* §48 — riepilogo dinamico: residui ad oggi / programmati / ancora liberi */
  try {
    var _summ = (typeof getFerieSummary === 'function') ? getFerieSummary(me.id) : null;
    var _sumEl = document.getElementById('ferie-summary');
    if(_sumEl && _summ){
      var _next = _summ.prossimaProgrammata ? _summ.prossimaProgrammata.split('-').reverse().join('/') : '';
      _sumEl.innerHTML = ''
        + '<div class="ferie-sum-row"><span class="ferie-sum-lbl">📉 Residui ad oggi</span>'
        +   '<span class="ferie-sum-val" style="color:var(--teal)">' + _summ.residueAttuali + ' gg</span></div>'
        + (_summ.programmate > 0
            ? '<div class="ferie-sum-row"><span class="ferie-sum-lbl">📅 Già programmati in calendario</span>'
              + '<span class="ferie-sum-val"><span class="ferie-sum-badge">' + _summ.programmate + ' gg</span></span></div>'
              + (_next ? '<div class="ferie-sum-sub">prossimo: ' + _next + '</div>' : '')
            : '<div class="ferie-sum-sub">Nessun giorno programmato in calendario</div>')
        + '<div class="ferie-sum-row"><span class="ferie-sum-lbl">✅ Ancora liberi da programmare</span>'
        +   '<span class="ferie-sum-val" style="color:var(--ios-accent, #007AFF)">' + _summ.libereReali + ' gg</span></div>'
        + '<div class="ferie-sum-note">Monte totale ' + _summ.monteTotale + ' gg · godute ' + _summ.godute + ' gg</div>';
      _sumEl.style.display = '';
    }
  } catch(e){}
  var maxGg=pool.length?Math.max.apply(null,pool.map(function(x){return x.giorni;})):1;
  if(maxGg===0)maxGg=1;
  var ft=document.getElementById("ferie-totale");
  if(ft){ft.textContent=tot+" gg";ft.style.color=tot<=5?"var(--red)":tot<=15?"var(--gold)":"var(--teal)";}
  var fs=document.getElementById("ferie-saldo-n");
  if(fs){fs.textContent=tot;fs.style.color=tot<5?"var(--red)":tot<15?"var(--gold)":"var(--green)";}
  if(!pool.length){
    el.innerHTML='<div style="text-align:center;font-size:12px;color:var(--txt2);padding:16px 0">Nessuna licenza &mdash; premi <strong>+ Aggiungi anno</strong></div>';
    return;
  }
  el.innerHTML=pool.map(function(x){
    var isOld=x.anno<annoC;
    var col=x.giorni<=5?"var(--red)":(isOld?"var(--gold)":"var(--green)");
    var pct=Math.round((x.giorni/maxGg)*100);
    var badge=isOld
      ?'<span style="font-size:9px;background:rgba(212,175,55,.15);color:var(--gold);padding:1px 7px;border-radius:10px;font-weight:700;margin-left:6px">PREC.</span>'
      :'<span style="font-size:9px;background:rgba(0,200,83,.12);color:var(--green);padding:1px 7px;border-radius:10px;font-weight:700;margin-left:6px">✔ ATTUALE</span>';
    return '<div style="background:var(--bg2);border-radius:12px;margin-bottom:8px;border:1px solid var(--border);overflow:hidden">'
      +'<div style="display:flex;align-items:center;gap:10px;padding:11px 13px;cursor:pointer" onclick="apriModificaAnno('+x.anno+')">'
      +'<div style="flex:1;min-width:0">'
      +'<div style="display:flex;align-items:center;flex-wrap:wrap;margin-bottom:2px">'
      +'<span style="font-size:13px;font-weight:800;color:var(--txt)">📅 '+x.anno+'</span>'+badge+'</div>'
      +'<div style="font-size:30px;font-weight:900;color:'+col+';line-height:1.1">'+x.giorni
      +'<span style="font-size:12px;font-weight:400;color:var(--txt2);margin-left:5px">giorni disponibili</span></div>'
      +'</div>'
      +'<button onclick="event.stopPropagation();eliminaAnnoPool('+x.anno+')" '
      +'style="background:rgba(200,16,46,.1);border:1px solid rgba(200,16,46,.25);color:var(--red);border-radius:9px;padding:7px 11px;cursor:pointer;font-size:14px;appearance:none;-webkit-appearance:none;flex-shrink:0">🗑</button>'
      +'</div>'
      +'<div style="height:5px;background:var(--bg);margin:0 13px 10px;border-radius:3px;overflow:hidden">'
      +'<div style="height:5px;width:'+pct+'%;background:'+col+';border-radius:3px;transition:width .5s ease"></div>'
      +'</div>'
      +'</div>';
  }).join("");
}

function apriAggiungiAnno(){
  var annoC=new Date().getFullYear();
  var old=document.getElementById('m-aggiungi-anno-bs');
  if(old)old.remove();
  var html=
    '<div id="m-aggiungi-anno-bs" style="display:flex;position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:99999;align-items:flex-end;justify-content:center;backdrop-filter:blur(3px)">'
    +'<div style="background:var(--card);border-radius:24px 24px 0 0;width:100%;max-width:520px;padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -8px 32px rgba(0,0,0,.4)">'
    +'<div style="width:36px;height:4px;background:var(--border2);border-radius:2px;margin:0 auto 16px"></div>'
    +'<div style="font-size:16px;font-weight:800;margin-bottom:16px">📅 Aggiungi anno licenze</div>'
    +'<div class="fg"><label>Anno</label>'
    +'<input type="number" id="aal-year" class="fc" value="'+annoC+'" min="2000" max="2100"></div>'
    +'<div class="fg"><label>Giorni disponibili</label>'
    +'<input type="number" id="aal-giorni" class="fc" value="30" min="0" max="365"></div>'
    +'<div style="display:flex;gap:10px;margin-top:4px">'
    +'<button class="btn btn-g" style="flex:1" onclick="document.getElementById(\'m-aggiungi-anno-bs\').remove()">Annulla</button>'
    +'<button class="btn btn-p" style="flex:1" onclick="_confermaAggiungiAnno()">➕ Aggiungi</button>'
    +'</div></div></div>';
  document.body.insertAdjacentHTML('beforeend',html);
}

function _confermaAggiungiAnno(){
  var me=lsG("ct_me",null);if(!me)return;
  var anno=parseInt((document.getElementById("aal-year")||{}).value);
  var giorni=parseInt((document.getElementById("aal-giorni")||{}).value);
  if(isNaN(anno)||anno<2000||anno>2100){toast("Anno non valido","err");return;}
  if(isNaN(giorni)||giorni<0||giorni>365){toast("Giorni non validi","err");return;}
  var pool=getFeriePool(me.id);
  var es=pool.find(function(x){return x.anno===anno;});
  if(es){
    es.giorni=giorni;
    toast("\u2714 Anno "+anno+" aggiornato: "+giorni+" gg","ok");
  } else {
    pool.push({anno:anno,giorni:giorni});
    toast("\u2714 Anno "+anno+": "+giorni+" gg aggiunti","ok");
  }
  saveFeriePool(me.id,pool,true);
  renderFeriePool();
  var bs=document.getElementById('m-aggiungi-anno-bs');
  if(bs)bs.remove();
}

function apriModificaAnno(anno){
  var me=lsG("ct_me",null);if(!me)return;
  var pool=getFeriePool(me.id);
  var entry=pool.find(function(x){return x.anno===anno;});
  if(!entry)return;
  _annoEditCorrente=anno;
  _giorniEditTemp=entry.giorni;
  var lbl=document.getElementById("popup-anno-label");
  var nEl=document.getElementById("popup-anno-n");
  var pop=document.getElementById("popup-anno");
  if(lbl)lbl.textContent="Anno "+anno;
  if(nEl){nEl.textContent=_giorniEditTemp;aggColorePopup();}
  if(pop){pop.style.display="block";setTimeout(function(){pop.scrollIntoView({behavior:"smooth",block:"nearest"});},100);}
}

function chiudiPopupAnno(){
  _annoEditCorrente=null;
  var pop=document.getElementById("popup-anno");
  if(pop)pop.style.display="none";
}

function stepAnnoEdit(d){
  _giorniEditTemp=Math.max(0,_giorniEditTemp+d);
  var nEl=document.getElementById("popup-anno-n");
  if(nEl){nEl.textContent=_giorniEditTemp;aggColorePopup();}
}

function aggColorePopup(){
  var nEl=document.getElementById("popup-anno-n");
  if(!nEl)return;
  nEl.style.color=_giorniEditTemp<=5?"var(--red)":_giorniEditTemp<=15?"var(--gold)":"var(--green)";
}

function salvaAnnoEdit(){
  if(_annoEditCorrente===null)return;
  var me=lsG("ct_me",null);if(!me)return;
  var pool=getFeriePool(me.id);
  var entry=pool.find(function(x){return x.anno===_annoEditCorrente;});
  if(entry)entry.giorni=_giorniEditTemp;
  saveFeriePool(me.id,pool,true);
  renderFeriePool();
  chiudiPopupAnno();
  toast("📅 Anno "+_annoEditCorrente+": "+_giorniEditTemp+" giorni salvati","ok");
}

function eliminaAnnoPool(anno){
  var me=lsG("ct_me",null);if(!me)return;
  var pool=getFeriePool(me.id).filter(function(x){return x.anno!==anno;});
  saveFeriePool(me.id,pool,true);
  renderFeriePool();
  toast("📅 Anno "+anno+" eliminato","ok");
}

function apriScalaManuale(){
  var me=lsG("ct_me",null);if(!me)return;
  var pool=getFeriePool(me.id);
  if(!pool.length){toast("Nessun anno nel pool — aggiungi prima un anno","err");return;}
  var annoC=new Date().getFullYear();
  // Preferisci l'anno più vecchio con giorni > 0 (FIFO)
  var target=pool.find(function(x){return x.giorni>0;})||pool[0];
  var opzioni=pool.map(function(x){
    return '<option value="'+x.anno+'"'+(x.anno===target.anno?' selected':'')+'>'+x.anno+' ('+x.giorni+' gg)</option>';
  }).join('');
  var html=
    '<div id="m-scala-manuale" style="display:flex;position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:10000;align-items:flex-end;justify-content:center;backdrop-filter:blur(3px)">'
    +'<div style="background:var(--card);border-radius:24px 24px 0 0;width:100%;max-width:520px;padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -8px 32px rgba(0,0,0,.4)">'
    +'<div style="width:36px;height:4px;background:var(--border2);border-radius:2px;margin:0 auto 16px"></div>'
    +'<div style="font-size:16px;font-weight:800;margin-bottom:4px">− Scala giorni manualmente</div>'
    +'<div style="font-size:11px;color:var(--txt2);margin-bottom:16px">Usa questa funzione per turni precedenti all\'iscrizione o correzioni manuali.</div>'
    +'<div class="fg"><label>Anno da scalare</label>'
    +'<select id="sm-anno" class="fc">'+opzioni+'</select></div>'
    +'<div class="fg"><label>Giorni da sottrarre</label>'
    +'<input type="number" id="sm-giorni" class="fc" value="1" min="1" max="365"></div>'
    +'<div class="fg"><label>Motivo (opzionale)</label>'
    +'<input type="text" id="sm-motivo" class="fc" placeholder="es. Ferie luglio 2024" maxlength="60"></div>'
    +'<div style="display:flex;gap:10px;margin-top:4px">'
    +'<button class="btn btn-g" style="flex:1" onclick="document.getElementById(\'m-scala-manuale\').remove()">Annulla</button>'
    +'<button class="btn btn-p" style="flex:1;background:var(--teal)" onclick="_salvaScalaManuale()">− Scala</button>'
    +'</div></div></div>';
  document.body.insertAdjacentHTML('beforeend',html);
}

function _salvaScalaManuale(){
  var me=lsG("ct_me",null);if(!me)return;
  var anno=parseInt((document.getElementById('sm-anno')||{}).value);
  var giorni=parseInt((document.getElementById('sm-giorni')||{}).value);
  var motivo=((document.getElementById('sm-motivo')||{}).value||'').trim();
  if(isNaN(anno)||isNaN(giorni)||giorni<=0){toast("Dati non validi","err");return;}
  var pool=getFeriePool(me.id);
  var entry=pool.find(function(x){return x.anno===anno;});
  if(!entry){toast("Anno non trovato nel pool","err");return;}
  if(giorni>entry.giorni){
    ctConfirm('Stai scalando '+giorni+' giorni ma ne hai solo '+entry.giorni+' per il '+anno+'. Continui?', {title:'Conferma Scala', ico:'⚠️', ok:'Continua'}).then(function(ok){
      if(!ok) return;
      entry.giorni=Math.max(0,entry.giorni-giorni);
      saveFeriePool(me.id,pool,true);
      renderFeriePool();
      _syncFerieFirebase();
      toast("Giorni scalati","ok");
    });
    return;
  }
  entry.giorni=Math.max(0,entry.giorni-giorni);
  saveFeriePool(me.id,pool,true);
  renderFeriePool();
  _syncFerieFirebase();
  document.getElementById('m-scala-manuale').remove();
  toast("🏖 Scalati "+giorni+" gg dal "+anno+(motivo?" — "+motivo:""),"ok");
}

function renderFeriePoolOnImp(){
  var me=lsG("ct_me",null);if(!me)return;
  // Migrazione: usa ct_u come storage pool
  var U=lsG("ct_u",[]);
  var u=U.find(function(x){return x.id===me.id;});
  if(u&&(!u.licenzePool||!u.licenzePool.length)){
    var annoC=new Date().getFullYear();
    var giorni=u.ferieRes||u.ferie||me.ferie||me.ferieRes||30;
    u.licenzePool=[{anno:annoC,giorni:giorni}];
    u.ferie=giorni; u.ferieRes=giorni;
    lsS("ct_u",U);
    me.licenzePool=u.licenzePool; me.ferie=giorni; me.ferieRes=giorni;
    lsS("ct_me",me);
  }
  renderFeriePool();
  renderRecuperi();
}

function stepFerie(delta){
  _ferieTemp=Math.max(0,_ferieTemp+delta);
  aggiornaContatore();
}
function salvaFerie(){
  var okEl=document.getElementById("ferie-ok");
  if(okEl)okEl.classList.remove("on");
  var me=lsG("ct_me",null);if(!me){toast("Devi essere loggato","err");return;}
  // Salva nel profilo utente
  me.ferieRes=_ferieTemp;
  lsS("ct_me",me);
  // Aggiorna anche in ct_u
  var U=lsG("ct_u",[]);
  for(var i=0;i<U.length;i++){
    if(String(U[i].id)===String(me.id)||(me.uid&&String(U[i].uid)===String(me.uid))){U[i].ferieRes=_ferieTemp;break;}
  }
  lsS("ct_u",U);
  // Aggiorna anche in ct_p se esiste (per id/uid: MAI per nome — un collega
  // con lo stesso nome avrebbe ricevuto il saldo dell'utente loggato)
  var P=lsG("ct_p",[]);
  for(var i=0;i<P.length;i++){
    if(String(P[i].id)===String(me.id)||(me.uid&&String(P[i].uid)===String(me.uid))){P[i].ferieRes=_ferieTemp;break;}
  }
  lsS("ct_p",P);
  renderPers();
  if(okEl){okEl.classList.add("on");setTimeout(function(){okEl.classList.remove("on");},3000);}
  toast("Saldo ferie salvato: "+_ferieTemp+" giorni","ok");
}


// ---- WIDGET TURNO OGGI ----
var _tipoIco={
  mattina:"🌅",pomeriggio:"☀️",ml:"🌄",pl:"🌤️",
  notte:"🌙",sera:"🌆",
  riposo:"🛋️",recupero:"♻️",recuperoOre:"⏱️",
  ferie:"🏖️",licenza:"📚",studio:"🎓","937":"🗓️",
  "104":"🛡️",ls:"⚕️",
  permesso:"📋",fest:"🎉",
  corso:"🏛️",esame:"📝"
};
var _tipoBg={
  mattina:"linear-gradient(135deg,#e65100 0%,#bf360c 100%)",
  ml:"linear-gradient(135deg,#e65100 0%,#bf360c 100%)",
  pomeriggio:"linear-gradient(135deg,#e65100 0%,#6a1a00 100%)",
  pl:"linear-gradient(135deg,#e65100 0%,#6a1a00 100%)",
  notte:"linear-gradient(135deg,#1a237e 0%,#0d1642 100%)",
  sera:"linear-gradient(135deg,#1a237e 0%,#0d1642 100%)",
  riposo:"linear-gradient(135deg,#1b5e20 0%,#0a2e0f 100%)",
  recupero:"linear-gradient(135deg,#1b5e20 0%,#0a2e0f 100%)",
  ferie:"linear-gradient(135deg,#006064 0%,#00272a 100%)",
  "937":"linear-gradient(135deg,#006064 0%,#00272a 100%)",
  licenza:"linear-gradient(135deg,#004d40 0%,#001a16 100%)",
  "104":"linear-gradient(135deg,#4a148c 0%,#1a0533 100%)",
  ls:"linear-gradient(135deg,#7f0000 0%,#3d0000 100%)",
  permesso:"linear-gradient(135deg,#880e4f 0%,#3d0020 100%)",
  fest:"linear-gradient(135deg,#880e4f 0%,#3d0020 100%)",
  corso:"linear-gradient(135deg,#0d47a1 0%,#051e45 100%)",
  esame:"linear-gradient(135deg,#0d47a1 0%,#051e45 100%)"
};
// Mappa codice turno ? tipo animazione
var _codiceToTipo={
  "M":"mattina","ML":"ml","P":"pomeriggio","PL":"pl",
  "N":"notte","S":"sera","R":"riposo","RR":"recupero",
  "CM":"cm","CML":"cml","CP":"cp","CPL":"cpl","OBBM":"obbm","OBBP":"obbp",
  "L":"ferie","LICSTU":"licenza","PSTUDIO":"studio","ESAME":"esame","CORSO":"corso",
  "FEST":"fest","104":"104","LS":"ls","937":"937"
};
// -- Mappa codice turno → tipo canonico ESATTO (ML ≠ M, PL ≠ P) --
// Condivisa da Calendario, Report e condivisione: garantisce che ogni
// tipologia di turno abbia sempre lo stesso colore e la stessa emoji.
var _CODICE_TO_TIPO = {
  'M':'mattina', 'ML':'ml', 'P':'pomeriggio', 'PL':'pl',
  'N':'notte', 'S':'sera', 'R':'riposo', 'RR':'recupero',
  'CM':'cm', 'CML':'cml', 'CP':'cp', 'CPL':'cpl',
  'OBBM':'obbm', 'OBBP':'obbp',
  'L':'ferie', 'LICSTU':'licenza', 'PSTUDIO':'studio', 'ESAME':'esame', 'CORSO':'corso',
  'FEST':'fest', '104':'104', 'LS':'ls', '937':'937', 'RECUPERO ORE':'recuperoOre'
};
// Etichette condivise per ogni tipologia di turno (usate dal Report)
var _TIPO_LABEL = {
  mattina:'Mattine (M)', ml:'Mattine lunghe (ML)', pomeriggio:'Pomeriggi (P)', pl:'Pomeriggi lunghi (PL)',
  notte:'Notti', sera:'Sere', riposo:'Riposi (R)', recupero:'Recuperi (RR)',
  ferie:'Licenze (L)', licenza:'Lic. Studio', studio:'Permessi studio (6h)',
  '937':'Lic. 937', '104':'Art. 104', ls:'Donaz./Malattia', permesso:'Permessi',
  fest:'Festivi', corso:'Corsi', esame:'Esami', recuperoOre:'Recupero ore', custom:'Custom',
  cm:'Consorziata mattina (CM)', cml:'Consorziata mattina lunga (CML)',
  cp:'Consorziata pomeriggio (CP)', cpl:'Consorziata pomeriggio lungo (CPL)',
  obbm:'Obbligo mattina (OBBM)', obbp:'Obbligo pomeriggio (OBBP)'
};
// Colori condivisi — identici a quelli del Calendario (prospetto turni)
var _TIPO_COLOR = {
  mattina:'#ff6d00', ml:'#ff8c00', pomeriggio:'#e65100', pl:'#d84000',
  notte:'#7c4dff', sera:'#5c35cc', riposo:'#00c853', recupero:'#d4af37',
  ferie:'#00bcd4', licenza:'#00bcd4', studio:'#00bcd4', '937':'#00bcd4',
  '104':'#9c27b0', ls:'#607d8b', permesso:'#e91e63', fest:'#ff9800',
  corso:'#2979ff', esame:'#795548', recuperoOre:'#00897b', custom:'#546e7a',
  cm:'#00897b', cml:'#00796b', cp:'#5e35b1', cpl:'#4527a0',
  obbm:'#ff9f43', obbp:'#4f9eff'
};
// Emoji condivise per ogni tipologia di turno
var _TIPO_ICO_EXT = {
  mattina:'\uD83C\uDF05', ml:'\uD83C\uDF04', pomeriggio:'\u2600\uFE0F', pl:'\uD83C\uDF24\uFE0F',
  notte:'\uD83C\uDF19', sera:'\uD83C\uDF06', riposo:'\uD83D\uDECB\uFE0F', recupero:'\u267B\uFE0F',
  ferie:'\uD83C\uDFD6\uFE0F', licenza:'\uD83D\uDCDA', studio:'\uD83C\uDF93', '937':'\uD83D\uDDD3\uFE0F',
  '104':'\uD83D\uDEE1\uFE0F', ls:'\u2695\uFE0F', permesso:'\uD83D\uDCCB', fest:'\uD83C\uDF89',
  corso:'\uD83C\uDFDB\uFE0F', esame:'\uD83D\uDCDD', recuperoOre:'\u23F1\uFE0F', custom:'\u2699\uFE0F',
  cm:'\uD83E\uDD1D', cml:'\uD83E\uDD1D', cp:'\uD83E\uDD1D', cpl:'\uD83E\uDD1D'
};
// Determina il tipo canonico di un turno (recupero-ore, codice esatto, altrimenti campo tipo)
function _tipoEffettivoTurno(t){
  if(!t) return 'altro';
  if(t.recuperoOre === true || String(t.codice||'').trim().toUpperCase() === 'RECUPERO ORE') return 'recuperoOre';
  // §42 — il codice può arrivare "sporco" (prefisso tecnico custom_/custom /custom-)
  var cod = _nfCodPulito(t.codice).toUpperCase();
  if(_CODICE_TO_TIPO[cod] !== undefined) return _CODICE_TO_TIPO[cod];
  // §42 — sigla definita dall'utente in ct_turni_custom → tipo 'custom'
  if(cod && _tcFindByCodice(cod)) return 'custom';
  var tp = String(t.tipo || '');
  if(/^custom[_\s-]+/i.test(tp)) return 'custom';
  return t.tipo || 'altro';
}

/* §42 — Normalizza una sigla: toglie il prefisso tecnico `custom_`/`custom `.
   Unico punto usato da visualizzazione, salvataggio e migrazione. */
function _nfCodPulito(cod){
  return String(cod == null ? '' : cod).replace(/^custom[_\s-]+/i, '').trim();
}

/* §42 — Turno lavorativo? (Conta come servizio, non come assenza.)
   Rispetta il flag esplicito, poi delega a tipo/codice. */
function _turnoLavorativo(t){
  if(!t) return false;
  if(t.lavorativo === true)  return true;
  if(t.lavorativo === false) return false;
  var tp = _tipoEffettivoTurno(t);
  if(tp === 'custom'){
    var tc = _tcFindByCodice(t.codice);
    if(tc && tc.lavorativo === false) return false;
    return true;                       // i personalizzati sono lavorativi di default
  }
  if(['mattina','ml','pomeriggio','pl','notte','sera','obb m','obbm','obbp','cm','cml','cp','cpl'].indexOf(tp) !== -1) return true;
  return false;                        // riposo, ferie, licenze, permessi, studio, fest, …
}

/* §42 — Turno consorziato (CM/CML/CP/CPL)? */
function _nfConsorziata(t){
  var cod = _nfCodPulito(t && t.codice).toUpperCase();
  if(['CM','CML','CP','CPL'].indexOf(cod) !== -1) return true;
  var tp = _tipoEffettivoTurno(t);
  return ['cm','cml','cp','cpl'].indexOf(tp) !== -1;
}

/* §42 — Migrazione una-tantum: toglie `custom_` dai codici già salvati.
   Non elimina né riscrive altro: solo il prefisso tecnico. */
function _nfMigraCodiciCustom(){
  try{
    var T = lsG('ct_t', []), chg = 0;
    if(T && T.length){
      T.forEach(function(t){
        if(!t) return;
        if(typeof t.codice === 'string'){
          var clean = _nfCodPulito(t.codice);
          if(clean !== t.codice){ t.codice = clean; chg++; }
        }
        if(typeof t.tipo === 'string' && /^custom[_\s-]+/i.test(t.tipo)){ t.tipo = 'custom'; chg++; }
        if(typeof t.codice === 'string' && t.codice){
          var tc = _tcFindByCodice(t.codice);
          if(tc && typeof t.lavorativo === 'undefined' && tc.lavorativo === false){ t.lavorativo = false; chg++; }
        }
      });
      if(chg){
        lsS('ct_t', T);
        try{ if(window.FirebaseModule && window.FirebaseModule.saveTurni) window.FirebaseModule.saveTurni(T); }catch(e){}
      }
    }
    var TC = lsG('ct_turni_custom', []), c2 = 0;
    if(TC && TC.length){
      TC.forEach(function(x){
        if(x && typeof x.codice === 'string'){
          var cl = _nfCodPulito(x.codice);
          if(cl !== x.codice){ x.codice = cl; c2++; }
        }
      });
      if(c2) lsS('ct_turni_custom', TC);
    }
    return chg + c2;
  }catch(e){ return 0; }
}
// ---- TURNI PERSONALIZZATI (ct_turni_custom) --------------------------
// Cerca la definizione di un turno personalizzato a partire dalla sua sigla
function _tcFindByCodice(codice){
  var c = _nfCodPulito(codice).toUpperCase();
  if(!c) return null;
  var list = lsG('ct_turni_custom', []);
  if(!list || !list.length) return null;
  for(var i=0;i<list.length;i++){
    if(String(list[i].codice||'').trim().toUpperCase() === c) return list[i];
  }
  return null;
}
// Se il turno è di tipo "custom" e la sigla è definita in ct_turni_custom
// restituisce la definizione (nome, colore, emoji, orari), altrimenti null
function _tcMetaTurno(t){
  if(!t) return null;
  if(_tipoEffettivoTurno(t) !== 'custom') return null;
  return _tcFindByCodice(t.codice);
}
// Estrae il colore pieno (hex) dalla palette dei turni personalizzati (_TC_COLORI)
function _tcSolid(col){
  var g = (typeof _TC_COLORI !== 'undefined' && _TC_COLORI[col]) ? _TC_COLORI[col] : '';
  var m = /#([0-9a-fA-F]{6})/.exec(g);
  return m ? ('#'+m[1]) : _TIPO_COLOR.custom;
}
// Sostituisce l'orario di un turno con quello del turno personalizzato (se definito)
function _tcOrarioTurno(t){
  var tc = _tcMetaTurno(t);
  if(tc && tc.oraIn && tc.oraFi) return tc.oraIn+'-'+tc.oraFi;
  return null;
}

// -- Helper ANTI-OMONIMIA: normalizza un nome ("Rossi Mario" → "rossi mario")
function _nomeFullNorm(str){
  return String(str||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
}

// -- Helper ANTI-OMONIMIA ----------------------------------------------
// Conta quante PERSONE DISTINTE in rubrica (ct_p + ct_users) hanno lo stesso
// nome completo dell'utente loggato. Ritorna:
//   1 → il nome completo identifica una sola persona (match per nome sicuro)
//   2+ → esistono omonimi: il match per nome NON è affidabile (usare solo uid/pid)
// Le voci dello stesso utente (stesso uid / stesso id) contano una sola volta.
function _nomeOmonimi(me){
  try{
    if(!me || !me.nome || !me.cognome) return 0;
    var mine = _nomeFullNorm((me.nome||'') + ' ' + (me.cognome||''));
    if(!mine) return 0;
    var P = lsG('ct_p', []).concat(lsG('ct_users', []));
    var visti = {}, n = 0;
    for(var i = 0; i < P.length; i++){
      var p = P[i];
      if(!p) continue;
      var pn = _nomeFullNorm((p.nome||'') + ' ' + (p.cognome||''));
      if(!pn || pn !== mine) continue;
      var key = p.uid ? ('u:'+p.uid) : (p.id != null ? ('i:'+p.id) : ('k:'+i));
      if(visti[key]) continue;
      visti[key] = 1; n++;
    }
    return n;
  } catch(e){ return 0; }
}

// -- Helper STRICT ANTI-OMONIMIA ---------------------------------------
// (definita più sotto, dopo _isMyTurno — vedi _isMioTurnoStrict)

// -- AMBIGUITÀ DEL NOME (nome di battesimo condiviso) -------------------
// `_nomeOmonimi` conta solo i NOMI COMPLETI identici. Il caso reale che ha
// causato i turni/notifiche di un altro collega sul proprio account è però
// "stesso NOME, cognome diverso": per il matching per nome anche quel caso è
// ambiguo, perché un turno può riportare solo il nome di battesimo.
function _nomeAmbigui(me){
  try{
    if(!me || !me.nome) return false;
    if(_nomeOmonimi(me) > 1) return true;                 // nome completo duplicato
    var mio = _nomeFullNorm((me.nome||'') + ' ' + (me.cognome||''));
    var primo = _nomeFullNorm(me.nome).split(' ')[0] || '';
    if(!primo) return false;
    var P = lsG('ct_p', []).concat(lsG('ct_users', []));
    for(var i=0;i<P.length;i++){
      var p = P[i]; if(!p) continue;
      var pn = _nomeFullNorm((p.nome||'') + ' ' + (p.cognome||''));
      if(!pn || pn === mio) continue;                     // sono io / mia copia
      if(_nomeFullNorm(p.nome).split(' ')[0] === primo) return true;  // omonimo di nome
    }
    return false;
  } catch(e){ return true; }   // in dubbio: non fidarsi del nome
}

// Il nome della persona contiene il mio nome E il mio cognome (ordine libero)?
// Serve a distinguere due record che rivendicano lo stesso uid o a validare un
// pid che punta a una persona senza uid.
function _nfNomeCombacia(p, me){
  var a = _nomeFullNorm(((p && p.nome) || '') + ' ' + ((p && p.cognome) || ''));
  var n = _nomeFullNorm((me && me.nome) || '');
  var c = _nomeFullNorm((me && me.cognome) || '');
  if(!a || (!n && !c)) return true;            // niente su cui discriminare
  if(n && a.indexOf(n) === -1) return false;   // il mio nome non compare
  if(c && a.indexOf(c) === -1) return false;   // il mio cognome non compare
  return true;
}

// -- IDENTITÀ: il pid salvato deve appartenere DAVVERO all'utente -------
// `ct_my_pid` veniva scritto dalle vecchie build quando il match avveniva per
// nome: con un collega omonimo il pid salvato poteva essere il SUO, e da quel
// momento dashboard e notifiche pescavano i suoi turni. Qui il pid viene
// validato contro l'uid e il nome completo; se non è dimostrabile, si scarta.
function _nfPidValido(pid, me){
  if(pid === undefined || pid === null || pid === '') return false;
  if(!me) return false;
  if(String(me.uid||'') && String(pid) === String(me.uid)) return true;
  var P = lsG('ct_p', []).concat(lsG('ct_users', []));
  var p = null;
  for(var i=0;i<P.length;i++){
    var c = P[i]; if(!c) continue;
    if(String(c.id) === String(pid) || (c.uid && String(c.uid) === String(pid))) { p = c; break; }
  }
  if(!p) return true;                       // pid non risolvibile: non smentibile
  if(me.uid && p.uid) return String(p.uid) === String(me.uid) && _nfNomeCombacia(p, me);
  // record senza uid (import Excel): confronto sul nome completo, se noto
  return _nfNomeCombacia(p, me);
}

// ══ §26 · IDENTITÀ — sanificazione forzata del pid + nome completo ═══════
// `_sanitizeMyPid(me)` è la FONTE DI VERITÀ dell'identità: allinea sempre
// ct_my_pid/me.myPid alla persona con lo stesso uid (o, senza uid, all'unica
// persona con nome+cognome COMPLETI identici) e scarta un pid che appartenga a
// un omonimo con cognome diverso. Va chiamata prima di ogni lettura di turni
// "miei" (widget, hero card, notifiche, schedulazioni push).
window._sanitizeMyPid = function(me) {
  if (!me) return '';
  var P = lsG('ct_p', []);
  var norm = function(v){ return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(); };
  var n = norm(me.nome), c = norm(me.cognome);
  var full1 = (c && n) ? (c + ' ' + n) : '';
  var full2 = (c && n) ? (n + ' ' + c) : '';

  // 1. persona collegata allo STESSO uid (match esatto)
  var pMatch = me.uid ? P.find(function(p){ return p && p.uid && String(p.uid) === String(me.uid); }) : null;

  // 2. senza uid: solo nome+cognome completi ed esatti, e solo se il candidato è UNICO
  if (!pMatch && full1) {
    var cands = P.filter(function(p){
      var pn = norm(p && p.nome);
      return pn && (pn === full1 || pn === full2);
    });
    if (cands.length === 1) pMatch = cands[0];
  }

  // 3. il ct_my_pid salvato appartiene per errore a un omonimo? lo elimino
  var curPid = localStorage.getItem('ct_my_pid');
  if (curPid) {
    var pCur = P.find(function(p){ return p && String(p.id) === String(curPid); });
    if (pCur) {
      var pCurNorm = norm(pCur.nome);
      var uidMismatch  = pCur.uid && me.uid && String(pCur.uid) !== String(me.uid);
      var nameMismatch = full1 && pCurNorm !== full1 && pCurNorm !== full2;
      if (uidMismatch || nameMismatch) {
        localStorage.removeItem('ct_my_pid');
        curPid = '';
        _nfPidCache = { key: null, val: '' };
      }
    }
  }

  // 4. allineo al match affidabile
  if (pMatch && pMatch.id != null) {
    var cleanPid = String(pMatch.id);
    localStorage.setItem('ct_my_pid', cleanPid);
    if (String(me.myPid || '') !== cleanPid) { me.myPid = cleanPid; lsS('ct_me', me); }
    _nfPidCache = { key: null, val: '' };
    return cleanPid;
  }
  return curPid || '';
};

// Nome + Cognome SEMPRE completi (nickname solo come ultima risorsa).
// Se `me.cognome` è vuoto lo recupera da ct_users e poi da ct_p (stesso uid).
window._getNomeCognomeUtente = function(me) {
  if (!me) return '—';
  var n = String(me.nome || '').trim();
  var c = String(me.cognome || '').trim();
  if (!c && me.uid) {
    var u = (lsG('ct_users', []) || []).find(function(x){ return x && x.uid === me.uid; });
    if (u && u.cognome) c = String(u.cognome).trim();
  }
  if (!c && me.uid) {
    var p = (lsG('ct_p', []) || []).find(function(x){ return x && x.uid === me.uid; });
    if (p) {
      var pn = String(p.nome || '').trim();
      if (pn && n && pn.toLowerCase().indexOf(n.toLowerCase()) === 0) {
        var resto = pn.slice(n.length).trim();   // "Mario Rossi" → "Rossi"
        if (resto) c = resto;
      }
    }
  }
  var full = ((n + ' ' + c).trim());
  if (full) return full;
  return me.nickname || n || '—';
};

// Guardia anti-omonimo sui turni: se il turno dichiara un nome completo che non
// è il mio (cognome diverso), non può essere mio QUALUNQUE sia il pid.
function _nfTurnoDiAltroNome(t, me){
  if(!t || !me || !t.pnome || !me.nome || !me.cognome) return false;
  var norm = function(v){ return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(); };
  var pn = norm(t.pnome);
  if(!pn || pn.indexOf(' ') === -1) return false;   // solo nome di battesimo: non discriminante
  var n = norm(me.nome), c = norm(me.cognome);
  if(!n || !c) return false;
  return pn !== norm(c + ' ' + n) && pn !== norm(n + ' ' + c);
}


// Memoizzato: `_isMyTurno` viene chiamata per ogni turno a ogni render.
var _nfPidCache = { key: null, val: '' };
function _nfMioPid(me){
  var cand = (me && me.myPid) || localStorage.getItem('ct_my_pid') || '';
  if(!cand) return '';
  var key = String(cand) + '|' + String((me && me.uid) || '') + '|' + lsG('ct_p', []).length + '|' + lsG('ct_users', []).length;
  if(_nfPidCache.key === key) return _nfPidCache.val;
  var out = '';
  if(_nfPidValido(cand, me)) out = String(cand);
  else {
    try { localStorage.removeItem('ct_my_pid'); } catch(e){}
    if(me && me.myPid){ try { delete me.myPid; lsS('ct_me', me); } catch(e){} }
  }
  _nfPidCache = { key: key, val: out };
  return out;
}

// Ripara all'avvio un `ct_my_pid` sbagliato (eredità di build precedenti),
// ricavandolo dalla rubrica SOLO tramite uid, mai tramite nome.
function _nfSanificaIdentita(){
  try{
    var me = lsG('ct_me', null); if(!me) return;
    // 1) FONTE DI VERITÀ: se in rubrica esiste la persona collegata al MIO uid,
    //    il pid DEVE essere quello. Sovrascrive sempre eventuali id ereditati da
    //    build precedenti (era la causa dei turni di un omonimo su dashboard e
    //    notifiche). Con più record sullo stesso uid decide il nome completo.
    if(me.uid){
      var P = lsG('ct_p', []);
      var cands = P.filter(function(x){ return x && String(x.uid) === String(me.uid); });
      var p = null;
      if(cands.length === 1) p = cands[0];
      else if(cands.length > 1){
        var combaci = cands.filter(function(x){ return _nfNomeCombacia(x, me); });
        if(combaci.length === 1) p = combaci[0];
        else if(combaci.length > 1){
          var byIdc = combaci.filter(function(x){ return me.id !== undefined && String(x.id) === String(me.id); });
          p = byIdc.length === 1 ? byIdc[0] : combaci[0];
        } else {
          var byId = cands.filter(function(x){ return me.id !== undefined && String(x.id) === String(me.id); });
          p = byId.length === 1 ? byId[0] : null;
        }
      }
      if(p && p.id !== undefined && p.id !== null && p.id !== ''){
        var pidStr = String(p.id);
        if(String(me.myPid || '') !== pidStr){ me.myPid = p.id; lsS('ct_me', me); }
        if(localStorage.getItem('ct_my_pid') !== pidStr){ localStorage.setItem('ct_my_pid', pidStr); }
        _nfPidCache = { key: null, val: '' };   // invalida la memoizzazione
        return;
      }
    }
    // 2) Nessun legame con un uid: ripulisco un pid non dimostrabile
    var ls = localStorage.getItem('ct_my_pid');
    if(ls && !_nfPidValido(ls, me)){ localStorage.removeItem('ct_my_pid'); }
    if(me.myPid && !_nfPidValido(me.myPid, me)){ delete me.myPid; lsS('ct_me', me); }
    _nfPidCache = { key: null, val: '' };
  } catch(e){}
}

// -- Helper: riconosce se un turno appartiene all'utente loggato --
// Controlla pid numerico, uid Firebase, ct_my_pid, e — solo in casi non
// ambigui — il nome completo (mai con omonimi in reparto).
function _isMyTurno(t, me) {
  // REGOLA UNICA (§25): identità SOLO per uid/pid, esattamente come il
  // Calendario. Il vecchio fallback sul nome (t.pnome vs me.nome/me.cognome) è
  // stato RIMOSSO: con un collega omonimo (stesso nome, cognome diverso)
  // agganciava i SUOI turni e sovrascriveva `ct_my_pid`/`me.myPid`.
  // Qui non si scrive mai identità: la funzione è pura.
  return _isMioTurnoStrict(t, me);
}

// -- Match STRETTO di proprietà del turno (identico al Calendario):
//    solo pid / uid / ownerUid, NESSUN fallback sul nome → niente omonimie.
function _isMioTurnoStrict(t, me){
  if(!t || !me) return false;
  // §26 — Guardia anti-omonimo: un turno che dichiara un nome completo diverso
  // dal mio (stesso nome, cognome diverso) non è mio, qualunque pid riporti.
  if(_nfTurnoDiAltroNome(t, me)) return false;
  var myPid = _nfMioPid(me);                              // validato (§ identità)
  var myUid = me.uid || me.id || '';                       // come il calendario
  var meId  = (me.id===undefined||me.id===null||me.id==='') ? '' : String(me.id);
  var tPid  = (t.pid===undefined||t.pid===null||t.pid==='') ? '' : String(t.pid);
  var tUid  = String(t.ownerUid||t.uid||t.userId||'');
  if(tPid){
    if(myPid && tPid===String(myPid)) return true;
    if(myUid && tPid===String(myUid)) return true;
    if(meId && tPid===meId) return true;
  }
  if(tUid && ((myUid && tUid===String(myUid)) || (meId && tUid===meId))) return true;
  // Risolvi la persona reale dell'utente da ct_p (per uid/id, mai per nome)
  var _P = lsG('ct_p', []);
  if(_P && _P.length){
    var _pMe = null;
    if(me.uid) _pMe = _P.find(function(p){ return p.uid===me.uid; });
    if(!_pMe && meId) _pMe = _P.find(function(p){ return String(p.id)===meId; });
    if(_pMe && tPid && String(_pMe.id)===tPid) return true;
  }
  return false;
}

// -- Match per Report/PDF: prima uid/pid (come _isMyTurno), poi il fallback
//    sul nome completo — ma SOLO se quel nome non è ambiguo (nessun omonimo).
//    Usato sia da renderRepData() sia da esportaPDF() così i numeri del PDF
//    coincidono sempre con quelli mostrati a schermo (nessuna divergenza).
function _isMioTurnoReport(t, me){
  if(!t || !me) return false;
  if(_isMyTurno(t, me)) return true;
  if(!me.nome && !me.cognome) return false;
  if(t.pid || t.uid || t.ownerUid) return false;   // identità dichiarata: fa fede il pid
  if(_nomeAmbigui(me)) return false;               // omonimia (anche di solo nome) → contano solo uid/pid
  var meN  = ((me.cognome||'')+' '+(me.nome||'')).toLowerCase().replace(/\s+/g,' ').trim();
  var meN2 = ((me.nome||'')+' '+(me.cognome||'')).toLowerCase().replace(/\s+/g,' ').trim();
  var tN   = String(t.pnome||'').toLowerCase().replace(/\s+/g,' ').trim();
  return !!(tN && (tN===meN || tN===meN2));
}

// -- Helper: turno di "servizio" (non un permesso/assenza personale) --
var _TIPI_PERSONALI_MIO = ['riposo','ferie','recupero','licenza','permesso','studio','937','104','ls','fest'];
function _isServizioTurno(t){
  if(!t) return false;
  if(t.categoria_evento) return t.categoria_evento==='servizio';
  return _TIPI_PERSONALI_MIO.indexOf(t.tipo)===-1;
}
// -- Turno del giorno dell'utente: se ha più voci nello stesso giorno,
//    dà priorità al turno di servizio rispetto a ferie/licenze/riposo --
function _mioTurnoDelGiorno(T, me, ds){
  if(!T || !me) return null;
  // Match STRETTO (come il Calendario): solo pid/uid, nessun fallback sul nome,
  // così non si aggancia un collega omonimo (stesso nome, cognome diverso).
  var miei = T.filter(function(t){ return t && t.data===ds && _isMioTurnoStrict(t,me); });
  if(!miei.length) return null;
  for(var i=0;i<miei.length;i++){ if(_isServizioTurno(miei[i])) return miei[i]; }
  return miei[0];
}

function aggiornaWidget(){
  var me=lsG("ct_me",null);
  if(me && typeof window._sanitizeMyPid === 'function') window._sanitizeMyPid(me);   // §26
  var w=document.getElementById("widget-oggi");
  if(!me||!w)return;
  var _now=new Date();
  var oggi=_now.getFullYear()+'-'+('0'+(_now.getMonth()+1)).slice(-2)+'-'+('0'+_now.getDate()).slice(-2);
  var T=lsG("ct_t",[]);
  var mioTurno=_mioTurnoDelGiorno(T,me,oggi);  var inner=document.getElementById("w-inner");

  // Popola sempre avatar e nome utente
  var wAva=document.getElementById("w-ava");
  if(wAva){
    if(me.ava){
      wAva.style.backgroundImage="url("+me.ava+")";
      wAva.style.backgroundSize="cover";
      wAva.style.backgroundPosition="center";
      wAva.innerHTML="";
    } else {
      wAva.style.backgroundImage="";
      var _nomeAva=me.nickname||me.nome||"";
      var ini=((_nomeAva.charAt(0))+(me.cognome||"").charAt(0)).toUpperCase()||"\uD83D\uDC64";
      wAva.innerHTML="<span style=\"font-size:18px;font-weight:800;color:#fff\">"+ini+"</span>";
    }
  }
  var wNome=document.getElementById("w-nome-utente");
  if(wNome) wNome.textContent = (typeof window._getNomeCognomeUtente === 'function')
    ? window._getNomeCognomeUtente(me)
    : (me.nickname || (((me.nome||"")+" "+(me.cognome||"")).trim()||me.nome||""));

  var titoloTipoMap={
    mattina:"Mattina",ml:"Mattina Lunga",pomeriggio:"Pomeriggio",pl:"Pomeriggio Lungo",
    notte:"Notte",sera:"Sera",riposo:"Riposo",recupero:"Recupero Riposo",
    ferie:"Ferie","937":"Licenza 937",licenza:"Lic. Studio",studio:"Permesso studio",
    "104":"Art. 104","ls":"Donaz. Sangue / Malattia",
    permesso:"Permesso",fest:"Festivit",corso:"Corso",esame:"Esame",
    obbm:"Obbligatorio Mattina",obbp:"Obbligatorio Pomeriggio"
  };
  // Risolvi tipo da codice se disponibile
  var tipoRisolto = mioTurno ? (_codiceToTipo[mioTurno.codice] || mioTurno.tipo) : "riposo";

  // Rimuovi vecchie classi animazione
  if(inner){
    inner.className=inner.className.replace(/\bwdg-anim-\S+/g,"").trim();
    inner.classList.add("wdg-anim-"+tipoRisolto);
  }

  if(mioTurno){
    w.style.display="block";
    if(inner&&_tipoBg[tipoRisolto])inner.style.background=_tipoBg[tipoRisolto];
    var ico=_tipoIco[tipoRisolto]||"📅";
    document.getElementById("w-ico").innerHTML=ico;
    document.getElementById("w-bg-ico").innerHTML=ico;
    document.getElementById("w-tipo").textContent=titoloTipoMap[tipoRisolto]||mioTurno.tipo;
    document.getElementById("w-orario").textContent=mioTurno.orario||"";
    document.getElementById("w-codice").textContent=mioTurno.codice||"";
    if(mioTurno.note){
      document.getElementById("w-nota").textContent=mioTurno.note;
      document.getElementById("w-nota").style.display="block";
    }
  }else{
    w.style.display="block";
    if(inner) inner.style.background="linear-gradient(135deg,#1a3a6e 0%,#0a1628 100%)";
    // Se la sync Firebase è ancora in corso, non mostrare "Riposo" prematuramente
    if(window._widgetSyncPending) {
      document.getElementById("w-ico").innerHTML="?";
      document.getElementById("w-bg-ico").innerHTML="?";
      document.getElementById("w-tipo").textContent="Sincronizzazione...";
      document.getElementById("w-orario").textContent="Caricamento turni in corso";
      document.getElementById("w-codice").textContent="";
    } else {
      document.getElementById("w-ico").innerHTML="🛋️";
      document.getElementById("w-bg-ico").innerHTML="🛋️";
      document.getElementById("w-tipo").textContent="Riposo";
      document.getElementById("w-orario").textContent="Nessun turno assegnato";
      document.getElementById("w-codice").textContent="";
    }
  }

  // Colleghi in servizio oggi (escludi me stesso)
  // §25: esclusione SOLO con il match rigoroso (uid/pid), lo stesso del
  // Calendario: niente confronti per nome che confondevano gli omonimi.
  var _pidMio = _nfMioPid(me);
  var turniOggi=T.filter(function(t){
    if(t.data!==oggi) return false;
    if(_isMioTurnoStrict(t, me)) return false;
    return true;
  });
  var wColWrap=document.getElementById("w-colleghi-wrap");
  var wCol=document.getElementById("w-colleghi");
  if(wCol && turniOggi.length>0){
    var P=lsG("ct_p",[]);
    wCol.innerHTML=turniOggi.map(function(t){
      // FIX punto interrogativo: cerca per id, uid o nome diretto dal turno
      var p=P.find(function(x){return x.id===t.pid||x.uid===t.pid;});
      var nomeBreve=p?(p.nome||''):(t.pnome||t.nome||'');
      if(!nomeBreve)return ''; // salta se non c'è proprio nessun nome
      var ini=nomeBreve.charAt(0).toUpperCase()+(p&&p.cognome?p.cognome.charAt(0).toUpperCase():'');
      var icoT=_TURNO_ICO_HERO[_tipoEffettivoTurno(t)]||_tipoIco[t.tipo]||"📅";
      return "<div style=\"display:flex;align-items:center;gap:4px;background:rgba(255,255,255,.1);border-radius:20px;padding:3px 8px 3px 4px\">"+
        "<div style=\"width:20px;height:20px;border-radius:50%;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:800;flex-shrink:0\">"+ini+"</div>"+
        "<span style=\"font-size:10px;font-weight:600;opacity:.9\">"+nomeBreve+"</span>"+
        "<span style=\"font-size:11px\">"+icoT+"</span>"+
        "</div>";
    }).filter(Boolean).join("");
    if(wColWrap) wColWrap.style.display=wCol.innerHTML?"block":"none";
  } else {
    if(wColWrap) wColWrap.style.display="none";
  }
  // Aggiorna Hero Card e Ambient Glow
  if(typeof aggiornaHeroCard === 'function') aggiornaHeroCard();
  // Aggiorna Squadra Ibrida
  if(typeof aggiornaSquadra === 'function') aggiornaSquadra();
}

// ---- HERO CARD + AMBIENT GLOW (Task 1 & 2) ----
var _TURNO_ATMOSFERA = {
  mattina:'alba', ml:'alba',
  pomeriggio:'tramonto', pl:'tramonto',
  notte:'crepuscolo', sera:'crepuscolo',
  riposo:'riposo', recupero:'riposo', ferie:'oasi',
  '937':'oasi', '104':'oasi', ls:'oasi', licenza:'oasi',
  permesso:'oasi', fest:'oasi', corso:'oasi', esame:'oasi',
  obbm:'alba', obbp:'tramonto',
  cm:'alba', cml:'alba', cp:'tramonto', cpl:'tramonto', custom:'alba'
};
var _TURNO_ICO_HERO = {
  mattina:'🌅', ml:'🌄', pomeriggio:'☀️', pl:'🌤️',
  notte:'🌙', sera:'🌆', riposo:'🛋️', recupero:'♻️',
  ferie:'🏖️', '937':'🗓️', '104':'🛡️', ls:'⚕️',
    licenza:'📚', studio:'🎓', permesso:'📋', fest:'🎉', corso:'🏛️', esame:'📝', recuperoOre:'⏱️',
  obbm:'🔶', obbp:'🔷',
  cm:'🤝', cml:'🤝', cp:'🤝', cpl:'🤝', custom:'⚙️'
};
var _TURNO_SIGLA = {
  mattina:'M', ml:'ML', pomeriggio:'P', pl:'PL',
  notte:'N', sera:'S', riposo:'R', recupero:'RR',
  ferie:'F', '937':'937', '104':'104', ls:'LS',
    licenza:'LIC', studio:'PS', permesso:'PER', fest:'FEST', corso:'COR', esame:'ES',
  obbm:'OBBM', obbp:'OBBP',
  cm:'CM', cml:'CML', cp:'CP', cpl:'CPL', custom:'CUS'
};

function aggiornaHeroCard(){
  var me = lsG('ct_me', null);
  if(!me) return;
  if(typeof window._sanitizeMyPid === 'function') window._sanitizeMyPid(me);   // §26

  // -- Recupero foto robusto: ct_me → ct_session → ct_p --
  var ava = me.ava || me.fotoURL || null;
  if(!ava) {
    var sess = lsG('ct_session', null);
    if(sess && (sess.ava || sess.fotoURL)) ava = sess.ava || sess.fotoURL;
  }
  if(!ava) {
    var P = lsG('ct_p', []);
    var myPid = localStorage.getItem('ct_my_pid');
    var pMe = P.find(function(p){ return p.uid === me.uid || String(p.id) === String(myPid); });
    if(pMe && pMe.ava) ava = pMe.ava;
  }

  var now = new Date();
  var oggi = now.getFullYear()+'-'+('0'+(now.getMonth()+1)).slice(-2)+'-'+('0'+now.getDate()).slice(-2);
  var T = lsG('ct_t', []);
  var mioTurno = _mioTurnoDelGiorno(T, me, oggi);
  // §42 — tipo canonico (gestisce custom_/consorziati) invece della sola mappa
  var _tipoMio = mioTurno ? _tipoEffettivoTurno(mioTurno) : 'riposo';
  var tipo = mioTurno ? (_codiceToTipo[_nfCodPulito(mioTurno.codice).toUpperCase()] || _tipoMio || mioTurno.tipo || 'riposo') : 'riposo';

  // Atmosfera
  var atmosfera = _TURNO_ATMOSFERA[tipo] || 'riposo';
  document.body.setAttribute('data-atmosfera', atmosfera);

  // Saluto contestuale
  var h = now.getHours();
  var saluto = h < 12 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
  var nomeCompleto = (typeof window._getNomeCognomeUtente === 'function')
    ? window._getNomeCognomeUtente(me)
    : (me.nickname || (((me.nome || '') + ' ' + (me.cognome || '')).trim()) || '—');
  var greetSub = document.getElementById('hero-greeting-sub');
  var greetName = document.getElementById('hero-greeting-name');
  if(greetSub) greetSub.textContent = saluto;
  if(greetName) greetName.textContent = nomeCompleto;
  // Grado nella home
  if(typeof _syncGradoHome === 'function') _syncGradoHome(me.grado || null);

  // Foto profilo utente
  var heroAva = document.getElementById('hero-user-ava');
  if(heroAva){
    if(ava){
      heroAva.classList.remove('ava-loading');
      heroAva.innerHTML = '<img src="'+ava+'" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block">';
      heroAva.style.backgroundImage = '';
    } else {
      heroAva.style.backgroundImage = '';
      heroAva.innerHTML = '';
      heroAva.classList.remove('ava-loading');
      heroAva.textContent = (nomeCompleto.charAt(0)||'\uD83D\uDC64').toUpperCase();
    }
  }

  // Icona e sigla
  var ico = _TURNO_ICO_HERO[tipo] || '🛋️';
  var _siglaCod = mioTurno ? _nfCodPulito(mioTurno.codice) : '';
  var sigla = _siglaCod ? _siglaCod.toUpperCase() : (_TURNO_SIGLA[tipo] || String(tipo).toUpperCase());
  /* §42 — personalizzato: emoji e sigla definite dall'utente */
  if(mioTurno && tipo === 'custom'){
    var _tcH = _tcFindByCodice(mioTurno.codice);
    if(_tcH){
      if(_tcH.emoji) ico = _tcH.emoji;
      if(!_siglaCod && _tcH.codice) sigla = _tcH.codice;
      else if(!_siglaCod && _tcH.nome) sigla = _tcH.nome;
    }
  }
  var orario = (mioTurno && mioTurno.orario) ? mioTurno.orario : 'Nessun turno';

  var heroIco = document.getElementById('hero-tonal-ico');
  var heroSigla = document.getElementById('hero-sigla');
  var heroOrario = document.getElementById('hero-orario');
  var prevIco = heroIco ? heroIco.getAttribute('data-prev-ico') : null;
  if(heroIco) heroIco.textContent = ico;
  if(heroSigla) heroSigla.textContent = sigla;
  if(heroOrario) heroOrario.textContent = orario;
  if(heroIco && ico !== prevIco) {
    heroIco.setAttribute('data-prev-ico', ico);
    if(typeof _animateHeroIcon === 'function') _animateHeroIcon();
  }

  // Active Ring
  var ring = document.getElementById('hero-ring-fill');
  if(ring && mioTurno && mioTurno.orario && mioTurno.orario.indexOf('-') > 0){
    var parts = mioTurno.orario.split('-');
    var startParts = parts[0].trim().split(':');
    var endParts = parts[1].trim().split(':');
    var startMin = parseInt(startParts[0])*60 + parseInt(startParts[1]||0);
    var endMin = parseInt(endParts[0])*60 + parseInt(endParts[1]||0);
    if(endMin < startMin) endMin += 1440;
    var nowMin = now.getHours()*60 + now.getMinutes();
    var elapsed = nowMin - startMin;
    if(elapsed < 0) elapsed = 0;
    var total = endMin - startMin;
    var pct = total > 0 ? Math.min(1, elapsed / total) : 0;
    ring.style.strokeDashoffset = 326.7 * (1 - pct);
  } else if(ring){
    ring.style.strokeDashoffset = 326.7;
  }

  /* §38 — Pillola di stato in tempo reale + badge reparto */
  try {
    var live = document.getElementById('hero-live-pill');
    if(live){
      var txtLive = 'Giornata libera', colLive = 'var(--txt2)';
      /* §42 — solo i turni LAVORATIVI generano "In servizio" */
      if(mioTurno && !_turnoLavorativo(mioTurno)){
        txtLive = (typeof _calTipoInfo === 'function') ? (_calTipoInfo(mioTurno).label || 'Giornata libera') : 'Giornata libera';
        colLive = 'var(--txt2)';
      } else if(mioTurno && mioTurno.orario && String(mioTurno.orario).indexOf('-') > 0){
        var p2 = String(mioTurno.orario).split('-');
        var s2 = p2[0].trim().split(':'); var e2 = p2[1].trim().split(':');
        var sM = parseInt(s2[0],10)*60 + parseInt(s2[1]||0,10);
        var eM = parseInt(e2[0],10)*60 + parseInt(e2[1]||0,10);
        if(eM <= sM) eM += 1440;
        var nM = now.getHours()*60 + now.getMinutes();
        if(nM >= sM && nM < eM){
          var diff = eM - nM;
          txtLive = 'In servizio · mancano ' + Math.floor(diff/60) + 'h ' + ('0'+(diff%60)).slice(-2) + 'm';
          colLive = 'var(--green)';
        } else if(nM < sM){
          txtLive = 'Inizia alle ' + p2[0].trim();
          colLive = 'var(--blue)';
        } else {
          txtLive = 'Turno concluso';
        }
      }
      live.textContent = txtLive;
      live.style.color = colLive;
    }
    var rep = document.getElementById('hero-reparto-badge');
    if(rep){ var rp = String((me && me.reparto) || '').replace(/_/g,' '); rep.textContent = rp ? rp.toUpperCase() : ''; }
    /* §53 — pillola reparto separata dal grado (visibile solo se c'è testo) */
    var repPill = document.getElementById('hero-reparto-pill');
    if(repPill) repPill.style.display = (rep && rep.textContent) ? '' : 'none';
    /* §42 — badge Caserma / Collega per i turni consorziati */
    var cons = document.getElementById('hero-cons-badge');
    if(cons){
      if(mioTurno && _nfConsorziata(mioTurno)){
        var _cc = [];
        if(mioTurno.consorziataCaserma) _cc.push('🏛 ' + mioTurno.consorziataCaserma);
        if(mioTurno.consorziataCollega) _cc.push('👤 ' + mioTurno.consorziataCollega);
        cons.textContent = _cc.length ? _cc.join(' · ') : '🤝 Turno consorziato';
        cons.style.display = '';
      } else {
        cons.style.display = 'none';
        cons.textContent = '';
      }
    }
  } catch(e){}

  /* §61 — badge "Eroe del turno festivo" + countdown di Capodanno */
  try { if(typeof _festAggiornaHero === 'function') _festAggiornaHero(mioTurno); } catch(e){}
}

// ---- SQUADRA IBRIDA (Task 4) ----
function aggiornaSquadra(){
  var me = lsG('ct_me', null);
  if(!me) return;
  var now = new Date();
  var oggi = now.getFullYear()+'-'+('0'+(now.getMonth()+1)).slice(-2)+'-'+('0'+now.getDate()).slice(-2);
  var T = lsG('ct_t', []);
  var P = lsG('ct_p', []);
  // Arricchisci ct_p con utenti Firebase (ct_users) per avere foto aggiornate
  var fbUsers = lsG('ct_users', []);
  var container = document.getElementById('w-squadra-list');
  if(!container) return;
  var turniOggi = T.filter(function(t){ return t.data === oggi; });

  // Mappa pid ? turno (supporta sia id numerico che uid stringa)
  var pidInServizio = {};
  turniOggi.forEach(function(t){
    pidInServizio[String(t.pid)] = t;
  });

  // Costruisci lista persone deduplicata
  // Chiave di dedup: uid Firebase se disponibile, altrimenti nome normalizzato
  var persone = [];
  var vistiUid  = {};  // uid Firebase
  var vistiId   = {};  // id numerico ct_p
  var vistiNome = {};  // nome normalizzato (fallback)

  function _normNome(n){ return (n||'').toLowerCase().replace(/\s+/g,' ').trim(); }

  // Funzione per trovare la foto aggiornata da ct_users
  function _getAvaFromFb(p) {
    if(p.ava && p.ava.startsWith('https')) return p.ava;
    // Cerca in ct_users per uid o nome
    var fbU = null;
    if(p.uid) fbU = fbUsers.find(function(u){ return u.uid === p.uid; });
    if(!fbU && p.nome) {
      var pn = _normNome(p.nome);
      fbU = fbUsers.find(function(u){
        var un = _normNome((u.cognome||'')+' '+(u.nome||''));
        var un2 = _normNome((u.nome||'')+' '+(u.cognome||''));
        return un === pn || un2 === pn;
      });
    }
    return (fbU && fbU.ava && fbU.ava.startsWith('https')) ? fbU.ava : (p.ava || null);
  }

  // 1. Aggiungi persone da ct_p (escludi l'utente corrente — appare già nel widget principale)
  var _myPidSq = String(localStorage.getItem('ct_my_pid')||me.id||'');
  P.forEach(function(p){
    var idStr = String(p.id);
    var uid   = p.uid || null;
    var nome  = _normNome(p.nome);
    // Salta l'utente corrente
    if(idStr === String(me.id)) return;
    if(me.uid && uid && uid === me.uid) return;
    if(_myPidSq && idStr === _myPidSq) return;
    // Salta se già visto per uid o id
    if(uid && vistiUid[uid]) return;
    if(vistiId[idStr]) return;
    if(nome && vistiNome[nome]) return;
    if(uid)   vistiUid[uid]   = true;
    vistiId[idStr] = true;
    if(nome)  vistiNome[nome] = true;
    var inServizio = !!pidInServizio[idStr] || (uid && !!pidInServizio[uid]);
    var ava = _getAvaFromFb(p);
    persone.push({ nome: p.nome||'', cognome: p.cognome||'', ava: ava, inServizio: inServizio });
  });

  // 2. Aggiungi persone dai turni di oggi non ancora in ct_p (escludi l'utente corrente)
  turniOggi.forEach(function(t){
    var pidStr = String(t.pid);
    // Salta l'utente corrente
    if(pidStr === String(me.id)) return;
    if(me.uid && pidStr === String(me.uid)) return;
    if(_myPidSq && pidStr === _myPidSq) return;
    if(_isMyTurno(t, me)) return;
    var nomeBreve = t.pnome || t.nome || '';
    if(!nomeBreve) return;
    var nome = _normNome(nomeBreve);
    // Salta se già visto per pid, uid o nome
    if(vistiId[pidStr]) return;
    if(vistiUid[pidStr]) return;
    if(nome && vistiNome[nome]) return;
    vistiId[pidStr] = true;
    if(nome) vistiNome[nome] = true;
    // Cerca foto in ct_users
    var fbU = fbUsers.find(function(u){
      return u.uid === pidStr || _normNome((u.cognome||'')+' '+(u.nome||'')) === nome || _normNome((u.nome||'')+' '+(u.cognome||'')) === nome;
    });
    var ava = (fbU && fbU.ava && fbU.ava.startsWith('https')) ? fbU.ava : null;
    persone.push({ nome: nomeBreve, cognome: '', ava: ava, inServizio: true });
  });

  if(!persone.length){
    container.innerHTML = '<div style="font-size:12px;color:var(--txt2);padding:8px 0">Nessun collega trovato</div>';
    return;
  }

  persone.sort(function(a,b){ return (b.inServizio?1:0) - (a.inServizio?1:0); });

  // Ruolo dell'utente corrente per filtro privacy
  var meRuolo = me.ruolo || 'addetto';
  var fbUsersMap = {};
  fbUsers.forEach(function(u){ if(u.uid) fbUsersMap[u.uid] = u; });

  container.innerHTML = persone.slice(0,12).map(function(p){
    var ini = ((p.nome||'').charAt(0) + (p.cognome||'').charAt(0)).toUpperCase() || '\uD83D\uDC64';
    var nomeBreve = (p.nome||'').split(' ')[0];
    var avatarContent = p.ava
      ? '<img src="'+p.ava+'" alt="'+ini+'" style="width:100%;height:100%;object-fit:cover;border-radius:50%">'
      : '<span>'+ini+'</span>';
    var liveBadge = p.inServizio ? '<div class="squadra-live-badge"></div>' : '';

    return '<div class="squadra-avatar">'
      + '<div class="squadra-avatar-circle' + (p.inServizio ? ' squadra-in-servizio' : '') + '" style="position:relative">'+avatarContent+liveBadge+'</div>'
      + '<div class="squadra-nome">'+nomeBreve+'</div>'
      + '</div>';
  }).join('');
}

// ---- MODALITÀ FOCUS (RIMOSSA — Task 1) ----
// La funzione è mantenuta come stub per retrocompatibilità con eventuali chiamate residue
function aggiornaFocus(){
  // Focus Mode rimossa — la Hero Card sostituisce questa funzionalità
  aggiornaHeroCard();
  var focusEl = document.getElementById('widget-focus');
  if(focusEl) focusEl.style.display='none';
}

// ---- PWA ----
var _pwaPrompt=null;
// Icona notifiche (SVG inline, non richiede file esterno)
var _NOTIF_ICON='data:image/svg+xml,%3Csvg xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22 viewBox%3D%220 0 192 192%22%3E%3Crect width%3D%22192%22 height%3D%22192%22 rx%3D%2240%22 fill%3D%22%230d1b2a%22%2F%3E%3Cpolygon points%3D%2296%2C22 108%2C62 148%2C62 116%2C86 128%2C126 96%2C102 64%2C126 76%2C86 44%2C62 84%2C62%22 fill%3D%22%23c8a84b%22%2F%3E%3C%2Fsvg%3E';
function initPWA(){
  // Il manifest è già impostato nell'<head> — non sovrascrivere
  // Intercetta evento beforeinstallprompt
  window.addEventListener("beforeinstallprompt",function(e){
    e.preventDefault();_pwaPrompt=e;
    var b=document.getElementById("pwa-install-banner");
    if(b)b.classList.add("on");
  });
  window.addEventListener("appinstalled",function(){
    var b=document.getElementById("pwa-install-banner");
    if(b)b.classList.remove("on");
    toast("C-Turni installata!","ok");
  });
  // iOS Safari: mostra banner manuale
  var isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
  var isStandalone=window.navigator.standalone||window.matchMedia('(display-mode: standalone)').matches;
  var _pwaDismissed=localStorage.getItem('ct_pwa_dismissed');
  if(!isStandalone&&!_pwaDismissed){
    if(isIOS){
      var b=document.getElementById("pwa-install-banner");
      if(b){
        var btnInst=b.querySelector("button[onclick='pwaInstall()']");
        if(btnInst)btnInst.textContent="Come installare";
        b.classList.add("on");
      }
    } else {
      // Android/Desktop: se beforeinstallprompt non scatta entro 3s, mostra banner manuale
      setTimeout(function(){
        if(!_pwaPrompt&&!isStandalone&&!localStorage.getItem('ct_pwa_dismissed')){
          var b=document.getElementById("pwa-install-banner");
          if(b&&!b.classList.contains("on")){
            var btnInst=b.querySelector("button[onclick='pwaInstall()']");
            if(btnInst)btnInst.textContent="Come installare";
            b.classList.add("on");
          }
        }
      },3000);
    }
  }
}
function pwaInstall(){
  if(_pwaPrompt){
    _pwaPrompt.prompt();
    _pwaPrompt.userChoice.then(function(){_pwaPrompt=null;});
    document.getElementById("pwa-install-banner").classList.remove("on");
  }else{
    // iOS o browser senza prompt: mostra modal istruzioni
    document.getElementById("pwa-install-banner").classList.remove("on");
    var m = document.getElementById("m-pwa-install");
    if(m){ m.style.display="flex"; }
  }
}

// ---- ESPORTA PDF ----
// Etichette leggibili per i tipi di turno nel documento di stampa
var _PDF_LBL_TIPO={
  mattina:'Mattina',ml:'Mattina lunga',pomeriggio:'Pomeriggio',pl:'Pomeriggio lungo',
  notte:'Notte',sera:'Sera',riposo:'Riposo',recupero:'Recupero',recuperoOre:'Recupero ore',
  ferie:'Ferie',licenza:'Licenza',permesso:'Permesso',studio:'Permesso studio',
  corso:'Corso',esame:'Esame','937':'Art. 937','104':'Legge 104',ls:'Legge 626',
  fest:'Festivit\u00e0',custom:'Turno',altro:'Altro'
};
function _pdfEsc(v){
  return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function _pdfTipoLabel(t){
  var k=_tipoEffettivoTurno(t);
  if(_PDF_LBL_TIPO[k]) return _PDF_LBL_TIPO[k];
  var s=String((t&&t.tipo)||k||'');
  return s ? s.charAt(0).toUpperCase()+s.slice(1) : 'Turno';
}
// Costruisce e stampa un documento dedicato (#print-doc): layout A4 pulito con
// intestazione, riepilogo, tabella turni e firma. Non altera la pagina viva.
function esportaPDF(){
  var me=lsG("ct_me",null);
  var mN=["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
  var gN=["Dom","Lun","Mar","Mer","Gio","Ven","Sab"];
  var now=new Date();
  // Periodo: se il Report è aperto usa il mese selezionato, altrimenti il corrente
  var _selMese=document.getElementById("rp-sel-mese");
  var mesSel=_selMese?parseInt(_selMese.value,10):now.getMonth();
  if(isNaN(mesSel)||mesSel<0||mesSel>11) mesSel=now.getMonth();
  var anno=now.getFullYear();
  // Comandante/Vice: tutto il reparto; gli altri: solo i propri turni
  var isCom = !!(me && (me.ruolo==='comandante' || me.ruolo==='vice'));
  var T=lsG("ct_t",[]),P=lsG("ct_p",[]);
  var Tf=T.filter(function(t){
    if(!t || !t.data) return false;
    var d=new Date(t.data+"T00:00:00");
    if(isNaN(d.getTime())) return false;
    if(d.getFullYear()!==anno || d.getMonth()!==mesSel) return false;
    if(!isCom && me) return _isMioTurnoReport(t,me);
    return true;
  });
  Tf.sort(function(a,b){
    if(a.data!==b.data) return a.data>b.data?1:-1;
    return String(a.pnome||'').localeCompare(String(b.pnome||''));
  });
  // Conteggi per tipo (riepilogo)
  var conti={};
  Tf.forEach(function(t){ var k=_tipoEffettivoTurno(t); conti[k]=(conti[k]||0)+1; });
  var _ordK=['mattina','pomeriggio','notte','sera','riposo','ferie','licenza','permesso','recupero','recuperoOre','studio','corso','937','104','ls','fest','custom'];
  var kpi='';
  _ordK.forEach(function(k){
    if(conti[k]) kpi+='<span class="pd-kpi-c"><b>'+conti[k]+'</b> '+_pdfEsc(_PDF_LBL_TIPO[k]||k)+'</span>';
  });
  if(!kpi) kpi='<span class="pd-kpi-c">Nessun turno</span>';
  // Righe tabella
  var righe='';
  if(!Tf.length){
    righe='<tr><td colspan="6" class="pd-empty">Nessun turno nel periodo selezionato</td></tr>';
  } else {
    Tf.forEach(function(t){
      var p=P.find(function(x){
        return (t.pid!==undefined && t.pid!==null && t.pid!=='' && String(x.id)===String(t.pid))
          || (x.uid && t.uid && x.uid===t.uid);
      });
      var d=new Date(t.data+"T00:00:00");
      var dataTxt=('0'+d.getDate()).slice(-2)+'/'+('0'+(d.getMonth()+1)).slice(-2)+'/'+d.getFullYear();
      var nome=((p&&p.grado)?p.grado+' ':'')+((p&&p.nome)||t.pnome||'—')+((p&&p.nome&&p.cognome)?' '+p.cognome:'');
      var cat=_isServizioTurno(t)?'serv':((['ferie','licenza','riposo','permesso','studio','937','104','ls','fest'].indexOf(t.tipo)!==-1)?'ass':'alt');
      righe+='<tr>'
        +'<td class="pd-c-data">'+dataTxt+'<span class="pd-gg">'+gN[d.getDay()]+'</span></td>'
        +'<td class="pd-c-nome">'+_pdfEsc(nome)+'</td>'
        +'<td><span class="pd-chip pd-'+cat+'">'+_pdfEsc(_pdfTipoLabel(t))+'</span></td>'
        +'<td class="pd-c-ora">'+_pdfEsc(t.orario||'—')+'</td>'
        +'<td class="pd-c-cod">'+_pdfEsc(t.codice||'')+'</td>'
        +'<td class="pd-c-note">'+_pdfEsc(t.note||t.nota||'')+'</td>'
        +'</tr>';
    });
  }
  // Intestazione documento
  var operatore=me ? [String(me.grado||'').trim(),String(me.nickname||me.nome||'').trim()].filter(Boolean).join(' ') : 'Ospite';
  var reparto=(me&&me.reparto)?me.reparto:((lsG('ct_session',null)||{}).reparto||'—');
  var gen=('0'+now.getDate()).slice(-2)+'/'+('0'+(now.getMonth()+1)).slice(-2)+'/'+now.getFullYear()+' '+('0'+now.getHours()).slice(-2)+':'+('0'+now.getMinutes()).slice(-2);
  var doc=''
    +'<header class="pd-head">'
      +'<div class="pd-brand"><div class="pd-logo">C</div>'
        +'<div><div class="pd-title">Registro Turni</div>'
        +'<div class="pd-sub">C-TURNI &middot; '+_pdfEsc(reparto)+'</div></div></div>'
      +'<div class="pd-meta">'
        +'<div><span>Periodo</span><b>'+mN[mesSel]+' '+anno+'</b></div>'
        +'<div><span>Operatore</span><b>'+_pdfEsc(operatore)+'</b></div>'
        +'<div><span>Turni totali</span><b>'+Tf.length+'</b></div>'
        +'<div><span>Generato</span><b>'+gen+'</b></div>'
      +'</div>'
    +'</header>'
    +'<section class="pd-kpi">'+kpi+'</section>'
    +'<table class="pd-table">'
      +'<thead><tr><th class="pd-c-data">Data</th><th class="pd-c-nome">Persona</th><th>Turno</th>'
      +'<th class="pd-c-ora">Orario</th><th class="pd-c-cod">Cod.</th><th class="pd-c-note">Note</th></tr></thead>'
      +'<tbody>'+righe+'</tbody>'
    +'</table>'
    +'<div class="pd-sign"><div class="pd-sign-line"></div><div class="pd-sign-lbl">Firma del Comandante di Reparto</div></div>'
    +'<footer class="pd-foot">Documento generato automaticamente da C-TURNI &middot; '+gen+' &middot; '+_pdfEsc(operatore)+'</footer>';
  // Inserisce il documento nel body e attiva la stampa (poi ripulisce)
  var old=document.getElementById('print-doc'); if(old) old.remove();
  var wrap=document.createElement('div');
  wrap.id='print-doc';
  wrap.innerHTML=doc;
  document.body.appendChild(wrap);
  var _titoloOrig=document.title;
  document.title='C-TURNI - Registro Turni '+mN[mesSel]+' '+anno;
  var _cleanup=function(){
    var el=document.getElementById('print-doc'); if(el) el.remove();
    document.title=_titoloOrig;
    window.removeEventListener('afterprint',_cleanup);
  };
  window.addEventListener('afterprint',_cleanup);
  setTimeout(function(){
    window.print();
    setTimeout(_cleanup,900);
  },150);
}

// ---- NOTIFICA MATTUTINA ----
function scheduleNotifMattutina(){
  var prefs=lsG("ct_notif_prefs",{mattina:true});
  if(prefs.mattina===false)return;
  var now=new Date();
  var target=new Date();target.setHours(6,0,0,0);
  if(now>=target)target.setDate(target.getDate()+1);
  var ms=target-now;

  // Schedula push FCM subito con orario preciso (domani alle 06:00)
  // Evita duplicati: schedula solo una volta per giorno
  var me=lsG("ct_me",null);
  if(me){
    var oggi=target.toLocaleDateString('sv-SE'); // FIX: usa data locale, non UTC (evita sfasamento orario legale)
    var _matKey='ct_mat_scheduled_'+oggi;
    if(!localStorage.getItem(_matKey)){
      var T=lsG("ct_t",[]);
      var t=null;for(var i=0;i<T.length;i++){if(_isMioTurnoStrict(T[i],me)&&T[i].data===oggi){t=T[i];break;}}
      if(t){
        var titoliN={mattina:"\u2600\uFE0F Mattina",pomeriggio:"\u2600\uFE0F Pomeriggio",notte:"\uD83C\uDF19 Notte"};
        var titoloMat="C-Turni \u2014 Buongiorno "+me.nome;
        var bodyMat="Oggi hai il turno "+(titoliN[t.tipo]||t.tipo)+" | "+(t.orario||"");
        var sess2=lsG("ct_session",null);
        if(sess2&&sess2.userId&&window.FirebaseModule){
          window.FirebaseModule.schedulePush(sess2.userId,titoloMat,bodyMat,target.toISOString(),'ct-mattina-'+target.toISOString().slice(0,10)).catch(function(){});
          localStorage.setItem(_matKey,'1');
          // Pulisci chiavi vecchie (>2 giorni fa)
          var ieri=new Date(target);ieri.setDate(ieri.getDate()-2);
          localStorage.removeItem('ct_mat_scheduled_'+ieri.toISOString().slice(0,10));
        }
      }
    }
  }

  setTimeout(function(){
    scheduleNotifMattutina();
    var prefs2=lsG("ct_notif_prefs",{mattina:true});
    if(prefs2.mattina===false)return;
    var me2=lsG("ct_me",null);if(!me2)return;
    var oggiStr=new Date().toISOString().slice(0,10);
    var T2=lsG("ct_t",[]);
    var t2=null;for(var j=0;j<T2.length;j++){if(_isMioTurnoStrict(T2[j],me2)&&T2[j].data===oggiStr){t2=T2[j];break;}}
    if(t2){
      var titoliN2={mattina:"\u2600\uFE0F Mattina",pomeriggio:"\u2600\uFE0F Pomeriggio",notte:"\uD83C\uDF19 Notte"};
      var titoloMat2="C-Turni \u2014 Buongiorno "+me2.nome;
      var bodyMat2="Oggi hai il turno "+(titoliN2[t2.tipo]||t2.tipo)+" | "+(t2.orario||"");
      if("Notification" in window && Notification.permission==="granted")
        _nfShow(titoloMat2,{ body: bodyMat2, tag: 'ct-mattina-'+oggiStr, url:'./index.html#dash' });
    }
  },Math.min(ms,2147483647));
  caricaFontSize();
}


// ---- FESTIVIT ITALIANE ----
function getNomeFestivo(ds){
  // Restituisce nome festivit oppure null
  // REGOLA: domeniche NON conteggiate (solo festivit infrasettimanali)
  var d=_parseDate(ds);
  if(d.getDay()===0)return null; // domenica: non conta
  var mm=("0"+(d.getMonth()+1)).slice(-2);
  var gg=("0"+d.getDate()).slice(-2);
  var FISSE={
    "01-01":"Capodanno (1 Gennaio)",
    "06-01":"Epifania (6 Gennaio)",
    "04-25":"Festa della Liberazione (25 Aprile)",
    "05-01":"Festa del Lavoro (1 Maggio)",
    "06-02":"Festa della Repubblica (2 Giugno)",
    "08-15":"Ferragosto (15 Agosto)",
    "11-01":"Ognissanti (1 Novembre)",
    "12-08":"Immacolata Concezione (8 Dicembre)",
    "12-25":"Natale (25 Dicembre)",
    "12-26":"Santo Stefano (26 Dicembre)"
  };
  if(FISSE[mm+"-"+gg])return FISSE[mm+"-"+gg];
  // Calcolo Pasqua
  var y=d.getFullYear();
  var a=y%19,b=Math.floor(y/100),c=y%100,d2=Math.floor(b/4),e=b%4;
  var f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d2-g+15)%30;
  var i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451);
  var month=Math.floor((h+l-7*m+114)/31),day=((h+l-7*m+114)%31)+1;
  var pasqua=new Date(y,month-1,day);
  var lunedi=new Date(y,month-1,day+1);
  if(d.toDateString()===pasqua.toDateString())return "Pasqua";
  if(d.toDateString()===lunedi.toDateString())return "Lunedì dell\'Angelo (Pasquetta)";
  return null;
}
function isFestivo(ds){
  // Manteniamo per compatibilit  ora include anche domeniche
  var d=_parseDate(ds);
  if(d.getDay()===0)return true;
  return getNomeFestivo(ds)!==null||_isFestivoCalc(ds);
}
function _isFestivoCalc(ds){
  var d=_parseDate(ds);
  var mm=("0"+(d.getMonth()+1)).slice(-2),gg=("0"+d.getDate()).slice(-2);
  if(["01-01","06-01","04-25","05-01","06-02","08-15","11-01","12-08","12-25","12-26"].indexOf(mm+"-"+gg)!==-1)return true;
  var y=d.getFullYear(),a=y%19,b=Math.floor(y/100),c=y%100,d2=Math.floor(b/4),e=b%4;
  var f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d2-g+15)%30;
  var i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451);
  var month2=Math.floor((h+l-7*m+114)/31),day2=((h+l-7*m+114)%31)+1;
  var pasqua=new Date(y,month2-1,day2),lp=new Date(y,month2-1,day2+1);
  return d.toDateString()===pasqua.toDateString()||d.toDateString()===lp.toDateString();
}

// checkFestivoTurno definita più avanti con logica completa + Firebase sync

// ---- TEMA ----
function aggThemeColor(t){
  var colors={"":"#0d1b2a","light":"#f0f4f8","rosa":"#2a0a18","forestale":"#1c1f1c","carabinieri":"#080b10"};
  var meta=document.getElementById("theme-color-meta");
  if(meta)meta.content=colors[t]||"#0d1b2a";
}

// --- SUONI UI ---
var _audioCtx = null;
function _getAudioCtx() {
  if (!_audioCtx) {
    try { _audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {}
  }
  return _audioCtx;
}
function _playUiSound(tipo) {
  var prefs = lsG('ct_prefs', {});
  if (prefs.suoni === false) return;
  var ctx = _getAudioCtx();
  if (!ctx) return;
  try {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    var now = ctx.currentTime;
    if (tipo === 'complete') {
      // Doppio bip ascendente — completamento to-do
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(780, now + 0.12);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now); osc.stop(now + 0.35);
    } else if (tipo === 'click') {
      // Click leggero — tap generico
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now); osc.stop(now + 0.07);
    } else if (tipo === 'error') {
      // Bip discendente — errore
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.setValueAtTime(180, now + 0.12);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now); osc.stop(now + 0.28);
    } else if (tipo === 'save') {
      // Bip breve positivo — salvataggio
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now); osc.stop(now + 0.18);
    } else if (tipo === 'open') {
      // Bip morbido ascendente — apertura modal
      osc.type = 'sine';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.linearRampToValueAtTime(480, now + 0.1);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now); osc.stop(now + 0.15);
    } else if (tipo === 'close') {
      // Bip discendente morbido — chiusura modal
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.linearRampToValueAtTime(360, now + 0.1);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now); osc.stop(now + 0.15);
    } else if (tipo === 'notif') {
      // Doppio bip — notifica in arrivo
      var osc2 = ctx.createOscillator();
      var gain2 = ctx.createGain();
      osc2.connect(gain2); gain2.connect(ctx.destination);
      osc.type = 'sine'; osc.frequency.setValueAtTime(600, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now); osc.stop(now + 0.12);
      osc2.type = 'sine'; osc2.frequency.setValueAtTime(750, now + 0.18);
      gain2.gain.setValueAtTime(0.12, now + 0.18);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc2.start(now + 0.18); osc2.stop(now + 0.32);
    } else if (tipo === 'delete') {
      // Bip breve basso — eliminazione
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(200, now);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now); osc.stop(now + 0.2);
    } else if (tipo === 'nav') {
      // Click ultra-leggero — navigazione tab
      osc.type = 'sine';
      osc.frequency.setValueAtTime(500, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now); osc.stop(now + 0.05);
    }
  } catch(e) {}
}

// --- CONFETTI TO-DO ---
function _launchConfetti() {
  var prefs = lsG('ct_prefs', {});
  if (prefs.confetti === false) return;
  var canvas = document.getElementById('confetti-canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'confetti-canvas';
    canvas.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:99999;';
    document.body.appendChild(canvas);
  }
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
  var ctx = canvas.getContext('2d');
  var colors = ['#5b9fff','#06d6a0','#ffd166','#f2453d','#c084fc','#ff9f43','#00e5ff'];
  var pieces = [];
  for (var i = 0; i < 90; i++) {
    pieces.push({
      x: Math.random() * canvas.width,
      y: -10 - Math.random() * 100,
      w: 6 + Math.random() * 8,
      h: 4 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      vx: (Math.random() - 0.5) * 5,
      vy: 3 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      alpha: 1
    });
  }
  var startTime = Date.now();
  var duration = 2400;
  function animateConfetti() {
    var elapsed = Date.now() - startTime;
    if (elapsed > duration) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var progress = elapsed / duration;
    pieces.forEach(function(p) {
      p.x += p.vx; p.y += p.vy; p.rot += p.vrot; p.vy += 0.1;
      p.alpha = Math.max(0, 1 - Math.pow(progress, 1.5));
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    requestAnimationFrame(animateConfetti);
  }
  animateConfetti();
}

// ---- TODO ----
var _tdFiltro="tutti";

function toggleTodo(id){
  var TD=lsG("ct_td",[]);
  var wasDone = false;
  for(var i=0;i<TD.length;i++){
    if(TD[i].id===id){
      wasDone = TD[i].done;
      TD[i].done=!TD[i].done;
      break;
    }
  }
  lsS("ct_td",TD);
  if(window.FirebaseModule) window.FirebaseModule.saveTodo(TD).catch(function(){});
  renderTodo();
  if(typeof renderTodoAg === 'function') renderTodoAg(_tdFiltroAg);
  if(typeof renderWidgetTodo === 'function') renderWidgetTodo();
  if(typeof aggiornaFocus === 'function') aggiornaFocus();
  if(typeof aggiornaWidget === 'function') aggiornaWidget();
  // Effetti al completamento
  if(!wasDone) {
    _playUiSound('complete');
    _launchConfetti();
  }
}
// Cancella documenti notifiche_push relativi a un titolo (evita notifiche fantasma)
function _cancellaNotifPushPerTitolo(titolo){
  var sess=lsG("ct_session",null);
  if(!sess||!sess.userId||!window.FirebaseModule)return;
  // Non possiamo fare query per titolo da client — puliamo tutti i pending dell'utente
  // Il sendPush.js elimina i doc dopo l'invio, quindi i fantasmi sono solo quelli non ancora inviati
  // Usiamo un flag locale per saltarli
  var skip=lsG("ct_push_skip",[]);
  skip.push(titolo);
  lsS("ct_push_skip",skip);
}

function delTodo(id){
  var TD=lsG("ct_td",[]);
  var t=TD.find(function(x){return x.id===id;});
  if(t) _cancellaNotifPushPerTitolo("\u2705 C-Turni \u2014 "+t.tit);
  lsS("ct_td",TD.filter(function(x){return x.id!==id;}));
  if(window.FirebaseModule) window.FirebaseModule.deleteTodo(id).catch(function(){});
  renderTodo();
  if(typeof renderTodoAg === 'function') renderTodoAg(_tdFiltroAg);
  if(typeof renderWidgetTodo === 'function') renderWidgetTodo();
}

// Menu tre puntini per i todo nella pagina Agenda
function _openTodoMenu(id, filtro) {
  var existing = document.getElementById('_todo-menu-sheet');
  if(existing) existing.remove();
  var html = '<div id="_todo-menu-sheet" style="display:flex;position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:99999;align-items:flex-end;justify-content:center;backdrop-filter:blur(4px)" onclick="if(event.target===this)this.remove()">'
    +'<div style="background:var(--card);border-radius:24px 24px 0 0;width:100%;max-width:520px;padding:8px 0 calc(16px + env(safe-area-inset-bottom,0px));box-shadow:0 -8px 32px rgba(0,0,0,.4)">'
    +'<div style="width:36px;height:4px;background:var(--border2);border-radius:2px;margin:10px auto 14px"></div>'
    +'<button onclick="rinviaTodo('+id+');document.getElementById(\'_todo-menu-sheet\').remove()" style="display:flex;align-items:center;gap:14px;width:100%;padding:14px 20px;background:none;border:none;color:var(--txt);font-size:14px;font-weight:600;cursor:pointer;text-align:left;appearance:none;-webkit-appearance:none"><span style="font-size:20px">🕐</span> Rinvia</button>'
    +'<button onclick="delTodo('+id+');renderTodoAg(\''+filtro+'\');document.getElementById(\'_todo-menu-sheet\').remove()" style="display:flex;align-items:center;gap:14px;width:100%;padding:14px 20px;background:none;border:none;color:var(--red);font-size:14px;font-weight:600;cursor:pointer;text-align:left;appearance:none;-webkit-appearance:none"><span style="font-size:20px">🗑</span> Elimina</button>'
    +'<button onclick="document.getElementById(\'_todo-menu-sheet\').remove()" style="display:flex;align-items:center;justify-content:center;width:calc(100% - 32px);margin:8px 16px 0;padding:14px;background:var(--bg2);border:none;border-radius:14px;color:var(--txt2);font-size:14px;font-weight:700;cursor:pointer;appearance:none;-webkit-appearance:none">Annulla</button>'
    +'</div></div>';
  document.body.insertAdjacentHTML('beforeend', html);
}

/**
 * _ctDatePicker — genera HTML per selettore data in-app
 * @param {string} inputId  ID dell'input hidden che riceve il valore YYYY-MM-DD
 * @param {string} value    Valore iniziale YYYY-MM-DD
 * @param {string} [timeId] ID opzionale input ora (HH:MM)
 * @param {string} [timeVal] Valore ora iniziale
 */
function _ctDatePicker(inputId, value, timeId, timeVal) {
  var parts = (value||'').split('-');
  var d = parts[2]||'', m = parts[1]||'', y = parts[0]||'';
  var timeHtml = timeId
    ? '<div style="display:flex;align-items:center;gap:8px;margin-top:8px">'
      + '<span style="font-size:12px;color:var(--txt2);flex-shrink:0">Ora:</span>'
      + '<input type="text" id="'+timeId+'" class="fc" value="'+(timeVal||'')+'" placeholder="HH:MM" maxlength="5" style="width:80px;text-align:center" oninput="this.value=this.value.replace(/[^0-9:]/g,\'\')">'
      + '</div>'
    : '';
  return '<input type="hidden" id="'+inputId+'" value="'+(value||'')+'">'
    + '<div style="display:flex;gap:6px;align-items:center;margin-bottom:8px">'
    + '<input type="text" id="'+inputId+'_d" class="fc" value="'+d+'" placeholder="GG" maxlength="2" style="width:52px;text-align:center;font-size:15px;font-weight:700" oninput="_ctDpSync(\''+inputId+'\')">'
    + '<span style="color:var(--txt2);font-weight:700">/</span>'
    + '<input type="text" id="'+inputId+'_m" class="fc" value="'+m+'" placeholder="MM" maxlength="2" style="width:52px;text-align:center;font-size:15px;font-weight:700" oninput="_ctDpSync(\''+inputId+'\')">'
    + '<span style="color:var(--txt2);font-weight:700">/</span>'
    + '<input type="text" id="'+inputId+'_y" class="fc" value="'+y+'" placeholder="AAAA" maxlength="4" style="width:72px;text-align:center;font-size:15px;font-weight:700" oninput="_ctDpSync(\''+inputId+'\')">'
    + '</div>'
    + timeHtml;
}

function _ctDpSync(inputId) {
  var d = (document.getElementById(inputId+'_d')||{}).value||'';
  var m = (document.getElementById(inputId+'_m')||{}).value||'';
  var y = (document.getElementById(inputId+'_y')||{}).value||'';
  if (d.length===2 && m.length===2 && y.length===4) {
    var el = document.getElementById(inputId);
    if (el) el.value = y+'-'+m+'-'+d;
  }
}

function rinviaTodo(id){
  var TD=lsG("ct_td",[]);
  var t=TD.find(function(x){return x.id===id;});
  if(!t)return;
  var oggi=new Date().toISOString().slice(0,10);
  var dataBase=t.data&&t.data>=oggi?t.data:oggi;
  var html=
    '<div id="m-rinvia-todo" style="display:flex;position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:99999;align-items:flex-end;justify-content:center;backdrop-filter:blur(3px)">'
    +'<div style="background:var(--card);border-radius:24px 24px 0 0;width:100%;max-width:520px;padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -8px 32px rgba(0,0,0,.4)">'
    +'<div style="width:36px;height:4px;background:var(--border2);border-radius:2px;margin:0 auto 14px"></div>'
    +'<div style="font-size:15px;font-weight:800;margin-bottom:14px">🕐 Rinvia: '+ctEsc(t.tit)+'</div>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">'
    +'<button class="btn btn-g btn-sm" onclick="_rinviaTodoRel('+id+',1)">+1 giorno</button>'
    +'<button class="btn btn-g btn-sm" onclick="_rinviaTodoRel('+id+',3)">+3 giorni</button>'
    +'<button class="btn btn-g btn-sm" onclick="_rinviaTodoRel('+id+',7)">+1 settimana</button>'
    +'</div>'
    +'<div class="fg"><label>Oppure scegli data e ora</label>'
    +_ctDatePicker('rt-data', dataBase, 'rt-ora', t.ora||'')
    +'</div>'
    +'<div style="display:flex;gap:10px;margin-top:4px">'
    +'<button class="btn btn-g" style="flex:1" onclick="document.getElementById(\'m-rinvia-todo\').remove()">Annulla</button>'
    +'<button class="btn btn-p" style="flex:1" onclick="_rinviaTodoData('+id+')">🕐 Rinvia</button>'
    +'</div></div></div>';
  document.body.insertAdjacentHTML('beforeend',html);
}

function _rinviaTodoRel(id,giorni){
  var TD=lsG("ct_td",[]);
  var t=TD.find(function(x){return x.id===id;});
  if(!t)return;
  var oggi=new Date().toISOString().slice(0,10);
  var base=new Date((t.data&&t.data>=oggi?t.data:oggi)+'T00:00:00');
  base.setDate(base.getDate()+giorni);
  t.data=base.toISOString().slice(0,10);
  t.done=false;
  lsS("ct_td",TD);
  if(window.FirebaseModule)window.FirebaseModule.saveTodo(TD);
  // Aggiorna condiviso se necessario
  if(t.condiviso&&window.FirebaseModule)window.FirebaseModule.saveTodoCondiviso(t).catch(function(){});
  schedulaNotifTodo(t);
  var bs=document.getElementById('m-rinvia-todo');if(bs)bs.remove();
  renderTodo();
  toast("🕐 Rinviato al "+t.data,"ok");
}

function _rinviaTodoData(id){
  var data=(document.getElementById('rt-data')||{}).value;
  var ora=(document.getElementById('rt-ora')||{}).value||'';
  if(!data){toast("Scegli una data","err");return;}
  var TD=lsG("ct_td",[]);
  var t=TD.find(function(x){return x.id===id;});
  if(!t)return;
  t.data=data;t.ora=ora;t.done=false;
  lsS("ct_td",TD);
  if(window.FirebaseModule)window.FirebaseModule.saveTodo(TD);
  if(t.condiviso&&window.FirebaseModule)window.FirebaseModule.saveTodoCondiviso(t).catch(function(){});
  schedulaNotifTodo(t);
  if(ora&&data)_schedulaNotifPrecisa("\u23F0 To-Do: "+t.tit,data,ora);
  var bs=document.getElementById('m-rinvia-todo');if(bs)bs.remove();
  renderTodo();
  toast("🕐 Rinviato al "+data+(ora?" ore "+ora:""),"ok");
}
function filtraTodo(f){
  _tdFiltro=f;
  ["tutti","oggi","alta","done"].forEach(function(k){
    var b=document.getElementById("tf-"+k);if(b)b.classList.toggle("btn-p",k===f);
  });
  renderTodo();
}
function renderTodo(){
  var el=document.getElementById("todo-list");if(!el)return;
  var TD=lsG("ct_td",[]);
  var oggi=new Date().toISOString().slice(0,10);
  var now=new Date();
  if(_tdFiltro==="oggi")TD=TD.filter(function(x){
    if(x.data===oggi)return true;
    if(x.ricor==="daily")return true;
    if(x.ricor&&x.ricor!=="daily"&&parseInt(x.ricor)===now.getDay())return true;
    return false;
  });
  else if(_tdFiltro==="alta")TD=TD.filter(function(x){return x.prio==="alta"&&!x.done;});
  else if(_tdFiltro==="done")TD=TD.filter(function(x){return x.done;});
  else TD=TD.filter(function(x){return !x.done||_tdFiltro==="tutti";}); 
  // Ordina: alta?media?bassa, poi per data
  var po={alta:0,media:1,bassa:2};
  TD.sort(function(a,b){if(a.done!==b.done)return a.done?1:-1;return (po[a.prio]||1)-(po[b.prio]||1);});
  if(!TD.length){el.innerHTML=emptyState('todo');return;}
  var pLbl={alta:"🔴 Alta",media:"🟡 Media",bassa:"🟢 Bassa"};
  el.innerHTML=TD.map(function(t){
    var ds=t.data?'<span style="font-size:10px;color:var(--txt2);margin-left:6px">📅 '+t.data+(t.ora?' ⏱ '+t.ora:'')+'</span>':"";
    var rc=t.ricor?'<span style="font-size:10px;color:var(--teal);margin-left:6px">🔄 Ricorrente</span>':"";
    var nt=t.note?'<div style="font-size:11px;color:var(--txt2);margin-top:3px">'+ctEsc(t.note)+'</div>':"";
    return '<div class="swipe-wrap">'+
      '<div class="swipe-bg right">✓</div>'+
      '<div class="swipe-item todo-item p-'+t.prio+(t.done?" done":"")+ '" id="tditem-'+t.id+'" data-tid="'+t.id+'">'+
        '<button class="chk'+(t.done?" on":"")+'" onclick="toggleTodo('+t.id+')">'+( t.done?"✓":"")+'</button>'+
        '<div style="flex:1;min-width:0">'+
          '<div style="font-weight:700;font-size:13px;color:var(--txt)'+(t.done?';text-decoration:line-through;opacity:.5':'')+'">'+(t.tit||'')+'</div>'+
          nt+
          '<div style="margin-top:5px"><span class="pbdg">'+pLbl[t.prio]+'</span>'+ds+rc+'</div>'+
        '</div>'+
        '<button onclick="rinviaTodo('+t.id+')" style="background:none;border:none;color:var(--blue);cursor:pointer;font-size:14px;padding:4px;appearance:none;-webkit-appearance:none;flex-shrink:0" title="Rinvia">🕐</button>'+
        '<button onclick="delTodo('+t.id+')" style="background:none;border:none;color:var(--txt3);cursor:pointer;font-size:16px;padding:4px;appearance:none;-webkit-appearance:none;flex-shrink:0">🗑</button>'+
      '</div>'+
      '<div class="swipe-bg left">🗑</div>'+
    '</div>';
  }).join("");
  setTimeout(initSwipeTodo, 50);
}

// ---- TEMI ----
var _TEMI_CFG={
  "":         {nome:"Notte",      emoji:"🌙", desc:"Blu scuro  predefinito",   bg:"linear-gradient(135deg,#0d1b2a,#1a3a5c)", colors:["#0d1b2a","#1a2f45","#2979ff","#ffffff"]},
  "light":    {nome:"Giorno",     emoji:"🌙",   desc:"Chiaro e nitido",            bg:"linear-gradient(135deg,#f0f4f8,#dce8f0)", colors:["#f0f4f8","#ffffff","#1565c0","#0d1b2a"]},
  "auto":     {nome:"Auto",       emoji:"🌙", desc:"Segue le impostazioni del sistema", bg:"linear-gradient(135deg,#1a2a3a,#2a3a4a)", colors:["#0d1b2a","#f0f4f8","#2979ff","#c8a84b"]},
  "rosa":     {nome:"Rosa",       emoji:"🌙", desc:"Rosa vivo  petali animati",  bg:"linear-gradient(135deg,#2a0a18,#8a2040,#c0304a)", colors:["#2a0a18","#4a1828","#ff4d80","#fff0f4"]},
  "forestale":{nome:"Forestale",  emoji:"🌙", desc:"Grigio-verde uniforme", bg:"linear-gradient(135deg,#1c2b1c,#2e402e,#3d4a3d)", colors:["#1c1f1c","#2e332e","#6abf69","#e8ede8"]},
  "forestale-dark":{nome:"Forestale Notte", emoji:"🌙", desc:"Verde scuro profondo", bg:"linear-gradient(135deg,#0E1410,#18241B,#1D2E22)", colors:["#0E1410","#18241B","#4CAF50","#E1EBE3"]},
  "carabinieri":{nome:"Carabinieri",emoji:"🌙", desc:"Divisa ufficiale  stemma",  bg:"linear-gradient(135deg,#080b10,#111828,#080b10)", colors:["#080b10","#111828","#c8a96e","#ffffff"]},
  "rosa-light":      {nome:"Rosa Giorno",       emoji:"🌙", desc:"Rosa chiaro  bianco e rosa",       bg:"linear-gradient(135deg,#fff5f8,#ffe0ea,#fcc0d0)", colors:["#fff5f8","#ffffff","#d63070","#3a0a18"]},
  "forestale-light": {nome:"Forestale Giorno",  emoji:"🌙", desc:"Verde chiaro  bianco e verde",     bg:"linear-gradient(135deg,#f4f8f4,#e4ede4,#c8e0c8)", colors:["#f4f8f4","#ffffff","#2e7d32","#0a1f0a"]},
  "carabinieri-light":{nome:"Carabinieri Giorno",emoji:"🌙",  desc:"Avorio e bordeaux  elegante",      bg:"linear-gradient(135deg,#f5f5f0,#eaeae0,#d8ccc0)", colors:["#f5f5f0","#ffffff","#8b0000","#1a1208"]}
};
function setTema(t){
  if(t==="light") document.documentElement.setAttribute("data-theme","light");
  else if(t==="")  document.documentElement.removeAttribute("data-theme");
  else             document.documentElement.setAttribute("data-theme",t);
  lsS("ct_tema",t);
  aggTemaUI(t);
  aggThemeColor(t);
  _aggiornaAutoCustomTema(t);
  var cfg=_TEMI_CFG[t]||_TEMI_CFG[""];
  toast("Tema: "+cfg.nome+" ✓","ok");
}
function aprireTemapicker() {
  const TEMI_NOTTE = ['', 'rosa', 'forestale', 'carabinieri'];
  const TEMI_GIORNO = ['light', 'rosa-light', 'forestale-light', 'carabinieri-light'];
  const TEMI_SPECIALI = ['auto'];
  const cur = (_temaPending !== null) ? _temaPending : lsG('ct_tema', '');

  function buildGrid(arr, containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = arr.map(t => {
      const cfg = _TEMI_CFG[t] || _TEMI_CFG[''];
      const sel = t === cur;
      return `<div class="tema-card${sel ? ' sel' : ''}" onclick="prevTema('${t}');document.querySelectorAll('.tema-card').forEach(c=>c.classList.remove('sel'));this.classList.add('sel')"
        style="border-radius:12px;padding:10px 8px;text-align:center;cursor:pointer;border:2px solid ${sel ? 'var(--blue)' : 'var(--border)'};background:var(--bg2);transition:border .2s">
        <div style="font-size:26px;line-height:1;margin-bottom:4px">${cfg.emoji}</div>
        <div style="font-size:11px;font-weight:700;color:var(--txt)">${cfg.nome}</div>
      </div>`;
    }).join('');
  }

  buildGrid(TEMI_NOTTE, 'tema-grid-notte');
  buildGrid(TEMI_GIORNO, 'tema-grid-giorno');
  // Griglia speciali (auto) — crea il container se non esiste
  var specEl = document.getElementById('tema-grid-speciali');
  if(specEl) buildGrid(TEMI_SPECIALI, 'tema-grid-speciali');

  const btn = document.getElementById('btn-salva-tema');
  if (btn) { btn.style.opacity = '1'; btn.style.pointerEvents = 'auto'; }

  openM('m-tema');
}

function aggTemaUI(t){
  var cfg=_TEMI_CFG[t]||_TEMI_CFG[""];
  // Icona notte/giorno
  var isDay=t&&(t.indexOf("light")!==-1);
  var btnTh=document.getElementById("btn-th");
  if(btnTh)btnTh.innerHTML=isDay?"☀":"🌙";
  var sel=document.getElementById("tema-select");if(sel)sel.value=t;
  var ico=document.getElementById("tema-ico");if(ico)ico.innerHTML=cfg.emoji;
  var desc=document.getElementById("tema-desc");if(desc)desc.textContent=cfg.nome;
  var prev=document.getElementById("tema-preview");if(prev)prev.style.background=cfg.bg;
  var pe=document.getElementById("tema-prev-emoji");if(pe)pe.innerHTML=cfg.emoji;
  var pn=document.getElementById("tema-prev-nome");if(pn)pn.textContent=cfg.nome;
  var pc=document.getElementById("tema-prev-colors");
  if(pc)pc.innerHTML=cfg.colors.map(function(c){
    return '<div style="width:18px;height:18px;border-radius:50%;background:'+c+';border:2px solid rgba(255,255,255,.35)"></div>';
  }).join("");
  // Evidenzia card inline
  var idMap = {'':'tcb-notte','light':'tcb-light','rosa':'tcb-rosa','forestale':'tcb-forestale',
    'carabinieri':'tcb-carabinieri','rosa-light':'tcb-rosa-light',
    'forestale-light':'tcb-forestale-light','carabinieri-light':'tcb-carabinieri-light'};
  document.querySelectorAll('.tema-card-big').forEach(function(c){ c.classList.remove('sel'); });
  var tcEl = document.getElementById(idMap[t]||'tcb-notte');
  if(tcEl) tcEl.classList.add('sel');
}
function caricaTema(){
  var t=lsG("ct_tema",null);
  if(t===null)t="";
  if(t==="auto") document.documentElement.setAttribute("data-theme","auto");
  else if(t==="light") document.documentElement.setAttribute("data-theme","light");
  else if(t)       document.documentElement.setAttribute("data-theme",t);
  else             document.documentElement.removeAttribute("data-theme");
  aggTemaUI(t);
  aggThemeColor(t);
  // Listener sistema per tema auto
  if(t==="auto" && window.matchMedia){
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if(!window._autoThemeListener){
      window._autoThemeListener = function(){ aggThemeColor('auto'); };
      mq.addEventListener('change', window._autoThemeListener);
    }
  }
  // Listener per temi custom con variante chiara/scura
  _aggiornaAutoCustomTema(t);
  // Applica comportamento tema salvato
  _applicaComportamentoTema();
}

// Mappa tema base ? variante chiara
var _TEMA_DARK_MAP  = {'':'', 'rosa':'rosa', 'forestale':'forestale', 'carabinieri':'carabinieri', 'arma':'arma-dark'};
var _TEMA_LIGHT_MAP = {'':'light', 'rosa':'rosa-light', 'forestale':'forestale-light', 'carabinieri':'carabinieri-light', 'arma':'arma'};

function _aggiornaAutoCustomTema(t){
  if(!window.matchMedia) return;
  // Rimuovi listener precedente
  if(window._customThemeListener && window._customThemeMQ){
    window._customThemeMQ.removeEventListener('change', window._customThemeListener);
    window._customThemeListener = null;
  }
  // Temi che hanno variante chiara/scura
  var base = t ? t.replace('-light','') : '';
  var hasVariant = _TEMA_DARK_MAP.hasOwnProperty(base) && base !== '';
  if(!hasVariant) return;

  var mq = window.matchMedia('(prefers-color-scheme: dark)');
  window._customThemeMQ = mq;
  window._customThemeListener = function(e){
    var saved = lsG('ct_tema', '');
    var savedBase = saved ? saved.replace('-light','') : '';
    if(!_TEMA_DARK_MAP.hasOwnProperty(savedBase) || savedBase === '') return;
    var next = e.matches ? _TEMA_DARK_MAP[savedBase] : _TEMA_LIGHT_MAP[savedBase];
    document.documentElement.setAttribute('data-theme', next || 'light');
    aggThemeColor(next);
  };
  mq.addEventListener('change', window._customThemeListener);
  // Applica subito in base allo stato corrente del sistema
  var isDark = mq.matches;
  var next = isDark ? _TEMA_DARK_MAP[base] : _TEMA_LIGHT_MAP[base];
  if(next !== t){
    document.documentElement.setAttribute('data-theme', next || 'light');
    aggThemeColor(next);
  }
}
function togTheme(){
  var cur=document.documentElement.getAttribute("data-theme")||"";
  // Mappa tema-notte ? tema-giorno e viceversa
  var dayMap={"":"light","light":"","rosa":"rosa-light","rosa-light":"rosa",
    "forestale":"forestale-light","forestale-light":"forestale",
    "carabinieri":"carabinieri-light","carabinieri-light":"carabinieri"};
  var next=dayMap.hasOwnProperty(cur)?dayMap[cur]:(cur.indexOf("-light")!==-1?cur.replace("-light",""):cur+"-light");
  prevTema(next);  // mostra anteprima
  lsS("ct_tema",next);  // salva subito per togTheme
  // Aggiorna icona tasto
  var isDay=next.indexOf("light")!==-1||next==="light";
  var btn=document.getElementById("btn-th");
  if(btn)btn.innerHTML=isDay?"☀":"🌙";
}


// -- COMPORTAMENTO TEMA ------------------------------------------
// Mappa base ? dark/light per comportamento sistema/orario
var _TEMA_BASE_MAP = {
  '':'', 'rosa':'rosa', 'forestale':'forestale', 'carabinieri':'carabinieri', 'arma':'arma',
  'light':'', 'rosa-light':'rosa', 'forestale-light':'forestale', 'forestale-dark':'forestale',
  'carabinieri-light':'carabinieri', 'arma-dark':'arma'
};
function _getTemaBase(t){
  var b = (t||'').replace('-light','');
  return _TEMA_BASE_MAP.hasOwnProperty(b) ? b : '';
}
function _applyTemaVariant(isDark){
  var t = lsG('ct_tema','');
  var base = _getTemaBase(t);
  if(!base) return;
  var next = isDark ? _TEMA_DARK_MAP[base] : _TEMA_LIGHT_MAP[base];
  if(next === undefined) return;
  if(next !== t){
    if(next) document.documentElement.setAttribute('data-theme', next);
    else document.documentElement.removeAttribute('data-theme');
    aggThemeColor(next);
  }
}

// Applica il tema dinamico rispettando la gerarchia: MANUALE > SISTEMA > ORARIO
function _applicaComportamentoTema(){
  var comp = lsG('ct_tema_comp','manuale');

  // Aggiorna UI selettore (hidden input + bottoni)
  var sel = document.getElementById('sel-tema-comportamento');
  if(sel) sel.value = comp;
  // Aggiorna bottoni comportamento tema
  ['manuale','sistema','orario'].forEach(function(c){
    var btn = document.getElementById('tcb-'+c);
    if(!btn) return;
    if(c === comp) {
      btn.style.borderColor = 'var(--blue)';
      btn.style.background = 'rgba(41,121,255,.12)';
    } else {
      btn.style.borderColor = 'var(--border)';
      btn.style.background = 'var(--bg2)';
    }
  });
  var desc = document.getElementById('tema-comp-desc');
  var descs = {
    manuale:'Scegli il tema manualmente dalle card sopra.',
    sistema:'Il tema cambia automaticamente con le impostazioni del dispositivo.',
    orario:'Tema scuro dalle 19:00 alle 07:00, chiaro il resto del giorno.'
  };
  if(desc) desc.textContent = descs[comp] || '';

  // Rimuovi listener automatici precedenti
  if(window._temaCompMQ){ try{ window._temaCompMQ.removeEventListener('change', window._temaCompFn); }catch(e){} window._temaCompMQ = null; }
  if(window._temaCompTimer){ clearInterval(window._temaCompTimer); window._temaCompTimer = null; }

  // 1. MANUALE — priorità assoluta: applica esattamente il tema salvato e non fare altro
  if(comp === 'manuale'){
    var tManuale = lsG('ct_tema', '');
    if(tManuale) document.documentElement.setAttribute('data-theme', tManuale);
    else document.documentElement.removeAttribute('data-theme');
    aggThemeColor(tManuale);
    return;
  }

  // Helper: aggiunge o rimuove '-dark' al nome base del tema corrente
  function _forzaDark(isDark){
    var t = lsG('ct_tema', '');
    var base = _getTemaBase(t);
    if(!base) return; // tema senza variante (notte/light base)
    var next = isDark ? _TEMA_DARK_MAP[base] : _TEMA_LIGHT_MAP[base];
    if(next === undefined) return;
    if(next) document.documentElement.setAttribute('data-theme', next);
    else document.documentElement.removeAttribute('data-theme');
    aggThemeColor(next);
  }

  // 2. SISTEMA — segue prefers-color-scheme
  if(comp === 'sistema' && window.matchMedia){
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    window._temaCompMQ = mq;
    window._temaCompFn = function(e){ _forzaDark(e.matches); };
    mq.addEventListener('change', window._temaCompFn);
    _forzaDark(mq.matches);
    return;
  }

  // 3. ORARIO — scuro dalle 19:00 alle 07:00
  if(comp === 'orario'){
    var _checkOrario = function(){
      var h = new Date().getHours();
      _forzaDark(h >= 19 || h < 7);
    };
    _checkOrario();
    window._temaCompTimer = setInterval(_checkOrario, 60000);
  }
}
function setTemaComportamento(comp){
  lsS('ct_tema_comp', comp);
  _applicaComportamentoTema();
  var labels = {manuale:'Manuale', sistema:'Segui sistema', orario:'Segui orario'};
  toast('Comportamento tema: '+(labels[comp]||comp), 'ok');
}

// ------------------------------------------------------

// -- LAMPEGGIANTE LOGO (universale per tutti i temi) ------------
// Mostra/nasconde il dispositivo LED accanto al logo C-TURNI.
// Lo stato vive sull'attributo <html data-hf="off"> così il CSS
// reagisce senza toccare il DOM dell'header (zero reflow).
function setLampeggiante(on){
  var attivo = (on !== false);
  if(attivo) document.documentElement.removeAttribute('data-hf');
  else       document.documentElement.setAttribute('data-hf','off');
  var prefs = lsG('ct_prefs', {});
  prefs.lampeggiante = attivo;
  lsS('ct_prefs', prefs);
  var el = document.getElementById('tog-lampeggiante');
  if(el) el.checked = attivo;
  toast('Lampeggiante logo: ' + (attivo ? 'attivato' : 'disattivato'), attivo ? 'ok' : 'warn');
}
// 4. FAB — Floating Action Button
// ------------------------------------------------------
var _fabOpen = false;
function toggleFab(){
  _fabOpen = !_fabOpen;
  var btn = document.getElementById('fab-main');
  var items = document.getElementById('fab-items');
  if(btn){ btn.classList.toggle('open', _fabOpen); btn.setAttribute('aria-expanded', _fabOpen); }
  if(items) items.classList.toggle('open', _fabOpen);
  // Chiudi cliccando fuori
  if(_fabOpen){
    setTimeout(function(){
      document.addEventListener('click', _fabOutside, {once:true});
    }, 10);
  }
}
function closeFab(){
  _fabOpen = false;
  var btn = document.getElementById('fab-main');
  var items = document.getElementById('fab-items');
  if(btn){ btn.classList.remove('open'); btn.setAttribute('aria-expanded','false'); }
  if(items) items.classList.remove('open');
}
function _fabOutside(e){
  var slot = document.getElementById('fab-slot');
  if(slot && !slot.contains(e.target)) closeFab();
}
// Ripristina la pagina salvata dopo login/refresh
function _ripristinaPagina(){
  var pg = lsG('ct_pg', 'dash');
  var bnIdx = ['dash','cal','rep','imp'].indexOf(pg);
  if(bnIdx !== -1 && typeof vaiBN === 'function'){
    vaiBN(pg, bnIdx);
  } else {
    _aggFabVisibility('dash');
  }
}
// Nascondi FAB quando non si è sulla dashboard
function _aggFabVisibility(pg){
  var nav  = document.getElementById('bottom-nav');
  var wrap = document.getElementById('fab-wrap');
  var btn  = document.getElementById('fab-main');
  if(!btn) return;
  if(pg === 'dash'){
    requestAnimationFrame(function(){
      requestAnimationFrame(function(){
        if(wrap){ wrap.style.display='flex'; wrap.style.pointerEvents='all'; }
        btn.style.display = 'flex';
        btn.classList.add('visible');
        if(nav) nav.classList.add('fab-active');
      });
    });
  } else {
    btn.classList.remove('visible');
    btn.style.display = 'none';
    if(wrap){ wrap.style.display='none'; wrap.style.pointerEvents='none'; }
    if(nav) nav.classList.remove('fab-active');
    closeFab();
  }
}
// ------------------------------------------------------
// 1. SKELETON LOADERS
// ------------------------------------------------------
function skeletonWidget(id, rows){
  var el = document.getElementById(id);
  if(!el) return;
  var r = rows || 3;
  el.innerHTML = Array(r).fill(0).map(function(_,i){
    return '<div class="sk-row"><div class="sk sk-circle"></div><div style="flex:1"><div class="sk sk-line w80"></div><div class="sk sk-line w40"></div></div></div>';
  }).join('');
}
function skeletonDash(){
  ['wpr-body','wmt-body','wsc-list','wag-list','wtd-list'].forEach(function(id){
    skeletonWidget(id, 2);
  });
}

// ------------------------------------------------------
// 2. EMPTY STATES
// ------------------------------------------------------
var _ES = {
  todo:    { svg:'<svg width="64" height="64" viewBox="0 0 64 64" fill="none"><rect x="12" y="8" width="40" height="48" rx="6" fill="var(--bg2)" stroke="var(--border)" stroke-width="2"/><rect x="20" y="20" width="24" height="3" rx="1.5" fill="var(--txt3)"/><rect x="20" y="28" width="18" height="3" rx="1.5" fill="var(--txt3)"/><rect x="20" y="36" width="20" height="3" rx="1.5" fill="var(--txt3)"/><circle cx="48" cy="48" r="10" fill="var(--green)"/><path d="M44 48l3 3 5-5" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>', title:'Tutto fatto!', sub:'Nessun promemoria aperto.\nGoditela.' },
  agenda:  { svg:'<svg width="64" height="64" viewBox="0 0 64 64" fill="none"><rect x="10" y="14" width="44" height="40" rx="6" fill="var(--bg2)" stroke="var(--border)" stroke-width="2"/><rect x="10" y="22" width="44" height="2" fill="var(--border)"/><rect x="20" y="8" width="4" height="12" rx="2" fill="var(--blue)"/><rect x="40" y="8" width="4" height="12" rx="2" fill="var(--blue)"/><circle cx="32" cy="38" r="8" fill="var(--bg2)" stroke="var(--border)" stroke-width="2"/><path d="M32 33v5l3 3" stroke="var(--txt2)" stroke-width="2" stroke-linecap="round"/></svg>', title:'Nessun appuntamento oggi', sub:'La giornata è tua.' },
  scadenze:{ svg:'<svg width="64" height="64" viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="22" fill="var(--bg2)" stroke="var(--border)" stroke-width="2"/><path d="M32 20v12l7 7" stroke="var(--green)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="32" r="2" fill="var(--green)"/></svg>', title:'Nessuna scadenza', sub:'Sei in regola con tutto.' },
  turni:   { svg:'<svg width="64" height="64" viewBox="0 0 64 64" fill="none"><rect x="8" y="16" width="48" height="36" rx="6" fill="var(--bg2)" stroke="var(--border)" stroke-width="2"/><path d="M8 26h48" stroke="var(--border)" stroke-width="2"/><rect x="16" y="8" width="4" height="12" rx="2" fill="var(--blue)"/><rect x="44" y="8" width="4" height="12" rx="2" fill="var(--blue)"/><path d="M24 38c0-4.4 3.6-8 8-8s8 3.6 8 8" stroke="var(--gold)" stroke-width="2" stroke-linecap="round"/><circle cx="32" cy="38" r="3" fill="var(--gold)"/></svg>', title:'Nessun turno oggi', sub:'Riposa, te lo sei guadagnato 😎' },
  notifiche:{ svg:'<svg width="64" height="64" viewBox="0 0 64 64" fill="none"><path d="M32 10c-11 0-18 8-18 18v10l-4 6h44l-4-6V28c0-10-7-18-18-18z" fill="var(--bg2)" stroke="var(--border)" stroke-width="2"/><path d="M28 48a4 4 0 008 0" stroke="var(--txt2)" stroke-width="2" stroke-linecap="round"/><line x1="32" y1="10" x2="32" y2="6" stroke="var(--txt3)" stroke-width="2" stroke-linecap="round"/></svg>', title:'Nessuna notifica', sub:'Tutto tranquillo.' }
};
function emptyState(tipo){
  var cfg = _ES[tipo] || {svg:'', title:'Nessun dato', sub:''};
  return '<div class="empty-state">'+cfg.svg+'<div class="es-title">'+cfg.title+'</div><div class="es-sub">'+cfg.sub.replace(/\n/g,'<br>')+'</div></div>';
}

// ------------------------------------------------------
// 3. SWIPE ACTIONS sui Todo
// ------------------------------------------------------
function initSwipeTodo(){
  var list = document.getElementById('todo-list');
  if(!list) return;
  list.querySelectorAll('.swipe-item').forEach(function(item){
    var startX = 0, curX = 0, swiping = false;
    var tid = parseInt(item.getAttribute('data-tid'));

    item.addEventListener('touchstart', function(e){
      startX = e.touches[0].clientX;
      curX = 0; swiping = true;
      item.classList.add('swiping');
    }, {passive:true});

    item.addEventListener('touchmove', function(e){
      if(!swiping) return;
      curX = e.touches[0].clientX - startX;
      // Limita lo swipe
      var clamped = Math.max(-80, Math.min(80, curX));
      item.style.transform = 'translateX('+clamped+'px)';
      // Mostra bg
      var bgL = item.previousElementSibling;
      var bgR = item.nextElementSibling;
      if(bgL && bgL.classList.contains('swipe-bg')) bgL.style.opacity = curX > 20 ? '1' : '0';
      if(bgR && bgR.classList.contains('swipe-bg')) bgR.style.opacity = curX < -20 ? '1' : '0';
    }, {passive:true});

    item.addEventListener('touchend', function(){
      swiping = false;
      item.classList.remove('swiping');
      item.style.transform = '';
      var bgL = item.previousElementSibling;
      var bgR = item.nextElementSibling;
      if(bgL) bgL.style.opacity = '0';
      if(bgR) bgR.style.opacity = '0';
      if(curX > 60){
        // Swipe destra ? segna come fatto
        toggleTodo(tid);
      } else if(curX < -60){
        // Swipe sinistra ? elimina
        delTodo(tid);
      }
    });
  });
}

// ---- IMPOSTAZIONI SEZIONI ESPANDIBILI ----
function toggleImpProfilo() {
  var card = document.getElementById('imp-profilo-card');
  var body = document.getElementById('imp-profilo-body');
  var chev = document.getElementById('imp-profilo-chevron');
  if (!card || !body) return;
  var isOpen = body.classList.toggle('open');
  card.classList.toggle('open', isOpen);
  if (chev) chev.classList.toggle('open', isOpen);
  if (isOpen) {
    // Popola i campi con i dati attuali
    var me = lsG('ct_me', null);
    if (!me) return;
    var pRep = document.getElementById('pf-rep');
    var pNuc = document.getElementById('pf-nuc');
    var pGrado = document.getElementById('pf-grado');
    var pAva = document.getElementById('pf-ava');
    if (pRep) pRep.value = me.reparto || '';
    if (pNuc) pNuc.value = me.nucleo || '';
    if (pGrado) pGrado.value = me.grado || '';
    if (pAva) pAva.value = me.ava || '';
    // Anagrafica (Nome / Cognome) — separata dal nickname
    var pNome = document.getElementById('pf-nome');
    var pCogn = document.getElementById('pf-cognome');
    var _anagImp = (typeof _nomeAnagrafico === 'function') ? _nomeAnagrafico(me) : { nome: me.nome, cognome: me.cognome };
    if (pNome) pNome.value = _anagImp.nome || me.nome || '';
    if (pCogn) pCogn.value = _anagImp.cognome || me.cognome || '';
    // Aggiorna preview avatar e griglia
    var prev = document.getElementById('pf-ava-prev');
    if (prev) {
      if (me.ava) { prev.style.backgroundImage='url('+me.ava+')'; prev.style.backgroundSize='cover'; prev.style.backgroundPosition='center'; prev.textContent=''; }
      else { prev.style.backgroundImage=''; prev.textContent='👤'; }
    }
    // Renderizza griglia avatar
    if(typeof renderAvatarPicker === 'function') renderAvatarPicker('avatar-picker-grid', 'pf-ava-prev', 'pf-ava');
    // Aggiorna label grado
    if (me.grado && typeof prevGrado === 'function') prevGrado(me.grado, 'pf-grado');
    // Tipo reparto
    var tipoCorrente = me.tipo || me.tipoRep || 'ter';
    var pfTipoEl = document.getElementById('pf-tipo');
    if(pfTipoEl) pfTipoEl.value = tipoCorrente;
    // Resetta solo i pill dentro il form profilo impostazioni
    var pfTipoWrap = pfTipoEl ? pfTipoEl.parentElement : null;
    if(pfTipoWrap){
      pfTipoWrap.querySelectorAll('.trep-pill').forEach(function(p){ p.style.background='transparent'; p.style.color='var(--txt)'; p.style.fontWeight='600'; });
      var active = pfTipoWrap.querySelector('.trep-pill[onclick*="\''+tipoCorrente+'\'"]');
      if(active){ active.style.background='var(--blue)'; active.style.color='#fff'; active.style.fontWeight='800'; }
    }
  }
}
function toggleImpSec(id,arrId){
  var el=document.getElementById(id);if(!el)return;
  // supporta sia classe open (display block) sia max-height
  var isMH=el.style.maxHeight!==undefined&&el.getAttribute("style")&&el.getAttribute("style").indexOf("max-height")!==-1;
  if(isMH){
    var open=el.style.maxHeight&&el.style.maxHeight!=="0px"&&el.style.maxHeight!=="0";
    el.style.maxHeight=open?"0":"2000px";
    if(arrId){var a=document.getElementById(arrId);if(a)a.style.transform=open?"":"rotate(90deg)";}
  } else {
    el.classList.toggle("open");
    if(arrId){var a2=document.getElementById(arrId);if(a2)a2.style.transform=el.classList.contains("open")?"rotate(90deg)":"";}
  }
}
// ---- GESTIONE NOTIFICHE ----
function aggNotifStatus(){
  var el=document.getElementById("notif-status-txt");
  var elSub=document.getElementById("notif-status-sub");
  var tog=document.getElementById("tog-notif-master");
  var prefs=lsG("ct_notif_prefs",{mattina:true,todo:true,agenda:true,festivi:true,preturno:true,bacheca:true});
  if(!("Notification" in window)){
    if(el) el.textContent="Non supportate dal browser";
    if(elSub) elSub.textContent="Non supportate dal browser";
    return;
  }
  var p=Notification.permission;
  var txt = p==="granted" ? "✓ Attive" : (p==="denied" ? "⛔ Bloccate — sblocca nel browser" : "Tocca per abilitare");
  if(el) el.innerHTML=txt;
  if(elSub) elSub.textContent=txt;
  if(tog) tog.checked = (p==="granted");
  ["mattina","todo","agenda","festivi","bacheca"].forEach(function(k){
    var t=document.getElementById("tog-notif-"+k);
    if(t) t.checked = (prefs[k]!==false);
  });
  /* §63 — stato del toggle "Notifiche divertenti" + token FCM/permessi */
  var funEl=document.getElementById("tog-notif-fun");
  if(funEl) funEl.checked = _notifFunAttivo();
  var fcm=document.getElementById("fcm-status-txt");
  if(fcm){
    var meN=lsG("ct_me",null)||{};
    var tok=String(meN.fcmToken||"") || ((Array.isArray(meN.fcmTokens)&&meN.fcmTokens[0])||"");
    var permTxt = p==="granted" ? "permesso concesso" : (p==="denied" ? "permesso negato" : "permesso da chiedere");
    fcm.textContent = (tok ? "✓ Token attivo" : "⚠ Nessun token") + " · " + permTxt +
      (tok ? "" : " (apri l'app con internet per registrarlo)");
  }
  var pre=_nfAnticipoMin();
  var subEl=document.getElementById("sub-preturno");
  var labels={60:"1h prima",360:"6h prima",720:"12h prima",1440:"24h prima"};
  if(subEl) subEl.textContent = labels[pre] ? "Attivo: "+labels[pre] : (pre>0?(pre>=60?(pre/60)+"h":""+pre+"min")+" prima":"Disabilitato");
  // Evidenzia bottone attivo
  document.querySelectorAll(".notif-pre-btn").forEach(function(b){
    var isActive = parseInt(b.getAttribute("data-min")) === pre;
    b.classList.toggle("btn-p", isActive);
    b.classList.toggle("btn-g", !isActive);
  });
}
function toggleNotifMaster(){
  if(!("Notification" in window)){toast("Non supportato","err");return;}
  if(Notification.permission==="granted"){toast("Per revocare usa le impostazioni del browser","info");return;}
  if(Notification.permission==="denied"){toast("🚫 Notifiche bloccate — sblocca nelle impostazioni del browser","err");return;}
  Notification.requestPermission().then(function(r){
    aggNotifStatus();
    if(r==="granted"){
      toast("🔔 Notifiche abilitate!","ok");
      scheduleAllTodoNotif();
      lsG("ct_ag",[]).forEach(function(a){if(a.notif>0)schedulaNotifAgenda(a);});
      scheduleNotifMattutina();
      // Ora che il permesso è concesso (gesto utente), registra il Service Worker
      // FCM e salva il token push: solo così le push arrivano ad app chiusa.
      if(window.FirebaseModule && typeof window.FirebaseModule.initFCM === "function"){
        window._fcmRunning = false; // consenti un nuovo tentativo dopo il consenso
        window.FirebaseModule.initFCM().catch(function(){});
      }
      // Notifica di test immediata
      setTimeout(function(){
        new Notification("🔔 C-Turni — Notifiche attive",{
          body:"Riceverai avvisi per turni, to-do e appuntamenti.",
          icon:_NOTIF_ICON
        });
      },500);
    } else {
      toast("Notifiche bloccate","err");
    }
  });
}
function toggleNotifPref(key,btn){
  var prefs=lsG("ct_notif_prefs",{mattina:true,todo:true,agenda:true,festivi:true,preturno:true});
  prefs[key]=!prefs[key];lsS("ct_notif_prefs",prefs);
  if(btn)btn.classList.toggle("on",prefs[key]);
  _syncNotifPrefs();
  toast((prefs[key]?"✅ ":"🔕 ")+key+(prefs[key]?" attivo":" disattivato"),"ok");
}
function setPreturno(min){
  lsS("ct_notif_pre",min);aggNotifStatus();toggleImpSec("sec-preturno","arr-pre");
  _syncNotifPrefs();
  toast(min>0?"⏰ "+(min>=60?(min/60)+"h":""+min+"min")+" prima":"🔕 Pre-turno off","ok");
}
// Alias usato dai nuovi bottoni anticipo pre-turno
function setNotifPre(min){
  min = parseInt(min, 10);
  if(isNaN(min) || min < 0) min = 60;
  lsS("ct_notif_pre", min);
  _syncNotifPrefs();
  aggNotifStatus();
  /* §47 — nuovo anticipo: azzera il dedupe dei turni futuri e rigenera subito
     la coda in IndexedDB con i nuovi `fireAt` (prima restavano i vecchi). */
  try { _nfNotifPurgeTurniFuturi(); } catch(e){}
  if(typeof schedulaPreTurniFirebase === 'function'){
    lsS("ct_push_scheduled", []);
    setTimeout(schedulaPreTurniFirebase, 300);
  }
  try { if(typeof _nfNotifQueueRebuild === 'function') _nfNotifQueueRebuild(true); } catch(e){}
  var hTxt = (min < 60) ? (min + ' minuti') : ((Math.round(min / 6) / 10) + ' ore');
  toast("⏰ Notifica turno impostata a " + hTxt + " prima", "ok");
}
// Salva preferenze notifiche nel profilo utente su Firestore
function _syncNotifPrefs(){
  if(!window.FirebaseModule) return;
  var sess=lsG("ct_session",null);
  if(!sess||!sess.userId) return;
  var me=lsG("ct_me",null);
  if(!me) return;
  me.notif_prefs=lsG("ct_notif_prefs",{});
  me.notif_prefs.fun=_notifFunAttivo();
  me.notif_fun=_notifFunAttivo();
  me.notif_pre=_nfAnticipoMin();
  lsS("ct_me",me);
  window.FirebaseModule.saveUserProfile(sess.userId,me,me.reparto).catch(function(){});
}

function inviaNotifTest(){
  if(!("Notification" in window)||Notification.permission!=="granted"){
    toast("🚫 Abilita prima le notifiche","err");return;
  }
  var me=lsG("ct_me",null);
  new Notification("🔔 C-Turni — Test notifica",{
    body:"Ciao "+(me?me.nome:"!")+" — le notifiche funzionano correttamente.",
    icon:_NOTIF_ICON
  });
  toast("🔔 Notifica inviata","ok");
}

/* ══════════════════════════════════════════════════════════════════════
   §63 · NOTIFICHE DIVERTENTI — frasi ironiche a rotazione
   ----------------------------------------------------------------------
   Toggle utente: localStorage `ct_notif_fun` (0/1), sincronizzato anche in
   `notif_prefs.fun` sul profilo Firestore. L'helper `_getNotifTesto()` è
   usato dalla coda pre-turno, dai promemoria Agenda/To-Do e dal pulsante
   "Prova notifica". Quando è OFF restituisce stringhe vuote: i chiamanti
   ricadono sui testi standard (zero regressioni).
   ══════════════════════════════════════════════════════════════════════ */
function _notifFunAttivo(){
  try { return localStorage.getItem('ct_notif_fun') === '1'; } catch(e){ return false; }
}

var _NOTIF_FUN = {
  mattina: [
    '☕ Il caffè è già in stato di allerta: tra {ore}h hai turno {sigla} ({orario}).',
    '🌅 Buongiorno (si fa per dire): tra {ore}h si attacca con {sigla}. Divisa pronta?',
    '⏰ Il letto ti supplica di restare, ma il turno {sigla} ({orario}) non aspetta.',
    '🥐 Cornetto caldo e pazienza fredda: tra {ore}h inizia il tuo {sigla} ({orario}).',
    '🚨 Sveglia tattica in arrivo: tra {ore}h sei di {sigla}. Coraggio, prima inizi e prima smonti!'
  ],
  pomeriggio: [
    '🍝 Digerisci in fretta: tra {ore}h inizia il {sigla} ({orario}).',
    "☀️ Mentre gli altri pensano all'aperitivo, tu prepari il turno {sigla} ({orario}).",
    '⚡ Ricarica le batterie: tra {ore}h si entra in servizio ({sigla}).',
    '☕ Pennichella annullata per esigenze di servizio: tra {ore}h attacchi col {sigla} ({orario}).',
    '🕒 Il pomeriggio è giovane, il tuo turno {sigla} ({orario}) parte tra {ore}h!'
  ],
  notte: [
    '🦉 Modalità gufo attivata: tra {ore}h turno Notte ({orario}). Fai scorta di caffè!',
    '🌙 La città dorme, tu vegli (e sbadigli). Turno Notte tra {ore}h.',
    '📻 Radio accesa e occhi aperti: tra {ore}h si parte con la Notte ({orario}).',
    '🦇 Il turno dei veri eroi (e degli insonni): Notte ({orario}) tra {ore}h.',
    '✨ Stelle in cielo e caffè in thermos: tra {ore}h inizia la Notte ({orario}).'
  ],
  consorziato: [
    '🚗 Trasferta in vista! Tra {ore}h turno {sigla} {caserma}. Controlla se offrono il caffè.',
    '🗺️ Oggi si gioca fuori casa: turno {sigla} tra {ore}h. Navigatore pronto?',
    '🧭 Missione fuori porta: tra {ore}h sei di {sigla} {caserma}. Fatti valere!',
    '🎒 Valigia no, ma divisa sì: tra {ore}h turno consorziato {sigla} ({orario}).'
  ],
  riposo: [
    '🛋️ Allerta massima: domani è RIPOSO! Spegni la sveglia e non rispondere a nessuno.',
    '🔋 Modalità divano autorizzata: goditi il tuo {sigla}, te lo sei meritato.',
    '🔕 Radio spenta, telefono in silenzioso: domani è {sigla} sacro!',
    '😎 Nessun orario, nessuna fretta: domani comanda il {sigla}.'
  ],
  ferie: [
    "🏖️ Chi è di turno? Non tu! Goditi le Ferie e dimentica l'orario.",
    '✈️ Servizio sospeso per manifesta libertà. Buona licenza!',
    '🌴 Avviso urgente: zero turni in vista. Dedicati solo al relax!',
    '🧳 Modalità vacanza inserita: i turni possono aspettare, goditi la licenza!'
  ],
  studio: [
    '📚 Niente pattuglia, oggi si combatte sui libri! Buon Permesso Studio.',
    "⏱️ Uscita tattica in programma: oggi hai un Permesso Orario. Scappa appena scatta l'ora!",
    '🎓 Oggi il tuo turno è tra codici e appunti: in bocca al lupo per lo studio!',
    '⚡ Permesso attivo in giornata: orologio puntato e fuga strategica autorizzata.'
  ],
  agenda: [
    '📌 Promemoria dal tuo io del passato: {titolo}. Non fare finta di niente!',
    "✅ C'è un compito che ti guarda male: {titolo}.",
    '🔔 Drin drin! Prima che ti passi di mente: {titolo}.',
    '🗓️ Segnato in Agenda e confermato: {titolo}. Non fartelo scappare!'
  ]
};

/* Categoria della frase in base al turno (o 'agenda' per i promemoria) */
function _notifCategoria(turno){
  var cod = String((turno && (turno.codice || turno.tipo)) || '').toUpperCase();
  var tp  = String((turno && turno.tipo) || '').toLowerCase();
  if(tp === 'agenda') return 'agenda';
  if(/^(M|ML|OBBM)$/.test(cod) || tp === 'mattina' || tp === 'ml' || tp === 'obbm') return 'mattina';
  if(/^(P|PL|OBBP)$/.test(cod) || tp === 'pomeriggio' || tp === 'pl' || tp === 'obbp') return 'pomeriggio';
  if(cod === 'N' || cod === 'S' || tp === 'notte' || tp === 'sera') return 'notte';
  if(/^(CM|CML|CP|CPL)$/.test(cod) || tp === 'cm' || tp === 'cml' || tp === 'cp' ||
     tp === 'cpl' || tp === 'consorziato') return 'consorziato';
  if(cod === 'R' || cod === 'RR' || cod === 'RECUPERO ORE' || tp === 'riposo' || tp === 'recupero') return 'riposo';
  if(cod === 'F' || cod === 'L' || tp === 'ferie' || tp === 'licenza') return 'ferie';
  if(cod === 'PSTUDIO' || tp === 'studio' || tp === 'permesso' || tp === 'corso' ||
     ['937','104','LS','FEST','CORSO','ESAME'].indexOf(cod) !== -1) return 'studio';
  return 'mattina';
}

/* Etichetta leggibile per le sigle non lavorative */
function _notifSiglaTxt(cat, cod){
  if(cat === 'riposo') return cod === 'RR' ? 'Recupero' : (cod === 'RECUPERO ORE' ? 'Recupero ore' : 'Riposo');
  if(cat === 'ferie')  return cod === 'L' ? 'Licenza' : 'Ferie';
  if(cat === 'studio') return 'Permesso studio';
  return cod || 'in servizio';
}

/* §63 — testo notifica (stile standard quando `fun` è OFF) */
function _getNotifTesto(turno, oreAnticipo, isFun){
  var fun = (isFun === undefined) ? _notifFunAttivo() : !!isFun;
  if(!fun) return { titolo: '', testo: '', fun: false, categoria: '' };
  var cat = _notifCategoria(turno);
  var lista = _NOTIF_FUN[cat] || _NOTIF_FUN.mattina;
  var cod = String((turno && (turno.codice || turno.tipo)) || '').toUpperCase();
  var orario = String((turno && turno.orario) || '').trim();
  if(!orario || !/\d/.test(orario)) orario = 'orario da definire';
  var caserma = String((turno && turno.consorziataCaserma) || '').trim();
  var oreN = Number(oreAnticipo);
  if(isNaN(oreN) || oreN < 0) oreN = 0;
  var ore = (oreN >= 60) ? (Math.round(oreN / 6) / 10) : (Math.round((oreN / 60) * 10) / 10);
  var tpl = lista[Math.floor(Math.random() * lista.length)] || lista[0];
  var testo = String(tpl)
    .replace(/\{ore\}/g, String(ore))
    .replace(/\{sigla\}/g, cat === 'agenda' ? '' : _notifSiglaTxt(cat, cod))
    .replace(/\{orario\}/g, orario)
    .replace(/\{caserma\}/g, caserma ? ('· ' + caserma) : '')
    .replace(/\{titolo\}/g, String((turno && (turno.titolo || turno.tit)) || 'il tuo impegno'));
  testo = testo.replace(/\s{2,}/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
  var emoji = (/^([^\w]+)/.exec(testo) || ['', ''])[1].trim();
  var titolo = 'C-Turni — ' + (emoji ? emoji + ' ' : '🎭 ')
             + (cat === 'agenda' ? 'Promemoria' : (cod || 'Turno'));
  return { titolo: titolo, testo: testo, fun: true, categoria: cat };
}
window._getNotifTesto   = _getNotifTesto;
window._notifFunAttivo  = _notifFunAttivo;
window._notifCategoria  = _notifCategoria;

/* ── Schermata dedicata "Notifiche" (figlia di .cont) ───────────────── */
function apriSubpagNotifiche(){
  _subpagMostra('subpag-notifiche');
  try { aggNotifStatus(); } catch(e){}
  try { if(navigator.vibrate) navigator.vibrate(6); } catch(e){}
}
window.apriSubpagNotifiche = apriSubpagNotifiche;

/* Toggle 🎭 Notifiche divertenti: salva, sincronizza e RISCIVE subito la coda */
function toggleNotifFun(on){
  try { localStorage.setItem('ct_notif_fun', on ? '1' : '0'); } catch(e){}
  var el = document.getElementById('tog-notif-fun');
  if(el) el.checked = !!on;
  try { _syncNotifPrefs(); } catch(e){}
  try { aggNotifStatus(); } catch(e){}
  var finish = function(){
    try { haptic('success'); } catch(e){}
    toast(on ? '🎭 Coda notifiche aggiornata con stile divertente!'
             : '🔔 Coda notifiche aggiornata con stile standard!', 'ok');
  };
  /* 1 · svuota la coda futura + pulisce i tag dei turni futuri dal registro */
  try { if(typeof _nfNotifPurgeTurniFuturi === 'function') _nfNotifPurgeTurniFuturi(); } catch(e){}
  /* 2 · rigenera i prossimi 7 giorni con lo stile nuovo */
  try {
    if(typeof _nfIdbClear === 'function'){
      _nfIdbClear('queue').then(function(){
        try {
          if(typeof _nfNotifQueueRebuild === 'function') _nfNotifQueueRebuild(true).then(finish).catch(finish);
          else finish();
        } catch(e){ finish(); }
      }).catch(function(){ finish(); });
      return;
    }
  } catch(e){}
  try {
    if(typeof _nfNotifQueueRebuild === 'function') _nfNotifQueueRebuild(true).then(finish).catch(finish);
    else finish();
  } catch(e){ finish(); }
}
window.toggleNotifFun = toggleNotifFun;

/* Prova immediata con lo stile attivo (standard o divertente) */
function _nfProvaNotifica(){
  var fun = _notifFunAttivo();
  var turno = null;
  try {
    var me = lsG('ct_me', null);
    if(me){
      var now = new Date();
      var oggi = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
      turno = _mioTurnoDelGiorno(lsG('ct_t', []), me, oggi);
    }
  } catch(e){}
  if(!turno) turno = { codice: 'M', tipo: 'mattina', orario: '06:00-14:00' };
  var pre = (typeof _nfAnticipoMin === 'function') ? _nfAnticipoMin() : 60;
  var obj = _getNotifTesto(turno, pre, fun);
  var cod = String(turno.codice || turno.tipo || 'M').toUpperCase();
  var titolo = (obj && obj.titolo) ? obj.titolo : ('⏰ C-Turni — Turno ' + cod);
  var orario = String(turno.orario || '');
  var body = (obj && obj.testo) ? obj.testo
           : ('Inizio alle ' + (orario.split('-')[0].trim() || '06:00') + (orario ? ' · ' + orario : ''));
  try {
    if('Notification' in window && Notification.permission === 'granted'){
      _nfShow(titolo, { body: body, tag: 'ct-prova-' + Date.now(), url: './index.html#dash' });
    }
  } catch(e){}
  toast('🔔 ' + titolo + ' — ' + body, 'ok');
  try { haptic('success'); } catch(e){}
}
window._nfProvaNotifica = _nfProvaNotifica;

/* Rigenera subito la coda locale (utile dopo cambi di preferenze) */
function _nfRigeneraCoda(){
  var done = function(n){
    toast('🔄 Coda notifiche rigenerata' + (n ? ' (' + n + ' programmate)' : ''), 'ok');
    try { aggNotifStatus(); } catch(e){}
  };
  try {
    if(typeof _nfNotifPurgeTurniFuturi === 'function') _nfNotifPurgeTurniFuturi();
    if(typeof _nfNotifQueueRebuild === 'function'){
      var p = _nfNotifQueueRebuild(true);
      if(p && typeof p.then === 'function'){
        p.then(done).catch(function(){ done(0); });
        return;
      }
      done(0);
      return;
    }
  } catch(e){}
  done(0);
}
window._nfRigeneraCoda = _nfRigeneraCoda;

/* ── §64.2 · Riprogrammazione totale (da Telecomando Superadmin) ───── */
function _nfForzaResyncCompleto(){
  try { if(typeof _nfNotifPurgeTurniFuturi === 'function') _nfNotifPurgeTurniFuturi(); } catch(e){}
  try { if(typeof _nfIdbClear === 'function') _nfIdbClear('queue'); } catch(e){}
  try { if(typeof _nfNotifQueueRebuild === 'function') _nfNotifQueueRebuild(true); } catch(e){}
  try { if(typeof scheduleAllTodoNotif === 'function') scheduleAllTodoNotif(); } catch(e){}
  try {
    (lsG('ct_ag', []) || []).forEach(function(a){
      if(a && a.notif > 0 && typeof schedulaNotifAgenda === 'function') schedulaNotifAgenda(a);
    });
  } catch(e){}
  try {
    if(typeof schedulaPreTurniFirebase === 'function'){
      lsS('ct_push_scheduled', []);
      setTimeout(schedulaPreTurniFirebase, 250);
    }
  } catch(e){}
}
window._nfForzaResyncCompleto = _nfForzaResyncCompleto;

/* Legge `forceNotifResyncTs` da config/app e, se più recente, ripianifica */
function _nfRemoteResync(cfg){
  var ts = Number(cfg && cfg.forceNotifResyncTs || 0);
  if(!ts) return;
  var last = 0;
  try { last = Number(localStorage.getItem('ct_last_notif_resync') || 0); } catch(e){}
  if(ts <= last) return;
  try { localStorage.setItem('ct_last_notif_resync', String(ts)); } catch(e){}
  try { _nfForzaResyncCompleto(); } catch(e){}
  try { toast('🔄 Notifiche riprogrammate dal comando', 'ok'); } catch(e){}
}
window._nfRemoteResync = _nfRemoteResync;

/* ══════════════════════════════════════════════════════════════════════
   §64.3 · SEGNALAZIONI BUG / CONSIGLI → collezione `segnalazioni`
   L'utente scrive; il Superadmin le legge dalla Console (regole: read/update
   solo Superadmin, create per qualsiasi utente autenticato).
   ══════════════════════════════════════════════════════════════════════ */
function apriSegnalazione(){
  var sel = document.getElementById('seg-tipo');
  if(sel) sel.value = 'bug';
  var ta = document.getElementById('seg-msg');
  if(ta) ta.value = '';
  var err = document.getElementById('seg-err'); if(err) err.classList.remove('on');
  var ok = document.getElementById('seg-ok'); if(ok) ok.classList.remove('on');
  openM('m-segnala');
}
function inviaSegnalazione(){
  var tipo = String((document.getElementById('seg-tipo') || {}).value || 'bug');
  var msg = String((document.getElementById('seg-msg') || {}).value || '').trim();
  var err = document.getElementById('seg-err'), ok = document.getElementById('seg-ok');
  var btn = document.getElementById('seg-invia');
  if(err) err.classList.remove('on');
  if(ok) ok.classList.remove('on');
  if(msg.length < 3){
    if(err){ err.textContent = 'Scrivi almeno qualche parola'; err.classList.add('on'); }
    return;
  }
  var me = lsG('ct_me', null) || {};
  var sess = lsG('ct_session', null) || {};
  var payload = {
    tipo: tipo,
    messaggio: msg,
    stato: 'aperta',
    uid: sess.userId || me.uid || '',
    nome: (String(me.cognome || '') + ' ' + String(me.nome || '')).trim(),
    grado: String(me.grado || ''),
    reparto: String(me.reparto || sess.reparto || ''),
    versioneApp: (typeof CT_APP_VERSION !== 'undefined') ? CT_APP_VERSION : '',
    userAgent: String(navigator.userAgent || '').slice(0, 240),
    ts: new Date().toISOString(),
    createdAt: Date.now()
  };
  if(btn){ btn.disabled = true; btn.textContent = '⏳ Invio…'; }
  var done = function(isOk, m){
    if(btn){ btn.disabled = false; btn.textContent = '📨 Invia segnalazione'; }
    if(isOk){
      if(ok){ ok.textContent = '✓ Grazie! Segnalazione inviata allo sviluppatore'; ok.classList.add('on'); }
      try { haptic('success'); } catch(e){}
      toast('Grazie! Segnalazione inviata allo sviluppatore', 'ok');
      setTimeout(function(){ try { closeM('m-segnala'); } catch(e){} }, 1900);
    } else {
      if(err){ err.textContent = m || 'Invio non riuscito, riprova.'; err.classList.add('on'); }
      toast(m || 'Invio non riuscito', 'err');
    }
  };
  try {
    if(!window._fbSetDoc || !window._fbDoc || !window._fbDb) throw new Error('Firebase non disponibile');
    var id = 'seg_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    window._fbSetDoc(window._fbDoc(window._fbDb, 'segnalazioni', id), payload)
      .then(function(){ done(true); })
      .catch(function(e){ done(false, 'Invio non riuscito: ' + (e && e.message ? e.message : e)); });
  } catch(e){
    done(false, 'Servizio non disponibile: ' + (e && e.message ? e.message : e));
  }
}
window.apriSegnalazione = apriSegnalazione;
window.inviaSegnalazione = inviaSegnalazione;

// ---- FESTIVIT ----
// (isFestivo e checkFestivoTurno definiti sopra con logica completa)
function checkFestivoTurno(t){
  if(!t) return;
  var me = lsG("ct_me", null);
  if(!me) return;
  var myPid = localStorage.getItem('ct_my_pid')||'';
  // Verifica che il turno appartenga all'utente
  if(String(t.pid)!==String(me.id) && String(t.pid)!==String(myPid) && !(me.uid && (t.uid===me.uid||t.ownerUid===me.uid))) return;

  var d = _parseDate(t.data);
  var isDomenica = (d.getDay() === 0);
  // Usa getNomeFestivo (esclude domeniche) per festività infrasettimanali
  var nomeFest = getNomeFestivo(t.data);
  // Patrono: leggi da impostazioni
  var patrono = lsG('ct_patrono', null);
  if(patrono && t.data === patrono && !isDomenica) nomeFest = nomeFest || 'Patrono';

  var tipiLavorativi = {mattina:1, ml:1, pomeriggio:1, pl:1, notte:1, sera:1};
  var matura = false;
  var motivo = '';

  if(nomeFest){
    // REGOLA 1: Festivo + Turno lavorativo ? +1 recupero maturato
    // §42 — usa il classificatore unico (custom/consorziati inclusi)
    if(_turnoLavorativo(t)){
      matura = true;
      motivo = 'Lavoro festivo: ' + nomeFest;
    }
  }

  if(!matura) return;

  var key = 'ct_rec_' + t.id;
  if(localStorage.getItem(key)) return; // già conteggiato
  localStorage.setItem(key, '1');

  var REC = lsG("ct_recuperi", []);
  REC.push({
    id: t.id,
    data: t.data,
    tipo: t.tipo,
    nomeFest: nomeFest,
    label: motivo,
    usato: false
  });
  lsS("ct_recuperi", REC);
  me.recuperiExtra = REC.filter(function(r){ return !r.usato; }).length;
  me.ct_recuperi = REC;
  lsS("ct_me", me);
  var U = lsG("ct_u", []);
  for(var i=0; i<U.length; i++){
    if(U[i].id===me.id || U[i].uid===me.uid){ U[i].recuperiExtra = me.recuperiExtra; break; }
  }
  lsS("ct_u", U);
  if(window.FirebaseModule){
    var sess = lsG('ct_session', null);
    if(sess && sess.userId) window.FirebaseModule.saveUserProfile(sess.userId, me, me.reparto).catch(function(){});
  }
  var prefs = lsG("ct_notif_prefs", {festivi:true});
  if(prefs.festivi !== false) toast('🏅 +1 Recupero: ' + motivo, 'ok');
}

// ---- TODO ----
// (var _tdFiltro già dichiarata sopra)
function schedulaNotifTodo(item){
  var prefs=lsG("ct_notif_prefs",{todo:true});if(prefs.todo===false)return;
  if(!item.data)return;
  var ora=item.ora||"08:00";
  var dt=new Date(item.data+"T"+ora+":00"),ms=dt-Date.now();if(ms<=0)return;
  var titolo="\u2705 C-Turni \u2014 "+item.tit;
  var body=(item.prio==="alta"?"\uD83D\uDD34 Alta priorit\u00E0 | ":"")+(item.note||"Promemoria di oggi");
  /* §63 — stile divertente (facoltativo) per i promemoria dei compiti */
  var _funTd = _getNotifTesto({ tipo:'agenda', titolo: item.tit }, 0, _notifFunAttivo());
  if(_funTd && _funTd.testo){ titolo = _funTd.titolo || titolo; body = _funTd.testo; }
  // Schedula push FCM — retry se FirebaseModule non ancora pronto
  function _doSchedule(){
    var sess=lsG("ct_session",null);
    if(sess&&sess.userId&&window.FirebaseModule&&typeof window.FirebaseModule.schedulePush==="function"){
      window.FirebaseModule.schedulePush(sess.userId,titolo,body,dt.toISOString(),_nfTagTodo(item && item.id ? item.id : (titolo||''))).catch(function(e){console.warn("schedulePush todo:",e.message);});
    } else {
      setTimeout(_doSchedule, 2000);
    }
  }
  _doSchedule();
  // Notifica locale se app aperta (§46 — stessa tag della push: niente doppioni)
  if("Notification" in window && Notification.permission==="granted"){
    var _tgTodo = _nfTagTodo(item.id != null ? item.id : titolo);
    setTimeout(function(){
      _nfShow(titolo,{ body: body, tag: _tgTodo, url:'./index.html#ag' });
    },Math.min(ms,2147483647));
  }
}
function scheduleAllTodoNotif(){lsG("ct_td",[]).forEach(function(t){if(!t.done)schedulaNotifTodo(t);});}
function salvaTodo(){
  var tit=document.getElementById("td-tit").value.trim();
  var err=document.getElementById("todo-err");err.classList.remove("on");
  if(!tit){err.classList.add("on");return;}
  var oraEl=document.getElementById("td-ora");
  var ora=oraEl?oraEl.value:"";
  var _editTd = window._tdEditId || null;
  var item={id:(_editTd || Date.now()),tit:tit,note:document.getElementById("td-note").value.trim(),
    prio:document.getElementById("td-prio").value,data:document.getElementById("td-data").value||"",
    ora:ora,ricor:document.getElementById("td-ricor").value||"",done:false};
  var condividi = document.getElementById('td-condividi') && document.getElementById('td-condividi').checked;
  // Assegnazione comando → militari (Blocco 3)
  var assegnamento = null;
  if(typeof _isComandoUI === 'function' && _isComandoUI()){
    assegnamento = _assegnaCampi('td');
    if(assegnamento){
      var _repAs = _repartoCorrente();
      if(!_repAs || _repAs.indexOf('privato_') === 0){
        toast('Per assegnare compiti devi avere un reparto','err');
        assegnamento = null;
      } else {
        Object.assign(item, assegnamento);
        condividi = true;
        var _chkT = document.getElementById('td-condividi'); if(_chkT) _chkT.checked = true;
      }
    }
  }
  if(condividi){
    var me=lsG('ct_me',null);
    // Verifica che l'utente abbia un reparto assegnato prima di condividere
    var _repTodo = (me && me.reparto) ? me.reparto.toLowerCase().replace(/\s+/g,'_') : null;
    var _sessTodo = lsG('ct_session', null);
    if(!_repTodo && _sessTodo && _sessTodo.reparto) _repTodo = _sessTodo.reparto.toLowerCase().replace(/\s+/g,'_');
    if(!_repTodo || _repTodo.startsWith('privato_')) {
      toast('Per condividere devi essere assegnato a un reparto','err');
      condividi = false;
      item.condiviso = false;
    } else {
      item.condiviso=true; item.autore=(me?(me.nome||'')+(me.cognome?' '+me.cognome:''):'').trim(); item.autoreUid=me?me.uid:'';
      if(window.FirebaseModule) window.FirebaseModule.saveTodoCondiviso(item).catch(function(e){ toast('Errore condivisione: '+e.message,'err'); });
    }
  }
  if(!assegnamento){
    var TD=lsG("ct_td",[]);
    var _idxTd = -1;
    if(_editTd){
      for(var _ti=0; _ti<TD.length; _ti++){ if(String(TD[_ti].id)===String(_editTd)){ _idxTd=_ti; break; } }
    }
    if(_idxTd >= 0){
      item.done = !!TD[_idxTd].done;
      TD[_idxTd] = Object.assign({}, TD[_idxTd], item);
      item = TD[_idxTd];
    } else {
      TD.push(item);
    }
    lsS("ct_td",TD);
    if(window.FirebaseModule)window.FirebaseModule.saveTodo(TD);
    schedulaNotifTodo(item);
    if(ora&&item.data)_schedulaNotifPrecisa("\u23F0 To-Do: "+tit,item.data,ora);
  }
  window._tdEditId = null;
  closeM("m-todo");renderTodo();
  if(typeof renderTodoAg === 'function') renderTodoAg(_tdFiltroAg);
  if(typeof renderWidgetTodo === 'function') renderWidgetTodo();
  var chk=document.getElementById('td-condividi');if(chk)chk.checked=false;
  ["td-tit","td-note","td-data","td-ora"].forEach(function(id){var e=document.getElementById(id);if(e)e.value="";});
  // Reset assegnazione (Blocco 3)
  window._assegnaState.td = {tutto:false,uids:[]};
  var _awT = document.getElementById('td-assegna-wrap'); if(_awT) _awT.style.display='none';
  var _abT = document.getElementById('td-assegna-reset'); if(_abT) _abT.style.display='none';
  if(assegnamento){
    _assegnaNotifica(item, 'td');
    if(typeof renderComando === 'function') renderComando();
    toast('✅ Compito assegnato a ' + item.assegnatoNomi.join(', '), 'ok');
    return;
  }
  var _meRep=lsG('ct_me',null); var rep=(_meRep&&_meRep.reparto)?_meRep.reparto:'?';
  toast(condividi?"\u2705 Condiviso nel reparto ["+rep+"]":"Promemoria salvato","ok");
}

// ---- AGENDA ----
function schedulaNotifAgenda(item){
  var prefs=lsG("ct_notif_prefs",{agenda:true});if(prefs.agenda===false)return;
  var dt=new Date(item.data+"T"+(item.ora||"08:00")+":00");
  var scheduleAt=new Date(dt.getTime()-((item.notif||0)*60000));
  var ms=scheduleAt-Date.now();if(ms<=0)return;
  var titoloAg="\uD83D\uDCC5 C-Turni \u2014 "+item.tit;
  var bodyAg=(item.ora?"Ore "+item.ora+" | ":"")+(item.luogo||"");
  /* §63 — stile divertente (facoltativo) per gli appuntamenti */
  var _funAg = _getNotifTesto({ tipo:'agenda', titolo: item.tit }, item.notif||0, _notifFunAttivo());
  if(_funAg && _funAg.testo){ titoloAg = _funAg.titolo || titoloAg; bodyAg = _funAg.testo; }
  function _doScheduleAg(){
    var sess=lsG("ct_session",null);
    if(sess&&sess.userId&&window.FirebaseModule&&typeof window.FirebaseModule.schedulePush==="function"){
      window.FirebaseModule.schedulePush(sess.userId,titoloAg,bodyAg,scheduleAt.toISOString(),_nfTagAgenda(item.id)).catch(function(e){console.warn("schedulePush agenda:",e.message);});
    } else {
      setTimeout(_doScheduleAg, 2000);
    }
  }
  _doScheduleAg();
  if("Notification" in window && Notification.permission==="granted"){
    var _tgAg = _nfTagAgenda(item.id);
    setTimeout(function(){
      _nfShow(titoloAg,{ body: bodyAg, tag: _tgAg, url:'./index.html#ag' });
    },Math.min(ms,2147483647));
  }
}
function salvaAgenda(){
  var tit=document.getElementById("ag-tit").value.trim(),dt=document.getElementById("ag-data").value;
  var err=document.getElementById("agenda-err");err.classList.remove("on");
  if(!tit||!dt){err.classList.add("on");return;}
  var item={id:(window._agEditId || Date.now()),tit:tit,data:dt,ora:document.getElementById("ag-ora").value||"",
    luogo:document.getElementById("ag-luogo").value.trim()||"",note:document.getElementById("ag-note").value.trim()||"",
    notif:parseInt(document.getElementById("ag-notif").value)||0};
  var condividi = document.getElementById('ag-condividi') && document.getElementById('ag-condividi').checked;
  // Assegnazione comando → militari (Blocco 3)
  var assegnamento = null;
  if(typeof _isComandoUI === 'function' && _isComandoUI()){
    assegnamento = _assegnaCampi('ag');
    if(assegnamento){
      var _repAsA = _repartoCorrente();
      if(!_repAsA || _repAsA.indexOf('privato_') === 0){
        toast('Per assegnare appuntamenti devi avere un reparto','err');
        assegnamento = null;
      } else {
        Object.assign(item, assegnamento);
        condividi = true;
        var _chkA = document.getElementById('ag-condividi'); if(_chkA) _chkA.checked = true;
      }
    }
  }
  if(condividi){
    var me=lsG('ct_me',null);
    // Verifica che l'utente abbia un reparto assegnato prima di condividere
    var _repAg = (me && me.reparto) ? me.reparto.toLowerCase().replace(/\s+/g,'_') : null;
    var _sessAg = lsG('ct_session', null);
    if(!_repAg && _sessAg && _sessAg.reparto) _repAg = _sessAg.reparto.toLowerCase().replace(/\s+/g,'_');
    if(!_repAg || _repAg.startsWith('privato_')) {
      toast('Per condividere devi essere assegnato a un reparto','err');
      condividi = false;
      item.condiviso = false;
    } else {
      item.condiviso=true; item.autore=(me?(me.nome||'')+(me.cognome?' '+me.cognome:''):'').trim(); item.autoreUid=me?me.uid:'';
      if(window.FirebaseModule) window.FirebaseModule.saveAgendaCondivisa(item).catch(function(e){ toast('Errore condivisione: '+e.message,'err'); });
    }
  }
  if(!assegnamento){
    var AG=lsG("ct_ag",[]);
    var _editAg = window._agEditId || null;
    var _idxAg = -1;
    if(_editAg){
      for(var _ai=0; _ai<AG.length; _ai++){ if(String(AG[_ai].id)===String(_editAg)){ _idxAg=_ai; break; } }
    }
    if(_idxAg >= 0){
      if(!condividi) item.condiviso = false;
      AG[_idxAg] = Object.assign({}, AG[_idxAg], item);
      item = AG[_idxAg];
    } else {
      AG.push(item);
    }
    AG.sort(function(a,b){return a.data>b.data?1:-1;});lsS("ct_ag",AG);
    if(item.notif>0)schedulaNotifAgenda(item);
    if(window.FirebaseModule) window.FirebaseModule.saveAgenda(AG).catch(function(){});
  }
  window._agEditId = null;
  closeM("m-agenda");renderAgenda();
  if(typeof renderAgendaPg === 'function') renderAgendaPg();
  if(typeof renderWidgetAgenda === 'function') renderWidgetAgenda();
  var chk=document.getElementById('ag-condividi');if(chk)chk.checked=false;
  ["ag-tit","ag-data","ag-ora","ag-luogo","ag-note"].forEach(function(id){var e=document.getElementById(id);if(e)e.value="";});
  // Reset assegnazione (Blocco 3)
  window._assegnaState.ag = {tutto:false,uids:[]};
  var _awA = document.getElementById('ag-assegna-wrap'); if(_awA) _awA.style.display='none';
  var _abA = document.getElementById('ag-assegna-reset'); if(_abA) _abA.style.display='none';
  if(assegnamento){
    _assegnaNotifica(item, 'ag');
    if(typeof renderComando === 'function') renderComando();
    toast('✅ Appuntamento assegnato a ' + item.assegnatoNomi.join(', '), 'ok');
    return;
  }
  var _meRep2=lsG('ct_me',null); var rep2=(_meRep2&&_meRep2.reparto)?_meRep2.reparto:'?';
  toast(condividi?"\u2705 Condiviso nel reparto ["+rep2+"]":"Appuntamento salvato","ok");
}
function delAgenda(id){
  var AG = lsG("ct_ag",[]).filter(function(x){return x.id!==id;});
  lsS("ct_ag", AG);
  if(window.FirebaseModule) window.FirebaseModule.deleteAgenda(id).catch(function(){});
  renderAgenda();
  if(typeof renderAgendaPg === 'function') renderAgendaPg();
  if(typeof renderWidgetAgenda === 'function') renderWidgetAgenda();
}

function rinviaAgenda(id){
  // Cerca prima in agenda personale, poi in condivisa
  var AG=lsG("ct_ag",[]);
  var a=AG.find(function(x){return x.id===id;});
  var isCondivisa = false;
  if(!a){
    var AGc=lsG("ct_ag_condivisa",[]);
    a=AGc.find(function(x){return x.id===id;});
    isCondivisa = !!a;
  }
  if(!a)return;
  var html=
    '<div id="m-rinvia-ag" style="display:flex;position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:99999;align-items:flex-end;justify-content:center;backdrop-filter:blur(3px)">'
    +'<div style="background:var(--card);border-radius:24px 24px 0 0;width:100%;max-width:520px;padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -8px 32px rgba(0,0,0,.4)">'
    +'<div style="width:36px;height:4px;background:var(--border2);border-radius:2px;margin:0 auto 14px"></div>'
    +'<div style="font-size:15px;font-weight:800;margin-bottom:14px">🕐 Rinvia: '+ctEsc(a.tit)+'</div>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">'
    +'<button class="btn btn-g btn-sm" onclick="_rinviaAgRel('+id+',1,'+isCondivisa+')">+1 giorno</button>'
    +'<button class="btn btn-g btn-sm" onclick="_rinviaAgRel('+id+',3,'+isCondivisa+')">+3 giorni</button>'
    +'<button class="btn btn-g btn-sm" onclick="_rinviaAgRel('+id+',7,'+isCondivisa+')">+1 settimana</button>'
    +'</div>'
    +'<div class="fg"><label>Oppure scegli data e ora</label>'
    +_ctDatePicker('ra-data', a.data, 'ra-ora', a.ora||'')
    +'</div>'
    +'<div style="display:flex;gap:10px;margin-top:4px">'
    +'<button class="btn btn-g" style="flex:1" onclick="document.getElementById(\'m-rinvia-ag\').remove()">Annulla</button>'
    +'<button class="btn btn-p" style="flex:1" onclick="_rinviaAgData('+id+','+isCondivisa+')">🕐 Rinvia</button>'
    +'</div></div></div>';
  document.body.insertAdjacentHTML('beforeend',html);
}

function _rinviaAgRel(id,giorni,isCondivisa){
  if(isCondivisa){
    var AGc=lsG("ct_ag_condivisa",[]);
    var a=AGc.find(function(x){return x.id===id;});
    if(!a)return;
    var base=new Date(a.data+'T00:00:00');
    base.setDate(base.getDate()+giorni);
    a.data=base.toISOString().slice(0,10);
    lsS("ct_ag_condivisa",AGc);
    if(window.FirebaseModule)window.FirebaseModule.saveAgendaCondivisa(a).catch(function(){});
    var bs=document.getElementById('m-rinvia-ag');if(bs)bs.remove();
    renderAgendaPg();
    toast("🕐 Rinviato al "+a.data,"ok");
    return;
  }
  var AG=lsG("ct_ag",[]);
  var a=AG.find(function(x){return x.id===id;});
  if(!a)return;
  var base=new Date(a.data+'T00:00:00');
  base.setDate(base.getDate()+giorni);
  a.data=base.toISOString().slice(0,10);
  AG.sort(function(x,y){return x.data>y.data?1:-1;});
  lsS("ct_ag",AG);
  if(window.FirebaseModule)window.FirebaseModule.saveAgenda(AG).catch(function(){});
  if(a.condiviso&&window.FirebaseModule)window.FirebaseModule.saveAgendaCondivisa(a).catch(function(){});
  if(a.notif>0)schedulaNotifAgenda(a);
  var bs=document.getElementById('m-rinvia-ag');if(bs)bs.remove();
  renderAgenda();
  if(typeof renderAgendaPg==='function') renderAgendaPg();
  toast("🕐 Rinviato al "+a.data,"ok");
}

function _rinviaAgData(id,isCondivisa){
  var data=(document.getElementById('ra-data')||{}).value;
  var ora=(document.getElementById('ra-ora')||{}).value||'';
  if(!data){toast("Scegli una data","err");return;}
  if(isCondivisa){
    var AGc=lsG("ct_ag_condivisa",[]);
    var a=AGc.find(function(x){return x.id===id;});
    if(!a)return;
    a.data=data;if(ora)a.ora=ora;
    lsS("ct_ag_condivisa",AGc);
    if(window.FirebaseModule)window.FirebaseModule.saveAgendaCondivisa(a).catch(function(){});
    var bs=document.getElementById('m-rinvia-ag');if(bs)bs.remove();
    renderAgendaPg();
    toast("🕐 Rinviato al "+data+(ora?" ore "+ora:""),"ok");
    return;
  }
  var AG=lsG("ct_ag",[]);
  var a=AG.find(function(x){return x.id===id;});
  if(!a)return;
  a.data=data;if(ora)a.ora=ora;
  AG.sort(function(x,y){return x.data>y.data?1:-1;});
  lsS("ct_ag",AG);
  if(window.FirebaseModule)window.FirebaseModule.saveAgenda(AG).catch(function(){});
  if(a.condiviso&&window.FirebaseModule)window.FirebaseModule.saveAgendaCondivisa(a).catch(function(){});
  if(a.notif>0)schedulaNotifAgenda(a);
  var bs=document.getElementById('m-rinvia-ag');if(bs)bs.remove();
  renderAgenda();
  if(typeof renderAgendaPg==='function') renderAgendaPg();
  toast("🕐 Rinviato al "+data+(ora?" ore "+ora:""),"ok");
}
// -- Dettaglio appuntamento personale --------------------------
function apriDettaglioAgenda(id){
  var AG = lsG('ct_ag',[]);
  var a = AG.find(function(x){ return x.id===id; });
  if(!a) return;
  var mN=["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
  var d = new Date(a.data+'T00:00:00');
  var html = '<div id="m-det-ag" style="display:flex;position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:99999;align-items:flex-end;justify-content:center;backdrop-filter:blur(3px)">'
    +'<div style="background:var(--card);border-radius:24px 24px 0 0;width:100%;max-width:520px;padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -8px 32px rgba(0,0,0,.4)">'
    +'<div style="width:36px;height:4px;background:var(--border2);border-radius:2px;margin:0 auto 16px"></div>'
    +'<div style="font-size:18px;font-weight:900;margin-bottom:4px">'+ctEsc(a.tit)+'</div>'
    +'<div style="font-size:13px;color:var(--txt2);margin-bottom:14px">📅 '+d.getDate()+' '+mN[d.getMonth()]+' '+d.getFullYear()+(a.ora?' &nbsp;🕐 '+a.ora:'')+'</div>'
    +(a.luogo?'<div style="font-size:12px;color:var(--txt2);margin-bottom:8px">📍 '+ctEsc(a.luogo)+'</div>':'')
    +(a.note?'<div style="font-size:12px;color:var(--txt2);margin-bottom:14px;padding:10px;background:var(--bg2);border-radius:10px">'+a.note+'</div>':'')
    +'<div style="display:flex;gap:10px;margin-top:8px">'
    +'<button class="btn btn-g" style="flex:1" onclick="document.getElementById(\'m-det-ag\').remove()">Chiudi</button>'
    +'<button class="btn btn-p" style="flex:1" onclick="document.getElementById(\'m-det-ag\').remove();rinviaAgenda('+id+')">🕐 Rinvia</button>'
    +'<button class="btn btn-d btn-sm" style="width:auto" onclick="document.getElementById(\'m-det-ag\').remove();delAgenda('+id+')">🗑</button>'
    +'</div></div></div>';
  document.body.insertAdjacentHTML('beforeend', html);
}
function apriDettaglioAgendaCondivisa(id){
  var AG = lsG('ct_ag_condivisa',[]);
  var a = AG.find(function(x){ return x.id===id; });
  if(!a) return;
  var mN=["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
  var d = new Date(a.data+'T00:00:00');
  var html = '<div id="m-det-ag-cond" style="display:flex;position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:99999;align-items:flex-end;justify-content:center;backdrop-filter:blur(3px)">'
    +'<div style="background:var(--card);border-radius:24px 24px 0 0;width:100%;max-width:520px;padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -8px 32px rgba(0,0,0,.4)">'
    +'<div style="width:36px;height:4px;background:var(--border2);border-radius:2px;margin:0 auto 16px"></div>'
    +'<div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.7px;color:var(--blue);margin-bottom:6px">👥 Impegno Reparto</div>'
    +'<div style="font-size:18px;font-weight:900;margin-bottom:4px">'+ctEsc(a.tit)+'</div>'
    +'<div style="font-size:13px;color:var(--txt2);margin-bottom:14px">📅 '+d.getDate()+' '+mN[d.getMonth()]+' '+d.getFullYear()+(a.ora?' &nbsp;🕐 '+a.ora:'')+'</div>'
    +(a.luogo?'<div style="font-size:12px;color:var(--txt2);margin-bottom:8px">📍 '+ctEsc(a.luogo)+'</div>':'')
    +(a.note?'<div style="font-size:12px;color:var(--txt2);margin-bottom:8px;padding:10px;background:var(--bg2);border-radius:10px">'+a.note+'</div>':'')
    +(a.autore?'<div style="font-size:11px;color:var(--txt3);margin-bottom:14px">Aggiunto da: '+a.autore+'</div>':'')
    +'<div style="display:flex;gap:10px;margin-top:8px">'
    +'<button class="btn btn-g" style="flex:1" onclick="document.getElementById(\'m-det-ag-cond\').remove()">Chiudi</button>'
    +'<button class="btn btn-p" style="flex:1" onclick="document.getElementById(\'m-det-ag-cond\').remove();rinviaAgenda('+id+')">🕐 Rinvia</button>'
    +'</div></div></div>';
  document.body.insertAdjacentHTML('beforeend', html);
}

// Filter chips agenda — struttura pronta, logica filtro da implementare
function filtraAgenda(tipo, btn) {
  document.querySelectorAll('.ag-chip').forEach(function(c){ c.classList.remove('on'); });
  if(btn) btn.classList.add('on');
  renderAgendaPg(tipo);
}

// Popola il Bento Box riepilogo in cima all'Agenda
function _aggiornaBentoAg() {
  var oggi = new Date().toISOString().slice(0,10);
  var mN = ["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];
  var AG = lsG("ct_ag",[]).filter(function(x){ return x.data >= oggi; });
  var TD = lsG("ct_td",[]).filter(function(x){ return !x.done; });

  var nApp = document.getElementById('ag-bento-n-app');
  var nTodo = document.getElementById('ag-bento-n-todo');
  if(nApp) nApp.textContent = AG.length;
  if(nTodo) nTodo.textContent = TD.length;

  // Prossimo evento (appuntamento o todo con data)
  var prossimo = null;
  AG.forEach(function(a){ if(!prossimo || a.data < prossimo.data) prossimo = {tit:a.tit, data:a.data, tipo:'app'}; });
  TD.forEach(function(t){ if(t.data && (!prossimo || t.data < prossimo.data)) prossimo = {tit:t.tit, data:t.data, tipo:'todo'}; });

  var titEl = document.getElementById('ag-bento-prossimo-tit');
  var datEl = document.getElementById('ag-bento-prossimo-data');
  if(titEl && datEl) {
    if(prossimo) {
      var d = new Date(prossimo.data+"T00:00:00");
      titEl.textContent = (prossimo.tipo==='todo'?'✓ ':'📅 ') + prossimo.tit;
      datEl.textContent = d.getDate()+' '+mN[d.getMonth()]+' '+d.getFullYear();
    } else {
      titEl.textContent = 'Nessun evento imminente';
      datEl.textContent = '';
    }
  }
}

// Render agenda nella pagina dedicata (pag-ag)
/* §27 — Bento tiles iOS 27 (stile Apple Reminders) */
/* §39 — Smart Lists 2×2 interattive: ogni tile È un filtro. Tap = filtra,
   secondo tap = torna a "Tutti". */
window._agFiltro = window._agFiltro || '';
function _agSetFiltro(f){
  window._agFiltro = (window._agFiltro === f) ? '' : f;
  _agIOSTiles();
  _agApplicaFiltro();
  if(typeof renderAgendaPg === 'function') renderAgendaPg();
  if(navigator.vibrate) navigator.vibrate(6);
}
function _agApplicaFiltro(){
  var f = window._agFiltro || '';
  var av = document.getElementById('ag-section-avvisi');
  var ag = document.getElementById('ag-section-agenda');
  var cp = document.getElementById('ag-section-compiti');
  var showAv = (f === '' || f === 'comando');
  var showAg = (f === '' || f === 'oggi' || f === 'programmati');
  var showCp = (f === '' || f === 'compiti' || f === 'oggi');
  if(ag) ag.style.display = showAg ? '' : 'none';
  if(cp) cp.style.display = showCp ? '' : 'none';
  if(av && !showAv) av.style.display = 'none';
  else if(av && showAv) av.style.display = '';
}
function _agConteggi(){
  var oggi = new Date().toISOString().slice(0,10);
  var AG = (lsG('ct_ag', []) || []).filter(function(a){ return a && a.data >= oggi; });
  var AGoggi = AG.filter(function(a){ return a.data === oggi; });
  var TD = (lsG('ct_td', []) || []).filter(function(t){ return t && !t.done && !t.completato; });
  var TDoggi = TD.filter(function(t){ return t && String(t.data||'') === oggi; });
  var AV = (typeof _bachecaAttivi === 'function' ? _bachecaAttivi() : (typeof _bachecaCarica === 'function' ? _bachecaCarica() : [])) || [];
  var TDdone = (lsG('ct_td', []) || []).filter(function(t){ return t && (t.done || t.completato); });
  return { oggi: AGoggi.length + TDoggi.length, programmati: AG.length, compiti: TD.length, comando: AV.length, completati: TDdone.length, avvisi: AV };
}
function _agIOSTiles(){
  var box = document.getElementById('ag-ios-tiles');
  if(!box) return;
  var c = _agConteggi();
  var f = window._agFiltro || '';
  var tiles = [
    { k: 'oggi',        ico: '📅', col: 'var(--ios-accent)',  n: c.oggi,        lbl: 'Oggi' },
    { k: 'programmati', ico: '🗓️', col: 'var(--ios-red)',     n: c.programmati, lbl: 'Programmati' },
    { k: 'compiti',     ico: '✅', col: 'var(--ios-orange)',  n: c.compiti,     lbl: 'Compiti' },
    { k: 'comando',     ico: '📣', col: 'var(--ios-indigo)',  n: c.comando,     lbl: 'Comando' }
  ];
  box.innerHTML = tiles.map(function(t){
    var on = (f === t.k) ? ' on' : '';
    var dot = (t.k === 'comando' && c.comando > 0) ? '<span class="ios-tile-dot"></span>' : '';
    return '<div class="ios-tile' + on + '" data-agf="' + t.k + '" onclick="_agSetFiltro(\'' + t.k + '\')">'
      + '<div class="ios-tile-ico" style="background:' + t.col + '">' + t.ico + dot + '</div>'
      + '<div class="ios-tile-body"><div class="ios-tile-num">' + t.n + '</div>'
      + '<div class="ios-tile-lbl">' + t.lbl + '</div></div></div>';
  }).join('');
  _agApplicaFiltro();
}

/* §39 — Compiti completati: riga discreta espandibile in fondo alla sezione */
function _agRenderCompletati(){
  var wrap = document.getElementById('ag-list-completati-wrap');
  var list = document.getElementById('ag-list-completati');
  var cnt = document.getElementById('ag-completed-count');
  if(!wrap || !list) return;
  var done = (lsG('ct_td', []) || []).filter(function(t){ return t && (t.done || t.completato); });
  done.sort(function(a,b){ return String(b.completatoIl || b.data || '').localeCompare(String(a.completatoIl || a.data || '')); });
  if(cnt) cnt.textContent = done.length;
  if(!done.length){ wrap.style.display = 'none'; list.innerHTML = ''; return; }
  wrap.style.display = '';
  list.innerHTML = done.slice(0, 20).map(function(t){
    return '<div class="ag-item ag-item-done">'
      + '<div class="ag-check on" aria-hidden="true">✓</div>'
      + '<div class="ag-item-body"><div class="ag-item-title" style="text-decoration:line-through;opacity:.7">' + ctEsc(t.tit || '') + '</div></div>'
      + '</div>';
  }).join('');
}
function _agToggleCompletati(){
  var list = document.getElementById('ag-list-completati');
  var arr = document.getElementById('ag-completed-arrow');
  if(!list) return;
  var open = list.style.display !== 'none';
  list.style.display = open ? 'none' : '';
  if(arr) arr.style.transform = open ? '' : 'rotate(90deg)';
}

/* ── §57 · AGENDA iOS 27 — accordion + modifica completa ─────────────
   Tre sezioni apribili (Avvisi · Appuntamenti · Compiti) con stato
   memorizzato in `ct_ag_acc`. Le modifiche riusano i modali esistenti,
   precompilati, senza duplicare dati. */
var _agAccKeys = ['avvisi', 'agenda', 'compiti'];
function _agAccLoad(){
  try { return lsG('ct_ag_acc', {}) || {}; } catch(e){ return {}; }
}
function _agAccApply(){
  var st = _agAccLoad();
  _agAccKeys.forEach(function(k){
    var sec = document.getElementById('ag-section-' + k);
    var btn = document.getElementById('ag-acc-btn-' + k);
    var collapsed = st[k] === false;      // default: sezione aperta
    if(sec) sec.classList.toggle('collapsed', collapsed);
    if(btn) btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  });
}
function toggleAgAcc(key){
  if(_agAccKeys.indexOf(key) === -1) return;
  var sec = document.getElementById('ag-section-' + key);
  if(!sec) return;
  var collapsed = !sec.classList.contains('collapsed');
  sec.classList.toggle('collapsed', collapsed);
  var btn = document.getElementById('ag-acc-btn-' + key);
  if(btn) btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  var st = _agAccLoad();
  st[key] = !collapsed;
  try { lsS('ct_ag_acc', st); } catch(e){}
  try { haptic('light'); } catch(e){}
}
function _agBadge(id, n, hot){
  var el = document.getElementById(id);
  if(!el) return;
  var num = Number(n) || 0;
  el.textContent = String(num);
  el.classList.toggle('hot', !!hot);
  /* iOS 27: il badge numerico compare solo se c'è qualcosa da mostrare */
  el.style.display = num > 0 ? '' : 'none';
}
window.toggleAgAcc = toggleAgAcc;

/* Appuntamenti — nuovo / modifica */
function apriNuovoAgenda(){
  window._agEditId = null;
  var t = document.querySelector('#m-agenda .mtit');
  if(t) t.textContent = '🗓 Nuovo Appuntamento';
  ['ag-tit','ag-luogo','ag-note'].forEach(function(id){ var e=document.getElementById(id); if(e) e.value=''; });
  var d = document.getElementById('ag-data'); if(d) d.value='';
  var dl = document.getElementById('ag-data-btn-lbl');
  if(dl){ dl.textContent='Seleziona...'; dl.style.color='var(--txt2)'; }
  var o = document.getElementById('ag-ora'); if(o) o.value='';
  var ol = document.getElementById('ag-ora-btn-lbl'); if(ol) ol.textContent='—';
  var n = document.getElementById('ag-notif'); if(n) n.value='0';
  var c = document.getElementById('ag-condividi'); if(c) c.checked=false;
  var err = document.getElementById('agenda-err'); if(err) err.classList.remove('on');
  openM('m-agenda');
}
function apriModAgenda(id){
  var a = null;
  lsG('ct_ag',[]).forEach(function(x){ if(String(x.id)===String(id)) a = x; });
  if(!a){ toast('Appuntamento non trovato','err'); return; }
  window._agEditId = a.id;
  var t = document.querySelector('#m-agenda .mtit');
  if(t) t.textContent = '✏️ Modifica Appuntamento';
  var e1 = document.getElementById('ag-tit');   if(e1) e1.value = a.tit || '';
  var e2 = document.getElementById('ag-data');  if(e2) e2.value = a.data || '';
  var dl = document.getElementById('ag-data-btn-lbl');
  if(dl){ dl.textContent = a.data ? fmtD(a.data) : 'Seleziona...'; dl.style.color = a.data ? 'var(--txt)' : 'var(--txt2)'; }
  var e3 = document.getElementById('ag-ora');   if(e3) e3.value = a.ora || '';
  var ol = document.getElementById('ag-ora-btn-lbl'); if(ol) ol.textContent = a.ora || '—';
  var e4 = document.getElementById('ag-luogo'); if(e4) e4.value = a.luogo || '';
  var e5 = document.getElementById('ag-note');  if(e5) e5.value = a.note || '';
  var e6 = document.getElementById('ag-notif'); if(e6) e6.value = String(a.notif || 0);
  var e7 = document.getElementById('ag-condividi'); if(e7) e7.checked = !!a.condiviso;
  var err = document.getElementById('agenda-err'); if(err) err.classList.remove('on');
  openM('m-agenda');
}
/* Compiti — nuovo / modifica */
function apriNuovoTodo(){
  window._tdEditId = null;
  var t = document.querySelector('#m-todo .mtit');
  if(t) t.textContent = '✅ Nuovo Promemoria';
  ['td-tit','td-note'].forEach(function(id){ var e=document.getElementById(id); if(e) e.value=''; });
  var d = document.getElementById('td-data'); if(d) d.value='';
  var dl = document.getElementById('td-data-btn-lbl');
  if(dl){ dl.textContent='Seleziona...'; dl.style.color='var(--txt2)'; }
  var o = document.getElementById('td-ora'); if(o) o.value='';
  var p = document.getElementById('td-prio'); if(p) p.value='media';
  var c = document.getElementById('td-condividi'); if(c) c.checked=false;
  var err = document.getElementById('todo-err'); if(err) err.classList.remove('on');
  openM('m-todo');
}
function apriModTodo(id){
  var t = null;
  lsG('ct_td',[]).forEach(function(x){ if(String(x.id)===String(id)) t = x; });
  if(!t){ toast('Compito non trovato','err'); return; }
  window._tdEditId = t.id;
  var mt = document.querySelector('#m-todo .mtit');
  if(mt) mt.textContent = '✏️ Modifica Compito';
  var e1 = document.getElementById('td-tit');  if(e1) e1.value = t.tit || '';
  var e2 = document.getElementById('td-note'); if(e2) e2.value = t.note || '';
  var e3 = document.getElementById('td-data'); if(e3) e3.value = t.data || '';
  var dl = document.getElementById('td-data-btn-lbl');
  if(dl){ dl.textContent = t.data ? fmtD(t.data) : 'Seleziona...'; dl.style.color = t.data ? 'var(--txt)' : 'var(--txt2)'; }
  var e4 = document.getElementById('td-ora');  if(e4) e4.value = t.ora || '';
  var e5 = document.getElementById('td-prio'); if(e5) e5.value = t.prio || 'media';
  var e6 = document.getElementById('td-condividi'); if(e6) e6.checked = !!t.condiviso;
  var err = document.getElementById('todo-err'); if(err) err.classList.remove('on');
  openM('m-todo');
}
window.apriNuovoAgenda = apriNuovoAgenda;
window.apriModAgenda   = apriModAgenda;
window.apriNuovoTodo   = apriNuovoTodo;
window.apriModTodo     = apriModTodo;

function renderAgendaPg(filtro) {
  if(typeof _agIOSTiles === 'function'){ try { _agIOSTiles(); } catch(e){} }
  if(typeof _agAccApply === 'function'){ try { _agAccApply(); } catch(e){} }
  if(typeof _agRenderCompletati === 'function'){ try { _agRenderCompletati(); } catch(e){} }
  var el  = document.getElementById('agenda-list-pg');
  var el2 = document.getElementById('agenda-condivisa-list-pg');
  var w2  = document.getElementById('agenda-condivisa-wrap-pg');
  if(!el) return;
  var oggi = new Date().toISOString().slice(0,10);
  var AG = lsG("ct_ag",[]).filter(function(x){ return x.data >= oggi; });
  var mN = ["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];
  if(!AG.length){
    el.innerHTML='<div class="ag-empty-state">'
      +'<svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">'
      +'<rect x="8" y="12" width="40" height="44" rx="6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
      +'<path d="M8 22h40" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
      +'<path d="M20 8v8M36 8v8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
      +'<circle cx="46" cy="46" r="12" fill="var(--bg)" stroke="currentColor" stroke-width="2"/>'
      +'<path d="M46 41v5l3 3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
      +'<rect x="16" y="30" width="12" height="2" rx="1" fill="currentColor" opacity=".4"/>'
      +'<rect x="16" y="36" width="18" height="2" rx="1" fill="currentColor" opacity=".3"/>'
      +'</svg>'
      +'<div class="ag-empty-title">Nessun appuntamento</div>'
      +'<div class="ag-empty-sub">Aggiungi il tuo primo appuntamento</div>'
      +'</div>';
  } else {
    el.innerHTML = AG.map(function(a){
      var d = new Date(a.data+"T00:00:00");
      var ora = a.ora ? '<div style="font-size:11px;color:var(--txt2);margin-top:2px">🕐 '+a.ora+'</div>' : '';
      var luogo = a.luogo ? '<div style="font-size:11px;color:var(--txt2);margin-top:2px">📍 '+ctEsc(a.luogo)+'</div>' : '';
      var note = a.note ? '<div style="font-size:11px;color:var(--txt2);margin-top:2px;font-style:italic">'+a.note+'</div>' : '';
      return '<div class="ag-item" onclick="apriDettaglioAgenda('+a.id+')" style="cursor:pointer">'+
        '<div class="ag-item-date"><div class="ag-item-date-day">'+d.getDate()+'</div><div class="ag-item-date-mon">'+mN[d.getMonth()]+'</div></div>'+
        '<div class="ag-item-body"><div class="ag-item-title">'+ctEsc(a.tit)+'</div>'+ora+luogo+note+'</div>'+
        '<div class="ag-item-snooze"><button class="ag-snooze-btn" onclick="event.stopPropagation();rinviaAgenda('+a.id+')" title="Rinvia">🕐</button></div>'+
        '<button class="ag-edit-btn" onclick="event.stopPropagation();apriModAgenda('+a.id+')" title="Modifica" aria-label="Modifica appuntamento">✏️</button>'+
        '<button onclick="event.stopPropagation();delAgenda('+a.id+')" style="background:none;border:none;color:var(--txt3);cursor:pointer;font-size:16px;appearance:none;-webkit-appearance:none;padding:10px 12px 10px 0;align-self:flex-start">🗑</button>'+
      '</div>';
    }).join('');
  }
  // Condivisi reparto — con dettagli completi e rinvia
  var AGcond = lsG('ct_ag_condivisa',[]).filter(function(x){ return x.data >= oggi; });
  if(el2 && w2){
    if(AGcond.length){
      w2.style.display='block';
      el2.innerHTML = AGcond.map(function(a){
        var d = new Date(a.data+"T00:00:00");
        var ora = a.ora ? '<div style="font-size:11px;color:var(--txt2);margin-top:2px">🕐 '+a.ora+'</div>' : '';
        var luogo = a.luogo ? '<div style="font-size:11px;color:var(--txt2);margin-top:2px">📍 '+ctEsc(a.luogo)+'</div>' : '';
        var note = a.note ? '<div style="font-size:11px;color:var(--txt2);margin-top:2px;font-style:italic">'+a.note+'</div>' : '';
        var autore = a.autore ? '<div style="font-size:10px;color:var(--txt3);margin-top:2px">👤 '+a.autore+'</div>' : '';
        return '<div class="ag-item" onclick="apriDettaglioAgendaCondivisa('+a.id+')" style="cursor:pointer">'+
          '<div class="ag-item-date"><div class="ag-item-date-day">'+d.getDate()+'</div><div class="ag-item-date-mon">'+mN[d.getMonth()]+'</div></div>'+
          '<div class="ag-item-body"><div class="ag-item-title">👥 '+ctEsc(a.tit)+'</div>'+ora+luogo+note+autore+'</div>'+
          '<div class="ag-item-snooze"><button class="ag-snooze-btn" onclick="event.stopPropagation();rinviaAgenda('+a.id+')" title="Rinvia">🕐</button></div>'+
          '<button onclick="event.stopPropagation();delAgendaCondivisa('+a.id+')" style="background:none;border:none;color:var(--txt3);cursor:pointer;font-size:16px;appearance:none;-webkit-appearance:none;padding:10px 12px 10px 0;align-self:flex-start">🗑</button>'+
        '</div>';
      }).join('');
    } else { w2.style.display='none'; }
  }
  // §57 — badge contatore nella testata dell'accordion Appuntamenti
  try { _agBadge('ag-app-count', (AG.length + AGcond.length), false); } catch(e){}
  // Aggiorna bento box
  _aggiornaBentoAg();
  // Render anche i To-Do preservando il filtro attivo (non chiama di nuovo _aggiornaBentoAg)
  renderTodoAg(_tdFiltroAg||'tutti', true);
  // Avvisi del Comandante (bacheca) sempre aggiornati nella pagina Agenda
  if(typeof renderAvvisiAgenda === 'function') renderAvvisiAgenda();
}

// Filtro attivo nella pagina Agenda: 'tutto' | 'agenda' | 'compiti' | 'avvisi'.
// Usato da renderAvvisiAgenda() per decidere quando la hero card degli avvisi
// deve occupare spazio in cima alla pagina: nessuno spazio vuoto quando non
// ci sono avvisi (filtro "tutto"), ma sempre visibile se l'utente seleziona
// esplicitamente il filtro "Avvisi".
var _agPgFiltro = 'tutto';
// Filter chips agenda pagina
function filtraAgendaPg(tipo, btn) {
  _agPgFiltro = tipo || 'tutto';
  document.querySelectorAll('.ag-chip').forEach(function(c){ c.classList.remove('on'); });
  if(btn) btn.classList.add('on');
  var secAg = document.getElementById('ag-section-agenda');
  var secTd = document.getElementById('ag-section-compiti');
  // NB: #ag-section-avvisi è gestita da renderAvvisiAgenda() (chiamata da
  // renderAgendaPg) così la hero tiene conto sia del filtro sia degli avvisi.
  if(tipo === 'agenda')  { if(secAg) secAg.style.display=''; if(secTd) secTd.style.display='none'; }
  else if(tipo === 'compiti') { if(secAg) secAg.style.display='none'; if(secTd) secTd.style.display=''; }
  else if(tipo === 'avvisi') { if(secAg) secAg.style.display='none'; if(secTd) secTd.style.display='none'; }
  else { if(secAg) secAg.style.display=''; if(secTd) secTd.style.display=''; }
  renderAgendaPg(tipo);
}

// Render To-Do nella pagina Agenda
var _tdFiltroAg = 'tutti';
function filtraTodoAg(f) {
  _tdFiltroAg = f;
  ['tutti','oggi','alta'].forEach(function(k){
    var b = document.getElementById('tf-'+k+'-ag');
    if(b){ b.classList.toggle('on', k===f); }
  });
  renderTodoAg(f);
}
function renderTodoAg(filtro, skipBento) {
  var el = document.getElementById('todo-list-ag');
  if(!el) return;
  var oggi = new Date().toISOString().slice(0,10);
  var TD = lsG("ct_td",[]);
  /* §57 — contatore "da completare" nella testata dell'accordion Compiti */
  try {
    var _tdTutti = lsG('ct_td', []) || [];
    var _tdAperti = _tdTutti.filter(function(x){ return !x.done; }).length;
    _agBadge('ag-td-count', _tdAperti, false);
  } catch(e){}
  if(filtro === 'oggi') TD = TD.filter(function(t){ return t.data === oggi; });
  else if(filtro === 'alta') TD = TD.filter(function(t){ return t.prio === 'alta' && !t.done; });
  if(!TD.length){
    el.innerHTML='<div class="ag-empty-state">'
      +'<svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">'
      +'<rect x="8" y="8" width="40" height="48" rx="6" stroke="currentColor" stroke-width="2"/>'
      +'<path d="M18 22h20M18 30h20M18 38h12" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".5"/>'
      +'<circle cx="46" cy="46" r="12" fill="var(--bg)" stroke="currentColor" stroke-width="2"/>'
      +'<path d="M41 46l3 3 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
      +'</svg>'
      +'<div class="ag-empty-title">Nessun compito</div>'
      +'<div class="ag-empty-sub">Aggiungi il tuo primo compito</div>'
      +'</div>';
    return;
  }
  var mN = ["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];
  el.innerHTML = TD.map(function(t){
    var done = t.done;
    var isAlta = t.prio === 'alta';
    var dataStr = '';
    if(t.data){ var d=new Date(t.data+"T00:00:00"); dataStr='<span class="ag-todo-date">📅 '+d.getDate()+' '+mN[d.getMonth()]+'</span>'; }
    var noteStr = t.note ? '<div class="ag-todo-note">'+ctEsc(t.note)+'</div>' : '';
    var prioBadge = t.prio ? '<span class="ag-todo-prio ag-todo-prio-'+t.prio+'">'+(t.prio==='alta'?'Alta':t.prio==='media'?'Media':'Bassa')+'</span>' : '';
    return '<div class="ag-todo-card'+(done?' ag-todo-done':'')+(isAlta?' ag-todo-alta':'')+'">'
      +'<button class="ag-todo-chk'+(done?' on':'')+'" onclick="toggleTodo('+t.id+');renderTodoAg(\''+(filtro||'tutti')+'\')">'+(done?'<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>':'')+'</button>'
      +'<div class="ag-todo-body">'
        +'<div class="ag-todo-title'+(done?' ag-todo-done-txt':'')+'">'+ctEsc(t.tit)+'</div>'
        +noteStr
        +'<div class="ag-todo-meta">'
          +prioBadge
          +dataStr
        +'</div>'
      +'</div>'
      +'<button class="ag-edit-btn" onclick="event.stopPropagation();apriModTodo('+t.id+')" title="Modifica" aria-label="Modifica compito">✏️</button>'
      +'<button class="ag-todo-menu" onclick="event.stopPropagation();_openTodoMenu('+t.id+',\''+(filtro||'tutti')+'\')" aria-label="Opzioni">'
        +'<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>'
      +'</button>'
    +'</div>';
  }).join('');
  // Aggiorna bento box se chiamata direttamente (non da renderAgendaPg)
  if(!skipBento && typeof _aggiornaBentoAg === 'function') _aggiornaBentoAg();
}

function renderAgenda(){
  var el=document.getElementById("agenda-list");if(!el)return;
  var AG=lsG("ct_ag",[]).filter(function(x){return x.data>=new Date().toISOString().slice(0,10);});
  if(!AG.length){el.innerHTML='<div style="text-align:center;color:var(--txt2);padding:40px;font-size:13px">Nessun appuntamento 📅</div>';return;}
  var mN=["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];
  el.innerHTML=AG.map(function(a){
    var d=new Date(a.data+"T00:00:00");
    var dayNum=d.getDate();
    var monStr=mN[d.getMonth()];
    var ora=a.ora?'<div style="font-size:11px;color:var(--txt2);margin-top:2px">🕐 '+a.ora+'</div>':"";
    var luogo=a.luogo?'<div style="font-size:11px;color:var(--txt2);margin-top:2px">📍 '+ctEsc(a.luogo)+'</div>':"";
    var note=a.note?'<div style="font-size:11px;color:var(--txt2);margin-top:2px">'+a.note+'</div>':"";
    return '<div class="ag-item">'+
      '<div class="ag-item-date"><div class="ag-item-date-day">'+dayNum+'</div><div class="ag-item-date-mon">'+monStr+'</div></div>'+
      '<div class="ag-item-body">'+
        '<div class="ag-item-title">'+ctEsc(a.tit)+'</div>'+
        ora+luogo+note+
      '</div>'+
      '<div class="ag-item-snooze">'+
        '<button class="ag-snooze-btn" onclick="event.stopPropagation();rinviaAgenda('+a.id+')" title="Rinvia">🕐</button>'+
      '</div>'+
      '<button onclick="delAgenda('+a.id+')" style="background:none;border:none;color:var(--txt3);cursor:pointer;font-size:16px;appearance:none;-webkit-appearance:none;padding:10px 12px 10px 0;align-self:flex-start">🗑</button>'+
    '</div>';
  }).join("");
}

// ---- TODO/AGENDA CONDIVISI ----
function renderTodoCondivisi(){
  var wrap=document.getElementById('todo-condivisi-wrap');
  var el=document.getElementById('todo-condivisi-list');
  if(!el)return;
  var TD=lsG('ct_td_condivisi',[]);
  // Compiti assegnati: visibili a comando e destinatari (non agli altri militari)
  var _meT=lsG('ct_me',null);
  var _myUidT=String(_meT?(_meT.uid||_meT.id||''):'');
  var _isComT=(typeof _isComandoUI==='function') && _isComandoUI();
  TD=TD.filter(function(t){
    if(_isComT || !t.assegnatoA || !t.assegnatoA.length) return true;
    if(t.assegnatoA.indexOf('tutto')!==-1) return true;
    return t.assegnatoA.indexOf(_myUidT)!==-1;
  });
  if(!TD.length){if(wrap)wrap.style.display='none';return;}
  if(wrap)wrap.style.display='block';
  el.innerHTML=TD.map(function(t){
    var scad=t.data?'<span style="font-size:10px;color:var(--txt2);margin-left:6px">📅 '+t.data.split('-').reverse().join('/')+'</span>':"";
    var autore=t.autore?'<span style="font-size:10px;color:var(--txt2)"> — '+t.autore+'</span>':"";
    var prioCol={alta:'var(--red)',media:'var(--gold)',bassa:'var(--green)'}[t.prio]||'var(--txt2)';
    var prio=t.prio?'<span style="font-size:9px;font-weight:700;color:'+prioCol+';text-transform:uppercase;margin-left:6px">'+t.prio+'</span>':"";
    var assegn=(t.assegnatoA && t.assegnatoA.length)
      ? '<span style="font-size:9px;font-weight:800;color:var(--blue);background:rgba(66,133,244,.14);border-radius:6px;padding:2px 6px;margin-left:6px">🔟 '+(t.assegnatoNomi?ctEsc(t.assegnatoNomi.join(', ')):'assegnato')+'</span>' : "";
    var statoT=(t.assegnatoA && t.assegnatoA.length)
      ? (t.stato==='fatto'
          ? '<span style="font-size:9px;font-weight:800;color:var(--green);background:rgba(6,214,160,.14);border-radius:6px;padding:2px 6px">✓ Fatto'+(t.fattoDa?' da '+ctEsc(t.fattoDa):'')+'</span>'
          : '<span style="font-size:9px;font-weight:800;color:var(--gold);background:rgba(212,175,55,.14);border-radius:6px;padding:2px 6px">📥 Da fare</span>')
      : "";
    return '<div class="todo-item" style="opacity:'+(t.done?.5:1)+';flex-direction:column;align-items:stretch;gap:6px">'
      +'<div style="display:flex;align-items:flex-start;gap:8px">'
      +'<div style="flex:1;min-width:0"><div style="font-weight:700;font-size:13px">👥 '+ctEsc(t.tit)+autore+'</div>'
      +(t.note?'<div style="font-size:11px;color:var(--txt2);margin-top:2px">'+ctEsc(t.note)+'</div>':"")
      +'<div style="display:flex;align-items:center;flex-wrap:wrap;gap:4px;margin-top:4px">'+scad+prio+assegn+statoT+'</div>'
      +'</div>'
      +'<button onclick="delTodoCondiviso('+t.id+')" title="Completato/Elimina" style="background:none;border:none;color:var(--txt3);cursor:pointer;font-size:14px;appearance:none;-webkit-appearance:none;flex-shrink:0;padding:4px">🗑</button>'
      +'</div>'
      +'<div style="display:flex;gap:6px">'
      +'<button onclick="rinviaTodoCondiviso('+t.id+')" style="flex:1;background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:5px 8px;font-size:11px;font-weight:700;color:var(--blue);cursor:pointer;appearance:none;-webkit-appearance:none;">🕐 Rinvia</button>'
      +'<button onclick="toggleTodoCondiviso('+t.id+')" style="flex:1;background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:5px 8px;font-size:11px;font-weight:700;color:'+(t.done?'var(--green)':'var(--txt2)')+';cursor:pointer;appearance:none;-webkit-appearance:none;">'+(t.done?'✓ Fatto':'☐ Segna fatto')+'</button>'
      +'</div>'
      +'</div>';
  }).join('');
}
function renderAgendaCondivisa(){
  var wrap=document.getElementById('agenda-condivisa-wrap');
  var el=document.getElementById('agenda-condivisa-list');
  if(!el)return;
  var _meA2=lsG('ct_me',null);
  var _myUidA2=String(_meA2?(_meA2.uid||_meA2.id||''):'');
  var _isComA2=(typeof _isComandoUI==='function') && _isComandoUI();
  var AG=lsG('ct_ag_condivisa',[]).filter(function(x){
    if(x.data<new Date().toISOString().slice(0,10)) return false;
    if(_isComA2 || !x.assegnatoA || !x.assegnatoA.length) return true;
    if(x.assegnatoA.indexOf('tutto')!==-1) return true;
    return x.assegnatoA.indexOf(_myUidA2)!==-1;
  });
  if(!AG.length){if(wrap)wrap.style.display='none';return;}
  if(wrap)wrap.style.display='block';
  var mN=["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];
  el.innerHTML=AG.map(function(a){
    var d=new Date(a.data+"T00:00:00"),ds=d.getDate()+" "+mN[d.getMonth()]+" "+d.getFullYear();
    var ora=a.ora?'<span style="margin-left:6px;color:var(--blue)">🕐 '+a.ora+'</span>':"";
    var autore=a.autore?'<span style="font-size:10px;color:var(--txt2)"> — '+a.autore+'</span>':"";
    var assegnA=(a.assegnatoA && a.assegnatoA.length)
      ? '<span style="font-size:9px;font-weight:800;color:var(--blue);background:rgba(66,133,244,.14);border-radius:6px;padding:2px 6px;margin-left:6px">🔟 '+(a.assegnatoNomi?ctEsc(a.assegnatoNomi.join(', ')):'assegnato')+'</span>' : "";
    return '<div class="ag-item" style="flex-direction:column;align-items:stretch;gap:6px">'
      +'<div style="display:flex;justify-content:space-between;align-items:flex-start">'
      +'<div><div style="font-weight:700;font-size:13px">👥 '+ctEsc(a.tit)+autore+assegnA+'</div>'
      +'<div style="font-size:11px;color:var(--txt2);margin-top:2px">📅 '+ds+ora+'</div>'
      +(a.luogo?'<div style="font-size:11px;color:var(--txt2);margin-top:2px">📍 '+ctEsc(a.luogo)+'</div>':"")
      +(a.note?'<div style="font-size:11px;color:var(--txt2);margin-top:2px">'+a.note+'</div>':"")
      +'</div>'
      +'<button onclick="delAgendaCondivisa('+a.id+')" title="Elimina" style="background:none;border:none;color:var(--txt3);cursor:pointer;font-size:16px;appearance:none;-webkit-appearance:none">🗑</button>'
      +'</div>'
      +'<button onclick="rinviaAgenda('+a.id+')" style="background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:5px 8px;font-size:11px;font-weight:700;color:var(--blue);cursor:pointer;appearance:none;-webkit-appearance:none;width:100%;">🕐 Rinvia impegno</button>'
      +'</div>';
  }).join('');
}
function delTodoCondiviso(id){
  // Aggiorna subito la cache locale
  var TD = lsG('ct_td_condivisi', []).filter(function(x){ return x.id !== id; });
  lsS('ct_td_condivisi', TD);
  renderTodoCondivisi();
  if(window.FirebaseModule) window.FirebaseModule.deleteTodoCondiviso(id).catch(function(){});
}
function toggleTodoCondiviso(id){
  var TD = lsG('ct_td_condivisi', []);
  var t = TD.find(function(x){ return x.id === id; });
  if(!t) return;
  t.done = !t.done;
  // Compito assegnato: aggiorna stato e avvisa chi lo ha assegnato
  if(t.assegnatoA && t.assegnatoA.length){
    var _meF = lsG('ct_me', null);
    var _nomeF = _meF ? (((_meF.nome||'')+' '+(_meF.cognome||'')).trim()) : '';
    if(t.done){
      t.stato = 'fatto';
      t.fattoIl = new Date().toISOString();
      t.fattoDa = _nomeF;
      t.fattoDaUid = _meF ? (_meF.uid || _meF.id) : '';
      if(t.assegnatoDaUid && String(t.assegnatoDaUid) !== String(_meF ? (_meF.uid || _meF.id) : '')){
        _cambioTurnoNotifica(t.assegnatoDaUid, 'Compito completato: ' + (t.tit||''),
          'Completato da ' + (_nomeF || 'un militare') + '.', '✅');
      }
    } else {
      t.stato = 'assegnato';
      t.fattoIl = null;
      t.fattoDa = '';
      t.fattoDaUid = '';
    }
  }
  lsS('ct_td_condivisi', TD);
  renderTodoCondivisi();
  if(typeof _renderCompitiComando === 'function') _renderCompitiComando();
  if(window.FirebaseModule) window.FirebaseModule.saveTodoCondiviso(t).catch(function(){});
}
function rinviaTodoCondiviso(id){
  var TD = lsG('ct_td_condivisi', []);
  var t = TD.find(function(x){ return x.id === id; });
  if(!t) return;
  var oggi = new Date().toISOString().slice(0,10);
  var dataBase = t.data && t.data >= oggi ? t.data : oggi;
  var html =
    '<div id="m-rinvia-tc" style="display:flex;position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:99999;align-items:flex-end;justify-content:center;backdrop-filter:blur(3px)">'
    +'<div style="background:var(--card);border-radius:24px 24px 0 0;width:100%;max-width:520px;padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -8px 32px rgba(0,0,0,.4)">'
    +'<div style="width:36px;height:4px;background:var(--border2);border-radius:2px;margin:0 auto 14px"></div>'
    +'<div style="font-size:15px;font-weight:800;margin-bottom:14px">🕐 Rinvia: '+ctEsc(t.tit)+'</div>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">'
    +'<button class="btn btn-g btn-sm" onclick="_rinviaTCRel('+id+',1)">+1 giorno</button>'
    +'<button class="btn btn-g btn-sm" onclick="_rinviaTCRel('+id+',3)">+3 giorni</button>'
    +'<button class="btn btn-g btn-sm" onclick="_rinviaTCRel('+id+',7)">+1 settimana</button>'
    +'</div>'
    +'<div class="fg"><label>Oppure scegli data</label>'
    +_ctDatePicker('rtc-data', dataBase)
    +'</div>'
    +'<div style="display:flex;gap:10px;margin-top:12px">'
    +'<button class="btn btn-g" style="flex:1" onclick="document.getElementById(\'m-rinvia-tc\').remove()">Annulla</button>'
    +'<button class="btn btn-p" style="flex:1" onclick="_rinviaTCData('+id+')">🕐 Rinvia</button>'
    +'</div></div></div>';
  document.body.insertAdjacentHTML('beforeend', html);
}
function _rinviaTCRel(id, giorni){
  var TD = lsG('ct_td_condivisi', []);
  var t = TD.find(function(x){ return x.id === id; });
  if(!t) return;
  var oggi = new Date().toISOString().slice(0,10);
  var base = new Date((t.data && t.data >= oggi ? t.data : oggi)+'T00:00:00');
  base.setDate(base.getDate() + giorni);
  t.data = base.toISOString().slice(0,10);
  t.done = false;
  lsS('ct_td_condivisi', TD);
  if(window.FirebaseModule) window.FirebaseModule.saveTodoCondiviso(t).catch(function(){});
  var bs = document.getElementById('m-rinvia-tc'); if(bs) bs.remove();
  renderTodoCondivisi();
  toast('🕐 Rinviato al '+t.data, 'ok');
}
function _rinviaTCData(id){
  var data = (document.getElementById('rtc-data')||{}).value;
  if(!data){ toast('Scegli una data','err'); return; }
  var TD = lsG('ct_td_condivisi', []);
  var t = TD.find(function(x){ return x.id === id; });
  if(!t) return;
  t.data = data; t.done = false;
  lsS('ct_td_condivisi', TD);
  if(window.FirebaseModule) window.FirebaseModule.saveTodoCondiviso(t).catch(function(){});
  var bs = document.getElementById('m-rinvia-tc'); if(bs) bs.remove();
  renderTodoCondivisi();
  toast('🕐 Rinviato al '+data, 'ok');
}
function delAgendaCondivisa(id){
  // Aggiorna subito la cache locale
  var AG = lsG('ct_ag_condivisa', []).filter(function(x){ return x.id !== id; });
  lsS('ct_ag_condivisa', AG);
  renderAgendaCondivisa();
  if(window.FirebaseModule) window.FirebaseModule.deleteAgendaCondivisa(id).catch(function(){});
}

// ---- FERIE ----
// stepFerie e salvaFerie definiti sopra con logica pool completa

// ---- PASSWORD ----
/* ══════════════════════════════════════════════════════════════════════
   §56 · PASSWORD — recupero (richiesta al Superadmin) e cambio (Firebase Auth)
   ----------------------------------------------------------------------
   Il reset ufficiale passa da Firebase (`sendPasswordResetEmail`, inviata
   dalla Console Superadmin): l'utente imposta e conferma la nuova password
   nella pagina protetta di Firebase. Qui gestiamo lato client:
     · richiesta → /richieste_reset { email, nomeRichiedente, stato:'pending' }
     · cambio diretto per utenti già autenticati (`updatePassword`).
   L'SDK modular è caricato on-demand (stesso URL di firebase-manager.js,
   quindi già in cache): nessuna nuova dipendenza e nessun file toccato.
   ══════════════════════════════════════════════════════════════════════ */
var _fbAuthApiPromise = null;
function _fbAuthApi(){
  if(!_fbAuthApiPromise){
    _fbAuthApiPromise = import('https://www.gstatic.com/firebasejs/11.8.1/firebase-auth.js');
  }
  return _fbAuthApiPromise;
}

function apriResetPassword(fromSettings){
  var em = document.getElementById('rs-email');
  if(em){
    var me0 = lsG('ct_me', null) || {};
    var sess0 = lsG('ct_session', null) || {};
    var current = String(me0.email || sess0.email || '').trim();
    if(!current){
      var ae = document.getElementById('auth-email');
      current = ae ? String(ae.value || '').trim() : '';
    }
    em.value = current;
  }
  var me = lsG('ct_me', null) || {};
  var n = document.getElementById('rs-nome');
  var c = document.getElementById('rs-cognome');
  if(n && !n.value) n.value = String(me.nome || '');
  if(c && !c.value) c.value = String(me.cognome || '');
  var err = document.getElementById('rs-err'); if(err) err.classList.remove('on');
  var ok = document.getElementById('rs-ok'); if(ok) ok.classList.remove('on');
  var sec = document.getElementById('sec-pwd');
  if(fromSettings && sec) sec.classList.remove('open');
  openM('m-reset');
  setTimeout(function(){ if(em && em.focus) { try { em.focus(); } catch(e){} } }, 320);
}

function inviaRichiestaReset(){
  var emailEl = document.getElementById('rs-email');
  var email = String((emailEl && emailEl.value) || '').trim().toLowerCase();
  var err = document.getElementById('rs-err');
  var ok  = document.getElementById('rs-ok');
  var btn = document.getElementById('rs-send');
  if(err) err.classList.remove('on');
  if(ok) ok.classList.remove('on');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){
    if(err){ err.textContent = 'Inserisci un indirizzo email valido'; err.classList.add('on'); }
    return;
  }
  var nome = String((document.getElementById('rs-nome') || {}).value || '').trim();
  var cognome = String((document.getElementById('rs-cognome') || {}).value || '').trim();
  var sess = lsG('ct_session', null) || {};
  var payload = {
    email: email,
    nomeRichiedente: (nome + ' ' + cognome).trim(),
    ts: new Date().toISOString(),
    createdAt: Date.now(),
    stato: 'pending',
    uid: sess.userId || null
  };
  if(btn){ btn.disabled = true; btn.textContent = '⏳ Invio…'; }
  var finish = function(okFlag, msg){
    if(btn){ btn.disabled = false; btn.textContent = '📨 Richiedi reset'; }
    if(okFlag){
      if(ok){
        ok.textContent = "✓ Richiesta inviata all'amministratore. Riceverai l'email per impostare e confermare la nuova password appena approvata.";
        ok.classList.add('on');
      }
      try { haptic('success'); } catch(e){}
      toast("Richiesta inviata all'amministratore", 'ok');
      setTimeout(function(){ closeM('m-reset'); }, 2400);
    } else {
      if(err){ err.textContent = msg || 'Invio non riuscito. Riprova.'; err.classList.add('on'); }
      toast(msg || 'Invio non riuscito', 'err');
    }
  };
  try {
    if(!window._fbSetDoc || !window._fbDoc || !window._fbDb) throw new Error('Firebase non disponibile');
    var id = 'rr_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    window._fbSetDoc(window._fbDoc(window._fbDb, 'richieste_reset', id), payload)
      .then(function(){ finish(true); })
      .catch(function(e){
        console.warn('[reset]', e);
        finish(false, 'Richiesta non inviata: ' + (e && e.message ? e.message : e));
      });
  } catch(e){
    console.warn('[reset]', e);
    finish(false, 'Servizio non disponibile: ' + (e && e.message ? e.message : e));
  }
}
window.apriResetPassword = apriResetPassword;
window.inviaRichiestaReset = inviaRichiestaReset;

function cambiaPwd(){
  var nw = document.getElementById('p-new');
  var cf = document.getElementById('p-cf');
  var err = document.getElementById('pwd-err');
  var ok  = document.getElementById('pwd-ok');
  if(err) err.classList.remove('on');
  if(ok) ok.classList.remove('on');
  var np = nw ? String(nw.value || '') : '';
  var np2 = cf ? String(cf.value || '') : '';
  var fail = function(msg){
    if(err){ err.textContent = msg; err.classList.add('on'); }
    toast(msg, 'err');
  };
  if(np.length < 6){ fail('La password deve avere almeno 6 caratteri'); return; }
  if(np !== np2){ fail('Le due password non coincidono'); return; }
  _fbAuthApi().then(function(m){
    var user = window._fbAuth && window._fbAuth.currentUser;
    if(!user) throw { message: 'no-user' };
    return m.updatePassword(user, np);
  }).then(function(){
    try { var me = lsG('ct_me', null); if(me){ me.pw = np; lsS('ct_me', me); } } catch(e){}
    if(ok) ok.classList.add('on');
    if(nw) nw.value = '';
    if(cf) cf.value = '';
    try { haptic('success'); } catch(e){}
    toast('Password aggiornata ✓', 'ok');
  }).catch(function(e){
    var code = (e && e.code) || '';
    var msg = 'Impossibile aggiornare la password';
    if(code === 'auth/requires-recent-login'){
      msg = 'Per sicurezza devi rientrare: esci, accedi di nuovo e riprova.';
    } else if(code === 'auth/weak-password'){
      msg = 'Password troppo debole (minimo 6 caratteri).';
    } else if(code === 'auth/network-request-failed'){
      msg = 'Connessione assente: riprova quando sei online.';
    } else if(e && e.message === 'no-user'){
      msg = 'Sessione non valida: rientra e riprova.';
    } else if(e && e.message){
      msg = e.message;
    }
    fail(msg);
  });
}

// ---- RESET ----
function resetAll(tipo){
  ctConfirm('⚠️ Sei sicuro? Operazione irreversibile.', {title:'Reset Dati', ico:'⚠️', ok:'Procedi', danger:true}).then(function(ok){
    if(!ok) return;
    var sess = lsG("ct_session", null);
    var uid = sess && sess.userId;
    var me = lsG("ct_me", null);
    var rep = (me && me.reparto) ? me.reparto.toLowerCase().replace(/\s+/g,'_') : null;
    var isPrivato = !rep || rep.startsWith('privato_');
    if(tipo==="t" || tipo==="tp"){
      if(typeof _stopListeners === 'function') _stopListeners();
      lsS("ct_t",[]);
      if(tipo==="tp"){ lsS("ct_p",[]); localStorage.removeItem('ct_my_pid'); }
      if(window.FirebaseModule && rep && !isPrivato){
        (async function(){
          try{
            var _fbGetDocs2 = window._fbGetDocs;
            var _fbCollection2 = window._fbCollection;
            var _fbDeleteDoc2 = window._fbDeleteDoc;
            var _fbDoc2 = window._fbDoc;
            var _fbDb2 = window._fbDb;
            if(!_fbGetDocs2 || !_fbCollection2 || !_fbDeleteDoc2 || !_fbDoc2 || !_fbDb2) throw new Error('Firebase non pronto');
            var snap=await _fbGetDocs2(_fbCollection2(_fbDb2,'reparti',rep,'turni'));
            var batch=[];
            snap.forEach(function(d){batch.push(_fbDeleteDoc2(_fbDoc2(_fbDb2,'reparti',rep,'turni',d.id)));});
            await Promise.all(batch);
            if(tipo==="tp"){
              var snapP=await _fbGetDocs2(_fbCollection2(_fbDb2,'reparti',rep,'persone'));
              var batchP=[];
              snapP.forEach(function(d){batchP.push(_fbDeleteDoc2(_fbDoc2(_fbDb2,'reparti',rep,'persone',d.id)));});
              await Promise.all(batchP);
            }
          }catch(e){console.warn('resetAll Firebase:',e.message);}
          toast(tipo==="tp"?"Turni e persone eliminati":"Turni eliminati","ok");
          setTimeout(function(){ location.reload(); }, 1000);
        })();
      } else {
        toast(tipo==="tp"?"Turni e persone eliminati":"Turni eliminati","ok");
        if(typeof renderTurni==='function') renderTurni();
        if(typeof renderOggi==='function') renderOggi();
        if(typeof renderPers==='function') renderPers();
        if(typeof stats==='function') stats();
        if(typeof aggiornaWidget==='function') aggiornaWidget();
      }
    } else {
      var _doReset = function(){
        Object.keys(localStorage).filter(function(x){return x.startsWith("ct_");}).forEach(function(x){localStorage.removeItem(x);});
        toast("Reset completato. Disconnessione in corso...","ok");
        setTimeout(function(){location.reload();},1200);
      };
      if(window.FirebaseModule){
        (async function(){
          try{
            if(uid) await window.FirebaseModule.deleteUserData(uid, rep && !isPrivato ? rep : null);
            if(rep && !isPrivato){
              var _fbGetDocs3 = window._fbGetDocs;
              var _fbCollection3 = window._fbCollection;
              var _fbDeleteDoc3 = window._fbDeleteDoc;
              var _fbDoc3 = window._fbDoc;
              var _fbDb3 = window._fbDb;
              if(_fbGetDocs3 && _fbCollection3 && _fbDeleteDoc3 && _fbDoc3 && _fbDb3){
                var snap=await _fbGetDocs3(_fbCollection3(_fbDb3,'reparti',rep,'turni'));
                var b=[];
                snap.forEach(function(d){b.push(_fbDeleteDoc3(_fbDoc3(_fbDb3,'reparti',rep,'turni',d.id)));});
                await Promise.all(b);
              }
            }
          }catch(e){console.warn('resetAll Firebase:',e.message);}
          try{
            var fbAuth = window._fbAuth;
            if(fbAuth && fbAuth.currentUser){
              if(window._fbDeleteUser) await window._fbDeleteUser(fbAuth.currentUser);
            } else if(fbAuth && window._fbSignOut){
              await window._fbSignOut(fbAuth);
            }
          }catch(e){console.warn('resetAll deleteUser:',e.message);}
          _doReset();
        })();
      } else {
        _doReset();
      }
    }
  });
}


function _syncFerieFirebase(){
  var me=lsG("ct_me",null); if(!me) return;
  // Aggiorna licenzePool da ct_u SOLO se il pool è realmente valorizzato
  // (un array vuoto è "truthy" in JS: senza il check su .length azzererebbe il pool).
  var U=lsG("ct_u",[]); var u=U.find(function(x){return x.id===me.id||x.uid===me.uid;});
  if(u&&u.licenzePool&&u.licenzePool.length) me.licenzePool=u.licenzePool;
  // Rete di sicurezza: non salvare un pool vuoto se una copia locale lo ha ancora
  if((!me.licenzePool||!me.licenzePool.length) && typeof getFeriePool==='function'){
    var _pool=getFeriePool(me.id);
    if(_pool&&_pool.length) me.licenzePool=_pool;
  }
  me.recuperiExtra=(lsG("ct_recuperi",[])).filter(function(r){return !r.usato;}).length;
  me.ct_recuperi=lsG("ct_recuperi",[]);
  lsS("ct_me",me);
  if(window.FirebaseModule){
    var sess=lsG("ct_session",null);
    if(sess&&sess.userId){
      window.FirebaseModule.saveUserProfile(sess.userId,me,me.reparto).catch(function(){});
      window.FirebaseModule.savePersonale().catch(function(){});
    }
  }
}

function renderRecuperi(){
  var el=document.getElementById("rec-list");
  var nEl=document.getElementById("rec-extra-n");
  if(!el)return;
  var REC=lsG("ct_recuperi",[]);
  var nonUsati=REC.filter(function(r){return !r.usato;});
  if(nEl)nEl.textContent=nonUsati.length;
  if(!REC.length){
    el.innerHTML='<div style="font-size:12px;color:var(--txt2);padding:8px 0;text-align:center">'+
      'Nessun recupero maturato<br><span style="font-size:10px;opacity:.6">I recuperi si maturano lavorando nei giorni festivi (escluse le domeniche)</span></div>';
    return;
  }
  var tipoLbl={mattina:"Turno mattina",pomeriggio:"Turno pomeriggio",notte:"Turno notte"};
  el.innerHTML=REC.map(function(r,i){
    var lbl=r.label||("Recupero Riposo del "+(r.nomeFest||r.data));
    var sub=tipoLbl[r.tipo]||r.tipo;
    var colore=r.usato?"var(--txt3)":"var(--gold)";
    var badge=r.usato
      ? '<span style="font-size:9px;padding:2px 7px;border-radius:20px;background:rgba(255,255,255,.08);color:var(--txt3)">USUFRUITO</span>'
      : '<span style="font-size:9px;padding:2px 7px;border-radius:20px;background:rgba(212,175,55,.15);color:var(--gold)">DA USARE</span>';
    return '<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--bg2);border-radius:11px;margin-bottom:6px;border:1px solid '+(r.usato?"var(--border)":"rgba(212,175,55,.2)")+';transition:opacity .2s;'+(r.usato?"opacity:.5":"")+'">'+
      '<input type="checkbox" '+(r.usato?"checked":"")+' onchange="toggleRecupero('+i+',this)" style="width:17px;height:17px;cursor:pointer;flex-shrink:0;accent-color:var(--gold)">'+
      '<div style="flex:1;min-width:0">'+
        '<div style="font-size:13px;font-weight:700;color:'+colore+';margin-bottom:2px">🏅 '+lbl+'</div>'+
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'+
          '<span style="font-size:10px;color:var(--txt2)">'+sub+'</span>'+
          badge+
        '</div>'+
      '</div>'+
    '</div>';
  }).join("");
}
function toggleRecupero(idx,cb){
  var REC=lsG("ct_recuperi",[]);
  if(REC[idx]&&REC[idx].usatoDaTurnoId&&!cb.checked){cb.checked=true;toast('Questo recupero è collegato a un turno codice 2: elimina o modifica quel turno per restituirlo','warn');return;}
  if(REC[idx])REC[idx].usato=cb.checked;
  lsS("ct_recuperi",REC);
  renderRecuperi();
  _syncEntitlements();
  toast(cb.checked?"✓ Recupero marcato come usufruito":"Recupero riattivato","ok");
}
function delRecuperi(){
  var REC=lsG("ct_recuperi",[]);
  var da_cancellare=REC.filter(function(r){return r.usato&&!r.usatoDaTurnoId;}).length;
  if(!da_cancellare){toast("Nessun recupero smarcato da eliminare","err");return;}
  ctConfirm('Eliminare '+da_cancellare+' recupero/i smarcato/i?', {title:'Elimina Recuperi', ico:'🗑️', ok:'Elimina', danger:true}).then(function(ok){
    if(!ok) return;
    lsS("ct_recuperi",REC.filter(function(r){return !r.usato||r.usatoDaTurnoId;}));
    var me=lsG("ct_me",null);
    if(me){me.recuperiExtra=lsG("ct_recuperi",[]).length;lsS("ct_me",me);}
    renderRecuperi();
    _syncEntitlements();
    toast("🗑️ "+da_cancellare+" recupero/i eliminato/i","ok");
  });
}

function aggRecuperoManuale(){
  var oggi = new Date().toISOString().slice(0,10);
  var html =
    '<div id="m-rec-manuale" style="display:flex;position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:10000;align-items:flex-end;justify-content:center;backdrop-filter:blur(3px)">'
    +'<div style="background:var(--card);border-radius:24px 24px 0 0;width:100%;max-width:520px;padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -8px 32px rgba(0,0,0,.4)">'
    +'<div style="width:36px;height:4px;background:var(--border2);border-radius:2px;margin:0 auto 16px"></div>'
    +'<div style="font-size:16px;font-weight:800;margin-bottom:16px">🏅 Aggiungi recupero manuale</div>'
    +'<div class="fg"><label>Data del turno festivo</label>'
    +'<input type="date" id="rm-data" class="fc" value="'+oggi+'"></div>'
    +'<div class="fg"><label>Etichetta (opzionale)</label>'
    +'<input type="text" id="rm-label" class="fc" placeholder="es. Capodanno, Ferragosto\u2026" maxlength="40"></div>'
    +'<div style="display:flex;gap:10px;margin-top:4px">'
    +'<button class="btn btn-g" style="flex:1" onclick="document.getElementById(\'m-rec-manuale\').remove()">Annulla</button>'
    +'<button class="btn btn-p" style="flex:1" onclick="_salvaRecuperoManuale()">+ Aggiungi</button>'
    +'</div></div></div>';
  document.body.insertAdjacentHTML('beforeend', html);
}

function _salvaRecuperoManuale(){
  var data = (document.getElementById('rm-data')||{}).value;
  var label = ((document.getElementById('rm-label')||{}).value||'').trim();
  if(!data){toast("Inserisci una data","err");return;}
  var d = new Date(data+'T00:00:00');
  var mN=["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];
  var dataFmt = d.getDate()+" "+mN[d.getMonth()]+" "+d.getFullYear();
  var REC = lsG("ct_recuperi",[]);
  REC.push({id:Date.now(),data:data,tipo:"manuale",label:label||("Recupero festivo del "+dataFmt),nomeFest:label||dataFmt,usato:false,manuale:true});
  lsS("ct_recuperi", REC);
  var me = lsG("ct_me", null);
  if(me){ me.recuperiExtra = REC.filter(function(r){return !r.usato;}).length; lsS("ct_me",me); }
  renderRecuperi();
  _syncEntitlements();
  document.getElementById('m-rec-manuale').remove();
  toast("🏅 Recupero aggiunto","ok");
}

function aggAvaPreview(ava){
  var prev=document.getElementById("pf-ava-prev");
  if(!prev)return;
  if(ava){prev.style.backgroundImage="url("+ava+")";prev.style.backgroundSize="cover";prev.innerHTML="";}
  else{prev.style.backgroundImage="";prev.innerHTML="👤";}
}

// ── SISTEMA AVATAR PREIMPOSTATI ──────────────────────────────
// File PNG in /avatars/ — { id, label, file, genere, categoria }
var _AVATARS = [
  // ── TRUPPA UOMINI ──
  { id:'tu1', label:'Truppa U1', file:'avatars/truppa-uomini/tu1.png', genere:'m', categoria:'truppa' },
  { id:'tu2', label:'Truppa U2', file:'avatars/truppa-uomini/tu2.png', genere:'m', categoria:'truppa' },
  { id:'tu3', label:'Truppa U3', file:'avatars/truppa-uomini/tu3.png', genere:'m', categoria:'truppa' },
  { id:'tu4', label:'Truppa U4', file:'avatars/truppa-uomini/tu4.png', genere:'m', categoria:'truppa' },
  { id:'tu5', label:'Truppa U5', file:'avatars/truppa-uomini/tu5.png', genere:'m', categoria:'truppa' },

  // ── TRUPPA DONNE ──
  { id:'td1', label:'Truppa D1', file:'avatars/truppa-donne/td1.png', genere:'f', categoria:'truppa' },
  { id:'td2', label:'Truppa D2', file:'avatars/truppa-donne/td2.png', genere:'f', categoria:'truppa' },
  { id:'td3', label:'Truppa D3', file:'avatars/truppa-donne/td3.png', genere:'f', categoria:'truppa' },
  { id:'td4', label:'Truppa D4', file:'avatars/truppa-donne/td4.png', genere:'f', categoria:'truppa' },
  { id:'td5', label:'Truppa D5', file:'avatars/truppa-donne/td5.png', genere:'f', categoria:'truppa' },

  // ── UFFICIALI UOMINI ──
  { id:'uu1', label:'Ufficiale U1', file:'avatars/ufficiali-uomini/uu1.png', genere:'m', categoria:'ufficiali' },
  { id:'uu2', label:'Ufficiale U2', file:'avatars/ufficiali-uomini/uu2.png', genere:'m', categoria:'ufficiali' },
  { id:'uu3', label:'Ufficiale U3', file:'avatars/ufficiali-uomini/uu3.png', genere:'m', categoria:'ufficiali' },
  { id:'uu4', label:'Ufficiale U4', file:'avatars/ufficiali-uomini/uu4.png', genere:'m', categoria:'ufficiali' },
  { id:'uu5', label:'Ufficiale U5', file:'avatars/ufficiali-uomini/uu5.png', genere:'m', categoria:'ufficiali' },
  { id:'uu6', label:'Ufficiale U6', file:'avatars/ufficiali-uomini/uu6.png', genere:'m', categoria:'ufficiali' },

  // ── UFFICIALI DONNE ──
  { id:'ud1', label:'Ufficiale D1', file:'avatars/ufficiali-donne/ud1.png', genere:'f', categoria:'ufficiali' },
  { id:'ud2', label:'Ufficiale D2', file:'avatars/ufficiali-donne/ud2.png', genere:'f', categoria:'ufficiali' },
  { id:'ud3', label:'Ufficiale D3', file:'avatars/ufficiali-donne/ud3.png', genere:'f', categoria:'ufficiali' },
  { id:'ud4', label:'Ufficiale D4', file:'avatars/ufficiali-donne/ud4.png', genere:'f', categoria:'ufficiali' },

  // ── FORESTALI UOMINI ──
  { id:'for_m1', label:'Forestale U1', file:'avatars/forestali-uomini/f1.png', genere:'m', categoria:'forestali' },
  { id:'for_m2', label:'Forestale U2', file:'avatars/forestali-uomini/f2.png', genere:'m', categoria:'forestali' },
  { id:'for_m3', label:'Forestale U3', file:'avatars/forestali-uomini/f3.png', genere:'m', categoria:'forestali' },
  { id:'for_m4', label:'Forestale U4', file:'avatars/forestali-uomini/f4.png', genere:'m', categoria:'forestali' },
  { id:'for_m5', label:'Forestale U5', file:'avatars/forestali-uomini/f5.png', genere:'m', categoria:'forestali' },
  { id:'for_m6', label:'Forestale U6', file:'avatars/forestali-uomini/f6.png', genere:'m', categoria:'forestali' },
  { id:'for_m7', label:'Forestale U7', file:'avatars/forestali-uomini/f7.png', genere:'m', categoria:'forestali' },
  { id:'for_m8', label:'Forestale U8', file:'avatars/forestali-uomini/f8.png', genere:'m', categoria:'forestali' },
  { id:'for_m9', label:'Forestale U9', file:'avatars/forestali-uomini/f9.png', genere:'m', categoria:'forestali' },
  // ── FORESTALI DONNE ──
  { id:'for_f1', label:'Forestale D1', file:'avatars/forestali-donne/ff1.png', genere:'f', categoria:'forestali' },
  { id:'for_f2', label:'Forestale D2', file:'avatars/forestali-donne/ff2.png', genere:'f', categoria:'forestali' },
  { id:'for_f3', label:'Forestale D3', file:'avatars/forestali-donne/ff3.png', genere:'f', categoria:'forestali' },
  { id:'for_f4', label:'Forestale D4', file:'avatars/forestali-donne/ff4.png', genere:'f', categoria:'forestali' },
  { id:'for_f5', label:'Forestale D5', file:'avatars/forestali-donne/ff5.png', genere:'f', categoria:'forestali' },
  { id:'for_f6', label:'Forestale D6', file:'avatars/forestali-donne/ff6.png', genere:'f', categoria:'forestali' },
  { id:'for_f7', label:'Forestale D7', file:'avatars/forestali-donne/ff7.png', genere:'f', categoria:'forestali' },
  { id:'for_f8', label:'Forestale D8', file:'avatars/forestali-donne/ff8.png', genere:'f', categoria:'forestali' },
  { id:'for_f9', label:'Forestale D9', file:'avatars/forestali-donne/ff9.png', genere:'f', categoria:'forestali' },
];

// Restituisce il path del file PNG dell'avatar
function _getAvatarDataUrl(id) {
  var av = _AVATARS.find(function(a){ return a.id === id; });
  if (!av) return null;
  return av.file;
}

// ── GRADI COME IMMAGINI ──────────────────────────────────────
// File PNG in /grades/<chiave>.png  (es. grades/carsc.png)
var _GRADE_IMG_PATH = 'grades/';

// Mappa esplicita chiave grado → nome file PNG
var _GRADE_FILE_MAP = {
  'Car.':     'car',
  'Car.Sc.':  'carsc',
  'App.':     'app',
  'App.Sc.':  'appsc',
  'V.Brig.':  'vbrig',
  'Brig.':    'brig',
  'Brig.Ca.': 'brigca',
  'Mar.':     'mar',
  'Mar.Ord.': 'marord',
  'Mar.Magg.':'marmagg',
  'Mar.Cap.': 'marcap',
  'Lgt.':     'luog',
  'Ten.':     'ten',
  'Cap.':     'cap',
  'Magg.':    'magg',
  'Ten.Col.': 'tencol',
  'Col.':     'col',
  'Gen.':     'gen',
  'Sten.':    'sten'
};

function _getGradeImgSrc(gradoKey) {
  if (!gradoKey) return null;
  // Usa mappa esplicita se disponibile
  if (_GRADE_FILE_MAP[gradoKey]) return _GRADE_IMG_PATH + _GRADE_FILE_MAP[gradoKey] + '.png';
  // Fallback: normalizza rimuovendo punti e spazi
  var key = gradoKey.toLowerCase().replace(/\./g,'').replace(/\s+/g,'');
  return _GRADE_IMG_PATH + key + '.png';
}

// Aggiorna il badge grado nella home
/* §53 — Self-heal: utenti rimasti "pending" perché primi del loro reparto.
   Se il documento /reparti/{id} non esiste, l'utente fonda il comando e viene
   approvato subito; se invece il comando esiste ma manca il documento reparto
   (reparti storici), lo si crea (backfill) così i prossimi iscritti restano
   correttamente in attesa. */
var _nfPrimoComandoCheck = false;
async function _nfSelfHealPrimoComando(){
  if(_nfPrimoComandoCheck) return;
  _nfPrimoComandoCheck = true;
  try {
    var me = lsG('ct_me', null);
    if(!me || !me.uid || !me.reparto) return;
    var rep = String(me.reparto).toLowerCase().replace(/\s+/g, '_');
    if(rep.indexOf('privato_') === 0) return;          // nessun comando nei privati
    if(me.ruolo === 'superadmin') return;
    if(!window.FirebaseModule || typeof window.FirebaseModule.repartoExists !== 'function') return;

    var ex = await window.FirebaseModule.repartoExists(rep);
    if(ex === null) return;                            // offline: riprova al prossimo avvio

    if(ex === true){
      /* reparto esistente: backfill del documento solo se un ruolo di comando
         è approvato ma il documento manca (non dovrebbe accadere) */
      if(me.stato === 'approved' && (me.ruolo === 'comandante' || me.ruolo === 'vice')
         && typeof window.FirebaseModule.ensureRepartoDoc === 'function'){
        await window.FirebaseModule.ensureRepartoDoc(rep, me.uid, rep.replace(/_/g, ' '), me.tipo || '');
      }
      return;
    }

    /* ex === false → reparto senza documento: questo utente è il primo */
    if(typeof window.FirebaseModule.provisionFirstCommander !== 'function') return;
    var ok = await window.FirebaseModule.provisionFirstCommander(me.uid, me, rep);
    if(!ok) return;

    me.ruolo = 'comandante';
    me.stato = 'approved';
    me.reparto = rep;
    lsS('ct_me', me);
    var sess = lsG('ct_session', null);
    if(sess){ sess.ruolo = 'comandante'; sess.reparto = rep; lsS('ct_session', sess); }
    try { if(typeof aggUI === 'function') aggUI(); } catch(e){}
    try { if(typeof toast === 'function') toast('Sei il primo del reparto: comando attivato', 'ok'); } catch(e){}
    console.log('[§53] Self-heal: primo comandante ripristinato per', rep);
  } catch(e) {
    console.warn('[§53] self-heal:', e && e.message);
  }
}

function _syncGradoHome(gradoKey) {
  var badge = document.getElementById('hero-grade-badge');
  var img   = document.getElementById('hero-grade-img');
  if (!badge || !img) return;
  if (!gradoKey) { badge.style.display = 'none'; return; }
  img.src = _getGradeImgSrc(gradoKey);
  img.alt = gradoKey;
  img.onerror = function(){ this.style.display='none'; };
  img.onload  = function(){ this.style.display=''; };
  badge.style.display = 'flex';
}

// ── AVATAR PICKER M3 EXPRESSIVE ──────────────────────────────
var _AVA_CATS = [
  { id:'truppa',    label:'Truppa',    emoji:'🎖️' },
  { id:'ufficiali', label:'Ufficiali', emoji:'⭐' },
  { id:'forestali', label:'Forestali', emoji:'🌲' }
];

function renderAvatarPickerNew(prefix, prevId, hiddenId) {
  var me = lsG('ct_me', null);
  var currentAva = me && me.ava ? me.ava : '';

  // Trova il container del picker
  var wrap = document.getElementById('ava-picker-m3-' + prefix);
  if (!wrap) return;

  // Leggi prevId/hiddenId dai data-* se non passati
  prevId   = prevId   || wrap.dataset.prevId;
  hiddenId = hiddenId || wrap.dataset.hiddenId;
  // Aggiorna data-* per uso futuro (switchAvaTab)
  if (prevId)   wrap.dataset.prevId   = prevId;
  if (hiddenId) wrap.dataset.hiddenId = hiddenId;

  // Determina categoria attiva (default: prima con avatar)
  var activeCat = wrap.dataset.activeCat || 'truppa';

  // Chip bar
  var chipsHtml = '<div class="avm3-chips" id="avm3-chips-' + prefix + '">';
  _AVA_CATS.forEach(function(cat) {
    var count = _AVATARS.filter(function(a){ return a.categoria === cat.id; }).length;
    var active = cat.id === activeCat;
    chipsHtml += '<button class="avm3-chip' + (active ? ' active' : '') + '" '
      + 'onclick="switchAvaTab(\'' + prefix + '\',\'' + cat.id + '\')">'
      + cat.emoji + ' ' + cat.label
      + (count ? '<span class="avm3-chip-count">' + count + '</span>' : '')
      + '</button>';
  });
  chipsHtml += '</div>';

  // Grid per categoria attiva
  var gridHtml = _renderAvaCatGrid(prefix, prevId, hiddenId, activeCat, currentAva);

  wrap.innerHTML = chipsHtml + '<div class="avm3-grid-wrap" id="avm3-grid-' + prefix + '">' + gridHtml + '</div>';
}

function _renderAvaCatGrid(prefix, prevId, hiddenId, cat, currentAva) {
  var uomini = _AVATARS.filter(function(a){ return a.categoria===cat && a.genere==='m'; });
  var donne  = _AVATARS.filter(function(a){ return a.categoria===cat && a.genere==='f'; });

  if (!uomini.length && !donne.length) {
    return '<div class="avm3-empty">🚧 Avatar in arrivo</div>';
  }

  // Genere attivo: leggi dal dataset del wrapper, default 'm' se ci sono uomini, altrimenti 'f'
  var wrap = document.getElementById('ava-picker-m3-' + prefix);
  var activeGenere = (wrap && wrap.dataset['genere_' + cat]) || (uomini.length ? 'm' : 'f');

  // Sub-chip bar genere
  var html = '<div class="avm3-gender-chips" id="avm3-gender-' + prefix + '-' + cat + '">';
  if (uomini.length) {
    html += '<button class="avm3-gender-chip' + (activeGenere === 'm' ? ' active' : '') + '" '
      + 'onclick="switchAvaGenere(\'' + prefix + '\',\'' + cat + '\',\'m\')" type="button">'
      + '👨 Uomini <span class="avm3-gender-count">' + uomini.length + '</span></button>';
  }
  if (donne.length) {
    html += '<button class="avm3-gender-chip' + (activeGenere === 'f' ? ' active' : '') + '" '
      + 'onclick="switchAvaGenere(\'' + prefix + '\',\'' + cat + '\',\'f\')" type="button">'
      + '👩 Donne <span class="avm3-gender-count">' + donne.length + '</span></button>';
  }
  html += '</div>';

  // Grid solo per il genere attivo
  var list = activeGenere === 'm' ? uomini : donne;
  html += '<div class="avm3-grid" id="avm3-genere-grid-' + prefix + '-' + cat + '">';
  list.forEach(function(av) {
    var sel = currentAva && (currentAva === av.file || currentAva.indexOf(av.id) !== -1);
    html += '<button class="avm3-item' + (sel ? ' selected' : '') + '" '
      + 'onclick="selezionaAvatarNew(\'' + av.id + '\',\'' + prevId + '\',\'' + hiddenId + '\',\'' + prefix + '\')" '
      + 'title="' + av.label + '" type="button">'
      + '<div class="avm3-img-wrap">'
      + '<img src="' + av.file + '" alt="' + av.label + '" loading="lazy">'
      + (sel ? '<div class="avm3-check">✓</div>' : '')
      + '</div>'
      + '</button>';
  });
  html += '</div>';

  if (!list.length) {
    html += '<div class="avm3-empty">🚧 Avatar in arrivo</div>';
  }

  return html;
}

// Cambia genere visibile nel picker
function switchAvaGenere(prefix, cat, genere) {
  var wrap = document.getElementById('ava-picker-m3-' + prefix);
  if (!wrap) return;
  wrap.dataset['genere_' + cat] = genere;

  var prevId   = wrap.dataset.prevId;
  var hiddenId = wrap.dataset.hiddenId;
  var me = lsG('ct_me', null);
  var currentAva = me && me.ava ? me.ava : '';

  // Aggiorna chip genere
  var genderBar = document.getElementById('avm3-gender-' + prefix + '-' + cat);
  if (genderBar) {
    genderBar.querySelectorAll('.avm3-gender-chip').forEach(function(btn) {
      var isM = btn.textContent.indexOf('Uomini') !== -1;
      btn.classList.toggle('active', (genere === 'm' && isM) || (genere === 'f' && !isM));
    });
  }

  // Aggiorna grid con animazione
  var grid = document.getElementById('avm3-genere-grid-' + prefix + '-' + cat);
  if (grid) {
    grid.style.opacity = '0';
    grid.style.transform = 'translateY(4px)';
    setTimeout(function() {
      var list = _AVATARS.filter(function(a){ return a.categoria===cat && a.genere===genere; });
      var html = '';
      list.forEach(function(av) {
        var sel = currentAva && (currentAva === av.file || currentAva.indexOf(av.id) !== -1);
        html += '<button class="avm3-item' + (sel ? ' selected' : '') + '" '
          + 'onclick="selezionaAvatarNew(\'' + av.id + '\',\'' + prevId + '\',\'' + hiddenId + '\',\'' + prefix + '\')" '
          + 'title="' + av.label + '" type="button">'
          + '<div class="avm3-img-wrap">'
          + '<img src="' + av.file + '" alt="' + av.label + '" loading="lazy">'
          + (sel ? '<div class="avm3-check">✓</div>' : '')
          + '</div>'
          + '</button>';
      });
      if (!list.length) html = '<div class="avm3-empty">🚧 Avatar in arrivo</div>';
      grid.innerHTML = html;
      grid.style.transition = 'opacity .15s ease, transform .15s ease';
      grid.style.opacity = '1';
      grid.style.transform = 'translateY(0)';
    }, 100);
  }
  haptic('light');
}

// Compatibilità con vecchio renderAvatarPicker
function renderAvatarPicker(gridId, prevId, hiddenId) {
  var prefix = (gridId === 'avatar-picker-grid' || gridId === 'pf') ? 'pf' : 'mpf';
  // Aggiorna data-* sul container se passati
  var wrap = document.getElementById('ava-picker-m3-' + prefix);
  if (wrap) {
    if (prevId)   wrap.dataset.prevId   = prevId;
    if (hiddenId) wrap.dataset.hiddenId = hiddenId;
  }
  renderAvatarPickerNew(prefix, prevId, hiddenId);
}

// ── SWITCH TAB ───────────────────────────────────────────────
function switchAvaTab(prefix, cat) {
  var me = lsG('ct_me', null);
  var currentAva = me && me.ava ? me.ava : '';

  // Aggiorna chip attivo
  var chips = document.querySelectorAll('#avm3-chips-' + prefix + ' .avm3-chip');
  var cats = ['truppa','ufficiali','forestali'];
  chips.forEach(function(btn, i){ btn.classList.toggle('active', cats[i] === cat); });

  // Trova prevId e hiddenId dal wrapper
  var wrap = document.getElementById('ava-picker-m3-' + prefix);
  if (!wrap) return;
  wrap.dataset.activeCat = cat;
  // Reset genere alla categoria di default (uomini se disponibili)
  var uominiNuovaCat = _AVATARS.filter(function(a){ return a.categoria===cat && a.genere==='m'; });
  wrap.dataset['genere_' + cat] = wrap.dataset['genere_' + cat] || (uominiNuovaCat.length ? 'm' : 'f');
  var prevId   = wrap.dataset.prevId;
  var hiddenId = wrap.dataset.hiddenId;

  // Aggiorna grid con animazione
  var gridWrap = document.getElementById('avm3-grid-' + prefix);
  if (gridWrap) {
    gridWrap.style.opacity = '0';
    gridWrap.style.transform = 'translateY(6px)';
    setTimeout(function() {
      gridWrap.innerHTML = _renderAvaCatGrid(prefix, prevId, hiddenId, cat, currentAva);
      gridWrap.style.transition = 'opacity .18s ease, transform .18s ease';
      gridWrap.style.opacity = '1';
      gridWrap.style.transform = 'translateY(0)';
    }, 120);
  }
}

// ── SELEZIONE AVATAR ─────────────────────────────────────────
function selezionaAvatarNew(id, prevId, hiddenId, prefix) {
  var av = _AVATARS.find(function(a){ return a.id===id; });
  if (!av) return;
  var filePath = av.file;
  // Preview
  var prev = document.getElementById(prevId);
  if (prev) {
    prev.innerHTML = '<img src="'+filePath+'" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';
  }
  // Hidden input
  var hidden = document.getElementById(hiddenId);
  if (hidden) hidden.value = filePath;
  // Evidenzia selezione nel nuovo picker M3
  ['pf','mpf'].forEach(function(pfx) {
    var wrap = document.getElementById('ava-picker-m3-' + pfx);
    if (!wrap) return;
    wrap.querySelectorAll('.avm3-item').forEach(function(el) {
      var img = el.querySelector('img');
      var isSel = !!(img && img.getAttribute('src') === filePath);
      el.classList.toggle('selected', isSel);
      var checkEl = el.querySelector('.avm3-check');
      if (isSel && !checkEl) {
        var imgWrap = el.querySelector('.avm3-img-wrap');
        if (imgWrap) { var d = document.createElement('div'); d.className='avm3-check'; d.textContent='✓'; imgWrap.appendChild(d); }
      } else if (!isSel && checkEl) {
        checkEl.remove();
      }
    });
  });
  // Salva
  var me = lsG('ct_me', null);
  if (me) {
    me.ava = filePath;  // salva il path (es. "avatars/forestali-uomini/f1.png")
    lsS('ct_me', me);
    var sess = lsG('ct_session', null);
    if (sess) { sess.ava = filePath; lsS('ct_session', sess); }
    if (typeof _syncAvaAllSections === 'function') _syncAvaAllSections(filePath);
    if (window.FirebaseModule && sess && sess.userId) {
      window.FirebaseModule.saveUserProfile(sess.userId, me, me.reparto).catch(function(){});
    }
  }
  haptic('success');
  toast('Avatar aggiornato \u2713', 'ok');
}

// Compatibilità con vecchio selezionaAvatar
function selezionaAvatar(id, prevId, hiddenId) {
  var prefix = prevId === 'pf-ava-prev' ? 'pf' : 'mpf';
  selezionaAvatarNew(id, prevId, hiddenId, prefix);
}

function prevGrado(val){
  if(!val){
    document.getElementById("pf-gr-txt").textContent="(invariato)";
    var ps=document.getElementById("pf-gr-prev");
    if(ps){ ps.src=''; ps.style.display="none"; }
    return;
  }
  var g = GR[val] || { nome: val };
  document.getElementById("pf-gr-txt").textContent = g.nome + " (" + val + ")";
  var ps = document.getElementById("pf-gr-prev");
  if(ps){
    var src = _getGradeImgSrc(val);
    ps.src = src || '';
    ps.style.display = src ? '' : 'none';
  }
}

// Preview grado nel modal profilo (select onchange)
function prevGradoMpf(val) {
  var img = document.getElementById('mpf-gr-prev');
  var txt = document.getElementById('mpf-gr-txt');
  if (!val) {
    if(img) img.style.display = 'none';
    if(txt) txt.textContent = '';
    return;
  }
  var g = GR[val] || { nome: val };
  if(txt) txt.textContent = g.nome;
  if(img) {
    var src = _getGradeImgSrc(val);
    img.src = src || '';
    img.style.display = src ? '' : 'none';
  }
}

// ---- ORARI PRESET ----
var _ORARI_DEFAULT = {
  mattina:    {in:"06:00", out:"14:00"},
  pomeriggio: {in:"14:00", out:"22:00"},
  notte:      {in:"22:00", out:"06:00"},
  sera:       {in:"20:00", out:"02:00"},
  ml:         {in:"06:00", out:"16:00"},
  pl:         {in:"12:00", out:"22:00"},
  obbm:       {in:"07:00", out:"13:00"},
  obbp:       {in:"13:00", out:"19:00"}
};
var _ORARI_LABELS = {
  mattina:"🌅 Mattina (M)", pomeriggio:"☀️ Pomeriggio (P)",
  notte:"🌙 Notte (N)", sera:"🌆 Sera (S)",
  ml:"🌅 Mattina Lunga (ML)", pl:"☀️ Pomeriggio Lungo (PL)",
  obbm:"🔶 Obbligatorio Mattina (OBBM)", obbp:"🔷 Obbligatorio Pomeriggio (OBBP)"
};
function getOrariPreset(){
  return lsG("ct_orari", _ORARI_DEFAULT);
}

// --- TURNI PERSONALIZZATI ---
var _TC_COLORI = {
  mattina:   'linear-gradient(135deg,#e65100,#bf360c)',
  pomeriggio:'linear-gradient(135deg,#f57f17,#e65100)',
  notte:     'linear-gradient(135deg,#1a237e,#0d1642)',
  verde:     'linear-gradient(135deg,#1b5e20,#2e7d32)',
  teal:      'linear-gradient(135deg,#006064,#00838f)',
  viola:     'linear-gradient(135deg,#4a148c,#7b1fa2)',
  rosa:      'linear-gradient(135deg,#880e4f,#c2185b)',
  grigio:    'linear-gradient(135deg,#37474f,#546e7a)'
};

function selTcCol(btn) {
  document.querySelectorAll('.tc-col-btn').forEach(function(b){
    b.style.border = '3px solid transparent';
    b.style.transform = 'scale(1)';
  });
  btn.style.border = '3px solid var(--txt)';
  btn.style.transform = 'scale(1.2)';
  var col = btn.getAttribute('data-col');
  var inp = document.getElementById('tc-col-sel');
  if(inp) inp.value = col;
}

function renderTurniCustom() {
  var el = document.getElementById('tc-list');
  if(!el) return;
  var TC = lsG('ct_turni_custom', []);
  if(!TC.length) {
    el.innerHTML = '<div style="text-align:center;color:var(--txt2);padding:16px;font-size:13px">Nessun turno personalizzato. Creane uno qui sotto.</div>';
    return;
  }
  el.innerHTML = TC.map(function(tc) {
    var bg = _TC_COLORI[tc.col] || _TC_COLORI.mattina;
    return '<div style="display:flex;align-items:center;gap:12px;padding:10px 12px;background:var(--card);border:1px solid var(--border);border-radius:14px;margin-bottom:8px">' +
      '<div style="width:44px;height:44px;border-radius:12px;background:'+bg+';display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0">'+(tc.emoji||'\uD83D\uDCCC')+'</div>' +
      '<div style="flex:1;min-width:0">' +
        '<div style="font-size:13px;font-weight:700;color:var(--txt)">'+tc.nome+' <span style="font-size:10px;font-weight:800;background:var(--bg2);padding:2px 6px;border-radius:6px;color:var(--txt2)">'+tc.codice+'</span></div>' +
        '<div style="font-size:11px;color:var(--txt2);margin-top:2px">'+tc.oraIn+' – '+tc.oraFi+'</div>' +
      '</div>' +
      '<button onclick="editTurnoCustom('+tc.id+')" style="background:none;border:none;color:var(--blue);cursor:pointer;font-size:16px;padding:6px;appearance:none;-webkit-appearance:none">✎</button>' +
      '<button onclick="delTurnoCustom('+tc.id+')" style="background:none;border:none;color:var(--txt3);cursor:pointer;font-size:16px;padding:6px;appearance:none;-webkit-appearance:none">🗑</button>' +
    '</div>';
  }).join('');
}

function salvaTurnoCustom() {
  var nome   = (document.getElementById('tc-nome')||{}).value.trim();
  var codice = ((document.getElementById('tc-codice')||{}).value||'').trim().toUpperCase();
  var oraIn  = (document.getElementById('tc-ora-in')||{}).value || '08:00';
  var oraFi  = (document.getElementById('tc-ora-fi')||{}).value || '16:00';
  var emoji  = (document.getElementById('tc-emoji')||{}).value.trim() || '\uD83D\uDCCC';
  var col    = (document.getElementById('tc-col-sel')||{}).value || 'mattina';
  var editId = parseInt((document.getElementById('tc-edit-id')||{}).value||'0')||0;

  if(!nome) { toast('Inserisci un nome per il turno','err'); return; }
  if(!codice || codice.length < 2) { toast('Inserisci un codice (min 2 caratteri)','err'); return; }

  var TC = lsG('ct_turni_custom', []);

  // Controlla duplicati codice (escludi se in edit)
  var dup = TC.find(function(x){ return x.codice === codice && x.id !== editId; });
  if(dup) { toast('Codice "'+codice+'" già usato','err'); return; }

  if(editId) {
    TC = TC.map(function(x){ return x.id === editId ? {id:editId,nome:nome,codice:codice,oraIn:oraIn,oraFi:oraFi,emoji:emoji,col:col} : x; });
    toast('✅ Turno aggiornato','ok');
  } else {
    TC.push({id:Date.now(),nome:nome,codice:codice,oraIn:oraIn,oraFi:oraFi,emoji:emoji,col:col});
    toast('✅ Turno personalizzato aggiunto','ok');
  }
  lsS('ct_turni_custom', TC);

  // Reset form
  ['tc-nome','tc-codice','tc-emoji'].forEach(function(id){ var el=document.getElementById(id); if(el) el.value=''; });
  var ei = document.getElementById('tc-edit-id'); if(ei) ei.value='';
  var oi = document.getElementById('tc-ora-in'); if(oi) oi.value='08:00';
  var of = document.getElementById('tc-ora-fi'); if(of) of.value='16:00';
  var cs = document.getElementById('tc-col-sel'); if(cs) cs.value='mattina';
  document.querySelectorAll('.tc-col-btn').forEach(function(b){ b.style.border='3px solid transparent'; b.style.transform='scale(1)'; });

  renderTurniCustom();
  _aggiungiOpzioniCustomAlSelect();
}

function editTurnoCustom(id) {
  var TC = lsG('ct_turni_custom', []);
  var tc = TC.find(function(x){ return x.id === id; });
  if(!tc) return;
  var set = function(elId, val){ var el=document.getElementById(elId); if(el) el.value=val; };
  set('tc-edit-id', tc.id);
  set('tc-nome', tc.nome);
  set('tc-codice', tc.codice);
  set('tc-ora-in', tc.oraIn);
  set('tc-ora-fi', tc.oraFi);
  set('tc-emoji', tc.emoji||'');
  set('tc-col-sel', tc.col||'mattina');
  // Evidenzia colore selezionato
  document.querySelectorAll('.tc-col-btn').forEach(function(b){
    var sel = b.getAttribute('data-col') === (tc.col||'mattina');
    b.style.border = sel ? '3px solid var(--txt)' : '3px solid transparent';
    b.style.transform = sel ? 'scale(1.2)' : 'scale(1)';
  });
}

function delTurnoCustom(id) {
  ctConfirm('Eliminare questo tipo di turno personalizzato?', {title:'Elimina Turno Custom', ico:'🗑️', ok:'Elimina', danger:true}).then(function(ok){
    if(!ok) return;
    var TC = lsG('ct_turni_custom', []).filter(function(x){ return x.id !== id; });
    lsS('ct_turni_custom', TC);
    renderTurniCustom();
    _aggiungiOpzioniCustomAlSelect();
    toast('Eliminato','ok');
  });
  /* Â§37 â€” ore permessi studio sempre allineate dopo il salvataggio */
  try { if(typeof renderPermessiStudio==="function") renderPermessiStudio(); } catch(e){}
}

// ══ §42/§43 — GRIGLIA TIPI TURNO CONDIVISA (#m-turno e #m-mod-turno) ══════
// Un'unica definizione: i due modali restano allineati al 100%.
var _GRIGLIA_TIPI = [
  { tit:'Turni di Servizio', items:[
    ['mattina','M'],['ml','ML'],['pomeriggio','P'],['pl','PL'],['notte','N'],['sera','S'],
    ['obbm','OBBM'],['obbp','OBBP'] ] },
  { tit:'Turni Consorziati', cls:'mt-cons', items:[
    ['cm','CM'],['cml','CML'],['cp','CP'],['cpl','CPL'] ] },
  { tit:'Riposi, Licenze & Permessi', items:[
    ['riposo','R','btn-turno-r-red'],['recupero','RR'],['ferie','L'],['licenza','LICSTU'],
    ['studio','PSTUDIO'],['937','937'],['104','104'],['ls','LS'],['fest','FEST'],
    ['corso','CORSO'],['esame','ESAME'],['recuperoOre','RECUPERO ORE','','RECUP.ORE'] ] },
  { tit:'I Miei Turni Personalizzati', custom:true }
];
function _grigliaTipiHTML(mode){
  var mod = (mode === 'mod');
  return _GRIGLIA_TIPI.map(function(cat){
    var inner;
    if(cat.custom){
      inner = '<div class="mt-grid" id="' + (mod ? 'mmt' : 'mt') + '-custom-grid"></div>';
    } else {
      inner = '<div class="mt-grid">' + cat.items.map(function(it){
        var tipo = it[0], cod = it[1], extra = it[2] || '', lbl = it[3] || cod;
        var call = mod
          ? "setModTurnoTipo('" + tipo + "','" + cod + "',this)"
          : "setTurnoRapido('" + tipo + "','" + cod + "',this)";
        var pre = _PRESET_ORA[cod];
        var ttl = pre ? (' title="' + cod + ' ' + pre[0] + '\u2013' + pre[1] + '"') : '';
        return '<button type="button" data-cod="' + cod + '" class="btn-turno-r '
          + (cat.cls || '') + ' ' + extra + '" onclick="' + call + '"' + ttl + '>' + lbl + '</button>';
      }).join('') + '</div>';
    }
    return '<div class="mt-cat"><div class="mt-cat-title">' + cat.tit + '</div>' + inner + '</div>';
  }).join('');
}

/* §43 — scrive l'HTML solo se diverso: zero flash vuoto tra due render identici. */
function _nfSetHTML(el, html){
  if(!el) return false;
  try {
    if(el.getAttribute('data-nfh') === html) return false;
    el.innerHTML = html;
    el.setAttribute('data-nfh', html);
    return true;
  } catch(e){ return false; }
}

function lsgTurniCustomSafe(){
  try { return lsG('ct_turni_custom', []) || []; } catch(e){ return []; }
}

/* Sezione "I Miei Turni Personalizzati" per entrambi i modali. */
function _renderTurniCustomGridFor(mode){
  var id = (mode === 'mod') ? 'mmt-custom-grid' : 'mt-custom-grid';
  var grid = document.getElementById(id);
  if(!grid) return;
  var TC = lsgTurniCustomSafe();
  grid.innerHTML = '';
  if(!TC.length){
    grid.innerHTML = '<div class="mt-custom-empty">Nessun turno personale: '
      + '<button type="button" class="mt-custom-new" onclick="apriTurniCustom()">+ Crea</button></div>';
    return;
  }
  TC.forEach(function(tc){
    var cod = _nfCodPulito(tc.codice);
    if(!cod) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn-turno-r mt-custom-btn';
    b.setAttribute('data-custom','1');
    b.setAttribute('data-cod', cod);
    var _bg = (typeof _TC_COLORI !== 'undefined' && _TC_COLORI[tc.col]) ? _TC_COLORI[tc.col] : null;
    if(_bg){ b.style.background = _bg; b.style.backgroundSize = 'cover'; }
    b.innerHTML = '<span class="mt-custom-emoji">' + (tc.emoji || '📋') + '</span><span>' + ctEsc(cod) + '</span>';
    b.title = (tc.nome || cod) + (tc.oraIn ? ' \u00b7 ' + tc.oraIn + '\u2013' + tc.oraFi : '');
    b.onclick = function(){
      if(mode === 'mod') setModTurnoTipo('custom', cod, b);
      else setTurnoRapido('custom', cod, b);
    };
    grid.appendChild(b);
  });
  var add = document.createElement('button');
  add.type = 'button';
  add.className = 'btn-turno-r mt-custom-add';
  add.innerHTML = '<span>+</span>';
  add.title = 'Crea un nuovo turno personale';
  add.onclick = function(){ apriTurniCustom(); };
  grid.appendChild(add);
}
function _renderTurniCustomGrid(){ _renderTurniCustomGridFor('nuovo'); }

/* Renderizza l'intera griglia (4 categorie + personalizzati) nel box indicato. */
function _renderGrigliaTipi(boxId, mode){
  var box = document.getElementById(boxId);
  if(!box) return;
  _nfSetHTML(box, _grigliaTipiHTML(mode));
  _renderTurniCustomGridFor(mode);
}

/* Preseleziona il bottone del turno corrente (custom/consorziato inclusi). */
function _nfSelTipoBottone(scopeId, codice, tipo){
  var scope = document.getElementById(scopeId);
  if(!scope) return;
  var cod = _nfCodPulito(codice).toUpperCase();
  scope.querySelectorAll('.btn-turno-r').forEach(function(b){ b.classList.remove('sel'); });
  var hit = null;
  if(cod){
    scope.querySelectorAll('.btn-turno-r[data-cod]').forEach(function(b){
      if(!hit && String(b.getAttribute('data-cod')).toUpperCase() === cod) hit = b;
    });
  }
  if(!hit && tipo){
    var map = {mattina:'M',ml:'ML',pomeriggio:'P',pl:'PL',notte:'N',sera:'S',riposo:'R',
      recupero:'RR',ferie:'L','104':'104','937':'937',licenza:'LICSTU',studio:'PSTUDIO',
      esame:'ESAME',ls:'LS',fest:'FEST',corso:'CORSO',permesso:'PERM',
      cm:'CM',cml:'CML',cp:'CP',cpl:'CPL',obbm:'OBBM',obbp:'OBBP'};
    var c2 = map[tipo];
    if(c2){
      scope.querySelectorAll('.btn-turno-r[data-cod]').forEach(function(b){
        if(!hit && b.getAttribute('data-cod') === c2) hit = b;
      });
    }
  }
  if(hit) hit.classList.add('sel');
}

// Alias storico: tutti i punti che lo chiamavano restano validi e aggiornano le griglie.
function _aggiungiOpzioniCustomAlSelect(){
  try { _renderGrigliaTipi('mt-griglia-tipi','nuovo'); } catch(e){}
  try { _renderGrigliaTipi('mmt-griglia-tipi','mod'); } catch(e){}
}

// Apre il modal turni custom e carica la lista
function apriTurniCustom() {
  renderTurniCustom();
  openM('m-turni-custom');
}

function renderOrariPreset(){
  var o = getOrariPreset();
  var el = document.getElementById("orari-preset-list");
  if(!el) return;
  var keys = Object.keys(_ORARI_DEFAULT);
  var colori = {
    mattina:   {bg:"rgba(255,159,67,.18)",  border:"rgba(255,159,67,.5)",  ico:"rgba(255,159,67,.25)"},
    pomeriggio:{bg:"rgba(79,158,255,.18)",  border:"rgba(79,158,255,.5)",  ico:"rgba(79,158,255,.25)"},
    notte:     {bg:"rgba(167,139,250,.18)", border:"rgba(167,139,250,.5)", ico:"rgba(167,139,250,.25)"},
    sera:      {bg:"rgba(0,188,212,.18)",   border:"rgba(0,188,212,.5)",   ico:"rgba(0,188,212,.25)"},
    ml:        {bg:"rgba(255,159,67,.12)",  border:"rgba(255,159,67,.4)",  ico:"rgba(255,159,67,.18)"},
    pl:        {bg:"rgba(79,158,255,.12)",  border:"rgba(79,158,255,.4)",  ico:"rgba(79,158,255,.18)"}
  };
  var note = {
    notte: 'Nota: il turno notte attraversa la mezzanotte',
    sera:  'Nota: turno serale prolungato'
  };
  el.innerHTML = keys.map(function(k){
    var v = o[k] || _ORARI_DEFAULT[k];
    var c = colori[k] || {bg:"rgba(128,128,128,.15)",border:"rgba(128,128,128,.4)",ico:"rgba(128,128,128,.2)"};
    var nota = note[k] ? '<div style="margin-top:10px;padding:8px 10px;background:rgba(255,255,255,.05);border-radius:8px;font-size:11px;color:var(--txt3);display:flex;align-items:center;gap:6px"><span>ⓘ</span>'+note[k]+'</div>' : '';
    return '<div style="background:'+c.bg+';border:1.5px solid '+c.border+';border-radius:14px;padding:16px;margin-bottom:10px">'
      +'<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px">'
        +'<div style="width:40px;height:40px;border-radius:10px;background:'+c.ico+';display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0">'+_ORARI_LABELS[k].split(' ')[0]+'</div>'
        +'<div style="font-size:15px;font-weight:700;color:var(--txt)">'+_ORARI_LABELS[k].replace(/^[^\s]+\s/,'')+'</div>'
      +'</div>'
      +'<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">'
        +'<div style="flex:1;min-width:130px">'
          +'<div style="font-size:10px;font-weight:800;color:var(--txt2);text-transform:uppercase;letter-spacing:.8px;margin-bottom:6px">Inizio</div>'
          +'<input type="time" class="fc" id="or-in-'+k+'" value="'+v.in+'" style="padding:10px 12px;font-size:15px;font-weight:700">'
        +'</div>'
        +'<div style="color:var(--txt3);font-size:18px;padding-top:18px">→</div>'
        +'<div style="flex:1;min-width:130px">'
          +'<div style="font-size:10px;font-weight:800;color:var(--txt2);text-transform:uppercase;letter-spacing:.8px;margin-bottom:6px">Fine</div>'
          +'<input type="time" class="fc" id="or-out-'+k+'" value="'+v.out+'" style="padding:10px 12px;font-size:15px;font-weight:700">'
        +'</div>'
        +'<button class="btn btn-p btn-sm" style="width:auto;flex-shrink:0;margin-top:18px" onclick="salvaOrarioSingolo(\''+k+'\')">💾 Salva</button>'
      +'</div>'
      +nota
    +'</div>';
  }).join('');
}

function togOrarioRow(id){
  var body = document.getElementById(id);
  if(!body) return;
  var k = id.replace('or-body-','');
  var arr = document.getElementById('or-arr-'+k);
  var isOpen = body.style.maxHeight && body.style.maxHeight !== '0px';
  // chiudi tutti
  Object.keys(_ORARI_DEFAULT).forEach(function(kk){
    var b = document.getElementById('or-body-'+kk);
    var a = document.getElementById('or-arr-'+kk);
    if(b){ b.style.maxHeight = '0px'; }
    if(a){ a.style.transform = ''; }
  });
  if(!isOpen){
    body.style.maxHeight = '200px';
    if(arr) arr.style.transform = 'rotate(90deg)';
  }
}
function aggOrarioSub(k){
  var i = document.getElementById('or-in-'+k);
  var u = document.getElementById('or-out-'+k);
  var sub = document.getElementById('or-sub-'+k);
  if(i && u && sub) sub.textContent = i.value + ' \u2013 ' + u.value;
}
function salvaOrarioSingolo(k){
  var i = document.getElementById('or-in-'+k);
  var u = document.getElementById('or-out-'+k);
  if(!i || !u) return;
  var o = getOrariPreset();
  o[k] = {in: i.value, out: u.value};
  lsS('ct_orari', o);
  aggOrarioSub(k);
  // Sincronizza su Firebase per tutto il reparto (solo comandante/vice)
  var me = lsG('ct_me', null);
  if(me && (me.ruolo === 'comandante' || me.ruolo === 'vice') && window.FirebaseModule) {
    window.FirebaseModule.saveOrariPreset(o).catch(function(){});
  }
  // chiudi riga
  var body = document.getElementById('or-body-'+k);
  var arr = document.getElementById('or-arr-'+k);
  if(body) body.style.maxHeight = '0px';
  if(arr) arr.style.transform = '';
  var ok = document.getElementById('orari-ok');
  if(ok){ ok.classList.add('on'); setTimeout(function(){ ok.classList.remove('on'); }, 2500); }
  toast('✅ Orario '+_ORARI_LABELS[k].replace(/^[^\s]+\s/,'')+' salvato','ok');
}
function resetOrariPreset(){
  ctConfirm('Ripristinare gli orari di default?', {title:'Reset Orari', ico:'?', ok:'Ripristina'}).then(function(ok){
    if(!ok) return;
    lsS("ct_orari", _ORARI_DEFAULT);
    renderOrariPreset();
    toast('Orari ripristinati','ok');
  });
}
function orarioFromPreset(tipo){
  var o = getOrariPreset();
  var k = tipo === "ml" ? "ml" : tipo === "pl" ? "pl" : tipo;
  var v = o[k];
  if(!v) return tipo.charAt(0).toUpperCase()+tipo.slice(1);
  return v.in+"-"+v.out;
}

function salvaImp(){
  var u=lsG("ct_me",null);if(!u)return;
  var nRep  =document.getElementById("pf-rep");
  var nTipo =document.getElementById("pf-tipo");
  var nNuc  =document.getElementById("pf-nuc");
  var nGrado=document.getElementById("pf-grado");
  var nAva  =document.getElementById("pf-ava");
  // ── Anagrafica (Nome / Cognome) — separata dal nickname ────────
  var nNome =document.getElementById("pf-nome");
  var nCogn =document.getElementById("pf-cognome");
  var pfErr =document.getElementById("pf-err");
  if(pfErr) pfErr.classList.remove("on");
  var esitoAnag={ ok:true, cambiato:false, me:u };   // nessuna modifica se i campi non ci sono
  if(nNome && nCogn){
    esitoAnag=_applicaAnagrafica(nNome.value, nCogn.value);
    if(!esitoAnag.ok){
      if(pfErr){ pfErr.textContent=esitoAnag.err; pfErr.classList.add("on"); }
      toast(esitoAnag.err,"err");
      return;
    }
    u=esitoAnag.me;
  }
  // Salva sempre reparto e nucleo (anche se vuoti  non obbligatori)
  if(nRep)  u.reparto = nRep.value.trim();
  if(nNuc)  u.nucleo  = nNuc.value.trim();
  // Tipo reparto
  if(nTipo && nTipo.value){
    var newTipo = nTipo.value;
    if(newTipo !== u.tipo){
      var tipoLabel = {ter:"Territoriale", for:"Forestale", spe:"Speciale"};
      var oldLabel = tipoLabel[u.tipo] || u.tipo;
      var newLabel = tipoLabel[newTipo] || newTipo;
      if(oldLabel !== newLabel){
        u.tipo = newTipo;
      }
    }
  }
  if(window._tempAva){ u.ava=window._tempAva; window._tempAva=null; }
  else if(nAva && nAva.value.trim()) u.ava = nAva.value.trim();
  // Grado
  if(nGrado && nGrado.value && nGrado.value !== u.grado){
    var gOld=GR[u.grado]?GR[u.grado].nome:u.grado;
    var gNew=GR[nGrado.value]?GR[nGrado.value].nome:nGrado.value;
    u.grado=nGrado.value;
    toast("Promozione: "+gOld+" → "+gNew,"ok");
  }
  var ok1=lsS("ct_me",u);
  if(window.FirebaseModule)window.FirebaseModule.savePersonale();
  var U=lsG("ct_u",[]);
  for(var i=0;i<U.length;i++){if(U[i].id===u.id){U[i]=u;break;}}
  var ok2=lsS("ct_u",U);
  aggUI();
  if(ok1&&ok2){
    // aggUI() gia chiamata sopra
    var _u2=lsG("ct_me",null);
    if(_u2&&_u2.ava){
      var _hAva=document.getElementById("h-ava");
      if(_hAva){_hAva.style.backgroundImage="url("+_u2.ava+")";_hAva.style.backgroundSize="cover";_hAva.style.backgroundPosition="center";_hAva.innerHTML="";}
      var _tAva=document.getElementById("tess-ava");var _tInit=document.getElementById("tess-ava-init");
      if(_tAva){_tAva.src=_u2.ava;_tAva.style.display="block";}
      if(_tInit){_tInit.style.display="none";}
      var _iAva=document.getElementById("imp-ava");
      if(_iAva){_iAva.style.backgroundImage="url("+_u2.ava+")";_iAva.style.backgroundSize="cover";_iAva.style.backgroundPosition="center";_iAva.textContent="";}
    }
    var okEl=document.getElementById("pf-ok");
    if(okEl){okEl.classList.add("on");setTimeout(function(){okEl.classList.remove("on");},3000);}
    toast("Profilo aggiornato \u2713","ok");
    // Anagrafica modificata: scrive su /utenti/{uid} + reparti/{rep}/utenti/{uid}
    if(esitoAnag.cambiato){
      if(typeof aggiornaHeroCard === 'function') aggiornaHeroCard();
      if(typeof aggiornaWidget === 'function') aggiornaWidget();
      _salvaAnagraficaCloud(u)
        .then(function(){ return (window.FirebaseModule && window.FirebaseModule.savePersonale) ? window.FirebaseModule.savePersonale() : null; })
        .then(function(){ return (window.FirebaseModule && window.FirebaseModule.savePersona) ? window.FirebaseModule.savePersona() : null; })
        .catch(function(e){ console.warn("salvaImp anagrafica:", e && e.message); });
    }
  }
  else{toast("Errore salvataggio","err");}
}

// ---- FORCE PRIVACY MODAL ----

// Aggiorna stato bottone "Accetta e Continua" in base al checkbox TOS
function aggiornaFpBtn() {
  var tos = document.getElementById('fp-tos');
  var btn = document.getElementById('fp-btn-accetta');
  if (!btn) return;
  var ok = tos && tos.checked;
  btn.disabled = !ok;
  btn.style.cursor = ok ? 'pointer' : 'not-allowed';
  btn.style.background = ok ? 'var(--blue)' : 'rgba(91,159,255,.25)';
  btn.style.color = ok ? '#fff' : 'rgba(255,255,255,.4)';
  btn.style.boxShadow = ok ? '0 4px 16px rgba(91,159,255,.35)' : 'none';
}

// Chiamata al click su "Accetta e Continua"
function accettaForzaPrivacy() {
  var tos = document.getElementById('fp-tos');
  if (!tos || !tos.checked) return;
  var condividi = document.getElementById('fp-condividi');
  var condividiVal = condividi ? condividi.checked : true;
  // Risolve la Promise in attesa in firebase-manager.js
  if (typeof window._fpResolve === 'function') {
    window._fpResolve(condividiVal);
    window._fpResolve = null;
  }
}

// ---- PRIVACY & TERMINI ----

function apriModalePrivacy() {
  openM('m-privacy');
}
function apriModaleTermini() {
  openM('m-termini');
}

// Mostra le checkbox legali quando si arriva allo step 2
function _mostraCheckboxLegali() {
  var wrap = document.getElementById('reg-legal-wrap');
  if (wrap) wrap.style.display = 'block';
}

var _backupDaConfermare = null;

function esportaBackup(){
  var me = lsG("ct_me", null);
  var dati = {
    versione: "2.4.8",
    data: new Date().toISOString(),
    utente: me ? me.nome : "sconosciuto",
    ct_me:       lsG("ct_me",     null),
    ct_u:        lsG("ct_u",      []),
    ct_t:        lsG("ct_t",      []),
    ct_p:        lsG("ct_p",      []),
    ct_td:       lsG("ct_td",     []),
    ct_ag:       lsG("ct_ag",     []),
    ct_recuperi: lsG("ct_recuperi",[]),
    ct_fest_sopp: lsG("ct_fest_sopp",[]),
    ct_tema:     lsG("ct_tema",   ""),
    ct_notif_prefs: lsG("ct_notif_prefs", {}),
    ct_notif_pre:   lsG("ct_notif_pre",  60),
  };
  var json = JSON.stringify(dati, null, 2);
  var blob = new Blob([json], {type:"application/json"});
  var url  = URL.createObjectURL(blob);
  var a    = document.createElement("a");
  var oggi = new Date();
  var nome = "cturni_backup_"
    + oggi.getFullYear()
    + ("0"+(oggi.getMonth()+1)).slice(-2)
    + ("0"+oggi.getDate()).slice(-2)
    + "_"
    + ("0"+oggi.getHours()).slice(-2)
    + ("0"+oggi.getMinutes()).slice(-2)
    + ".json";
  a.href = url; a.download = nome; a.click();
  URL.revokeObjectURL(url);
  // Salva data ultimo backup
  var lbl = oggi.getDate()+"/"+(oggi.getMonth()+1)+"/"+oggi.getFullYear()
    +" ore "+("0"+oggi.getHours()).slice(-2)+":"+("0"+oggi.getMinutes()).slice(-2);
  lsS("ct_last_backup", lbl);
  var el = document.getElementById("last-backup-date");
  if(el) el.textContent = lbl;
  toast("💾 Backup salvato: "+nome, "ok");
}

function importaBackup(input){
  if(!input.files||!input.files[0])return;
  var reader = new FileReader();
  reader.onload = function(e){
    try{
      var dati = JSON.parse(e.target.result);
      // Validazione base
      if(!dati.versione||!dati.data){
        toast("❌ File non valido  non  un backup C-Turni","err"); return;
      }
      _backupDaConfermare = dati;
      // Mostra anteprima
      var nTurni   = (dati.ct_t||[]).length;
      var nPersone = (dati.ct_p||[]).length;
      var nTodo    = (dati.ct_td||[]).length;
      var nAg      = (dati.ct_ag||[]).length;
      var nRec     = (dati.ct_recuperi||[]).length;
      var dataB    = dati.data ? new Date(dati.data).toLocaleString("it-IT") : "?";
      var body = document.getElementById("backup-preview-body");
      if(body) body.innerHTML =
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'+
      +'<div style="background:var(--bg);border-radius:9px;padding:10px;text-align:center">'
      +'<div style="font-size:20px;font-weight:900;color:var(--blue)">'+nTurni+'</div>'
      +'<div style="font-size:10px;color:var(--txt2)">Turni</div></div>'
      +'<div style="background:var(--bg);border-radius:9px;padding:10px;text-align:center">'
      +'<div style="font-size:20px;font-weight:900;color:var(--green)">'+nPersone+'</div>'
      +'<div style="font-size:10px;color:var(--txt2)">Personale</div></div>'
      +'<div style="background:var(--bg);border-radius:9px;padding:10px;text-align:center">'
      +'<div style="font-size:20px;font-weight:900;color:var(--gold)">'+nTodo+'</div>'
      +'<div style="font-size:10px;color:var(--txt2)">To-Do</div></div>'
      +'<div style="background:var(--bg);border-radius:9px;padding:10px;text-align:center">'
      +'<div style="font-size:20px;font-weight:900;color:var(--teal)">'+nRec+'</div>'
      +'<div style="font-size:10px;color:var(--txt2)">Recuperi</div></div>'
        +'</div>'
      +'<div style="margin-top:10px;font-size:11px;color:var(--txt2)">'
        +'📅 Salvato il: <strong style="color:var(--txt)">'+dataB+'</strong> '
        +'&nbsp;|&nbsp; Utente: <strong style="color:var(--txt)">'+( dati.utente||"")+'</strong>'
        +'</div>';
      var prev = document.getElementById("backup-preview");
      if(prev) prev.style.display = "block";
      // aggiorna sub
      var sub = document.getElementById("backup-sub");
      if(sub) sub.textContent = input.files[0].name;
      toast("📄 File caricato  controlla l\'anteprima","ok");
    }catch(ex){
      toast("❌ Errore lettura file: "+ex.message,"err");
    }
  };
  reader.readAsText(input.files[0]);
}

function confermaCricaBackup(){
  if(!_backupDaConfermare){toast("Nessun backup selezionato","err");return;}
  ctConfirm('⚠️ Tutti i dati attuali verranno sostituiti con il backup. Continuare?', {title:'Ripristina Backup', ico:'⚠️', ok:'Ripristina', danger:true}).then(function(ok){
    if(!ok) return;
    var d = _backupDaConfermare;
    if(d.ct_me)        lsS("ct_me",        d.ct_me);
    if(d.ct_u)         lsS("ct_u",         d.ct_u);
    if(d.ct_t)         lsS("ct_t",         d.ct_t);
    if(d.ct_p)         lsS("ct_p",         d.ct_p);
    if(d.ct_td)        lsS("ct_td",        d.ct_td);
    if(d.ct_ag)        lsS("ct_ag",        d.ct_ag);
    if(d.ct_recuperi)  lsS("ct_recuperi",  d.ct_recuperi);
    if(d.ct_fest_sopp) lsS("ct_fest_sopp", d.ct_fest_sopp);
    if(d.ct_tema!==undefined) lsS("ct_tema", d.ct_tema);
    if(d.ct_notif_prefs) lsS("ct_notif_prefs", d.ct_notif_prefs);
    if(d.ct_notif_pre!==undefined) lsS("ct_notif_pre", d.ct_notif_pre);
    _backupDaConfermare = null;
    toast("✅ Backup ripristinato! Ricarico...","ok");
    setTimeout(function(){location.reload();}, 1500);
  });
}

function annullaBackup(){
  _backupDaConfermare = null;
  var prev = document.getElementById("backup-preview");
  if(prev) prev.style.display = "none";
  var inp = document.getElementById("inp-backup");
  if(inp) inp.value = "";
  var sub = document.getElementById("backup-sub");
  if(sub) sub.textContent = "Ripristina da file .json salvato";
  toast("Operazione annullata","ok");
}

function aggLastBackupDate(){
  var lbl = lsG("ct_last_backup", null);
  var el  = document.getElementById("last-backup-date");
  if(el) el.textContent = lbl || "Mai effettuato";
}


// ---- EASTER EGG ----
var _eggTaps=0,_eggTimer=null,_eggLampTimer=null;
function eggTap(){
  _eggTaps++;
  var hint=document.getElementById("egg-hint");
  var dots=document.getElementById("egg-dots");
  if(_eggTimer)clearTimeout(_eggTimer);
  if(_eggTaps===1){if(hint)hint.textContent="Ancora...";if(dots)dots.innerHTML="●••";}
  else if(_eggTaps===2){if(hint)hint.textContent="Un altro...";if(dots)dots.innerHTML="●●•";}
  else if(_eggTaps>=3){
    _eggTaps=0;
    if(hint)hint.textContent="C-Turni v3.5.0";
    var tema=lsG("ct_tema","")||"";
    var isFor=tema==="forestale"||tema==="forestale-light";
    // auto: verde forestale o bianco CC
    var carEl=document.getElementById("egg-car");
    if(carEl){
      carEl.style.filter=isFor?"hue-rotate(90deg) saturate(1.5)":"none";
      carEl.title=isFor?"Pattuglia Forestale":"Autovettura CC";
    }
    // motto
    var mottoEl=document.getElementById("egg-motto");
    if(mottoEl)mottoEl.textContent=isFor?"Pro Natura Opus et Vigilantia":"Nei Secoli Fedele";
    // badge
    var badgeEl=document.getElementById("egg-badge");
    if(badgeEl){
      badgeEl.innerHTML=isFor?"🌲 Carabinieri Forestali 🌲":"⚜ Arma dei Carabinieri ⚜";
      badgeEl.style.color=isFor?"#6abf69":"#c8a96e";
    }
    // lampeggianti forestale = verde/arancio, CC = blu/rosso
    var lamps=document.querySelectorAll(".egg-lamp");
    if(lamps.length>=3){
      if(isFor){
        lamps[0].style.background="#ff6600";lamps[0].style.boxShadow="0 0 12px #ff6600";
        lamps[1].style.background="#6abf69";lamps[1].style.boxShadow="0 0 12px #6abf69";
        lamps[2].style.background="#ff6600";lamps[2].style.boxShadow="0 0 12px #ff6600";
      } else {
        lamps[0].style.background="#0022ff";lamps[0].style.boxShadow="0 0 12px #0022ff";
        lamps[1].style.background="#8b0000";lamps[1].style.boxShadow="0 0 12px #8b0000";
        lamps[2].style.background="#0022ff";lamps[2].style.boxShadow="0 0 12px #0022ff";
      }
    }
    // Animazione lampeggio alternato
    if(_eggLampTimer)clearInterval(_eggLampTimer);
    var _lt=0;
    _eggLampTimer=setInterval(function(){
      _lt++;var l=document.querySelectorAll(".egg-lamp");
      if(!l.length){clearInterval(_eggLampTimer);return;}
      l[0].style.opacity=(_lt%2===0)?"1":"0.15";
      l[1].style.opacity="1";
      l[2].style.opacity=(_lt%2===0)?"0.15":"1";
    },350);
    var em=document.getElementById("m-egg");
    if(em){
      // Sposta al body per evitare stacking context da transform/filter degli antenati
      if(em.parentNode !== document.body) document.body.appendChild(em);
      em.style.cssText = "display:flex!important;position:fixed!important;inset:0!important;z-index:999999!important;background:rgba(0,0,0,.85)!important;align-items:flex-end!important;justify-content:center!important;";
      document.body.style.overflow="hidden";
    }
    return;
  }
  _eggTimer=setTimeout(function(){
    _eggTaps=0;
    if(hint)hint.textContent="C-Turni v3.5.0";
    if(dots)dots.innerHTML="•••";
  },2000);
}


// ---- TRASPARENZA SFONDO (§23 · Impostazioni ▸ Aspetto) ----
// 0 = fondo solido · 50 = aspetto storico · 100 = massima trasparenza (vetro)
var _BG_TR_DEFAULT = 50;

// Mappatura pura: usata anche dal bootstrap che gira prima del primo paint.
function _bgTrVars(pct){
  var t = Number(pct);
  if(isNaN(t)) t = _BG_TR_DEFAULT;
  t = Math.min(100, Math.max(0, t)) / 100;
  // lato "opaco" (0 → 50): velo pieno del colore di base, fino al 55%
  var solid = t < 0.5 ? ((0.5 - t) / 0.5) * 0.55 : 0;
  // lato "vetro" (50 → 100): velo di contrasto da 1 a .55 (artwork più vivo)
  var scrim = t > 0.5 ? 1 - ((t - 0.5) / 0.5) * 0.45 : 1;
  return { solid: Math.round(solid * 100) / 100, scrim: Math.round(scrim * 100) / 100 };
}
function _bgTrLabel(pct){
  var v = Math.min(100, Math.max(0, Number(pct) || 0));
  if(v <= 12) return 'Opaco';
  if(v < 38)  return 'Bassa';
  if(v <= 62) return 'Media';
  if(v < 88)  return 'Alta';
  return 'Massima';
}
function _applicaTraspSfondo(pct){
  var v = Math.min(100, Math.max(0, Number(pct) || 0));
  var m = _bgTrVars(v);
  var root = document.documentElement;
  root.style.setProperty('--nf-bg-solid-k', String(m.solid));
  root.style.setProperty('--nf-bg-scrim-k', String(m.scrim));
  var lbl = document.getElementById('bg-tr-lbl-live');
  if(lbl) lbl.textContent = _bgTrLabel(v);
  var sl = document.getElementById('bg-tr-slider');
  if(sl && String(sl.value) !== String(v)) sl.value = v;
  return m;
}
// Anteprima immediata mentre si trascina (nessun salvataggio)
function prevTraspSfondo(pct){ _applicaTraspSfondo(pct); }
// Al rilascio: salva la preferenza
function salvaTraspSfondo(pct){
  var v = Math.min(100, Math.max(0, Number(pct) || 0));
  _applicaTraspSfondo(v);
  lsS('ct_bg_tr', v);
  if(navigator.vibrate) navigator.vibrate(8);
}
function caricaTraspSfondo(){
  var v = lsG('ct_bg_tr', _BG_TR_DEFAULT);
  if(v === null || v === '' || isNaN(Number(v))) v = _BG_TR_DEFAULT;
  _applicaTraspSfondo(v);
}

// ---- GRANDEZZA CARATTERI ----
function setFontSize(px, btn){
  var map={12:"sm",14:"md",16:"lg",18:"xl"};
  var key=map[px]||"md";
  document.documentElement.setAttribute("data-font", key);
  document.documentElement.style.setProperty("--fs-base", px+"px");
  lsS("ct_font", px);
  document.querySelectorAll(".font-sz-btn").forEach(function(b){b.classList.remove("sel");});
  if(btn) btn.classList.add("sel");
  var lbl=document.getElementById("font-size-lbl");
  var nomi={12:"Piccolo",14:"Normale",16:"Grande",18:"XL"};
  if(lbl) lbl.textContent = nomi[px]||px+"px";
  toast("Testo: "+(nomi[px]||px+"px")+" ?","ok");
}
function caricaFontSize(){
  var px = lsG("ct_font", 14);
  _applicaFontSize(px);
  // Aggiorna slider
  var slider = document.getElementById("font-slider");
  if(slider) slider.value = px;
  // Aggiorna bottoni sel
  document.querySelectorAll(".font-sz-btn").forEach(function(b){
    b.classList.toggle("sel", parseInt(b.getAttribute("data-sz")) === px);
  });
}

// Applica font size e zoom interfaccia
function _applicaFontSize(px) {
  var map = {12:"sm", 14:"md", 16:"lg", 18:"xl", 20:"xxl"};
  var nomi = {12:"Piccolo", 14:"Normale", 16:"Grande", 18:"XL", 20:"XXL"};
  var zoomMap = {12:0.85, 14:1.0, 16:1.10, 18:1.20, 20:1.35};
  var key = map[px] || "md";
  var zoomVal = zoomMap[px] || 1.0;

  // Applica data-font per CSS
  document.documentElement.setAttribute("data-font", key);
  document.documentElement.style.setProperty("--fs-base", px + "px");

  // Applica zoom direttamente su #pg-app
  var pgApp = document.getElementById("pg-app");
  if(pgApp) {
    if(px === 14) {
      pgApp.style.zoom = '';  // default — nessuno zoom
    } else {
      pgApp.style.zoom = zoomVal;
    }
  }

  // Aggiorna label
  var lbl = document.getElementById("font-size-lbl");
  var lblLive = document.getElementById("font-size-lbl-live");
  if(lbl) lbl.textContent = nomi[px] || px + "px";
  if(lblLive) lblLive.textContent = nomi[px] || px + "px";
}


// ---- SALVA TEMA / FONT ----
var _temaPending = null;
var _fontPending = null;

function prevTema(t){
  _temaPending = t;
  // Mostra anteprima visiva immediata senza salvare
  if(t==="light") document.documentElement.setAttribute("data-theme","light");
  else if(t==="")  document.documentElement.removeAttribute("data-theme");
  else             document.documentElement.setAttribute("data-theme",t);
  aggTemaUI(t);
  aggThemeColor(t);
  // Abilita tasto salva
  var btn=document.getElementById("btn-salva-tema");
  if(btn){btn.style.opacity="1";btn.style.pointerEvents="auto";}
}

// Anteprima inline (sezione espandibile impostazioni)
function prevTemaInline(t) {
  _temaPending = t;
  // Applica anteprima visiva
  if(t==="light") document.documentElement.setAttribute("data-theme","light");
  else if(t==="")  document.documentElement.removeAttribute("data-theme");
  else             document.documentElement.setAttribute("data-theme",t);
  aggTemaUI(t);
  aggThemeColor(t);
  // Evidenzia card selezionata
  document.querySelectorAll('.tema-card-big').forEach(function(c){ c.classList.remove('sel'); });
  var idMap = {'':'tcb-notte','light':'tcb-light','rosa':'tcb-rosa','forestale':'tcb-forestale',
    'carabinieri':'tcb-carabinieri','rosa-light':'tcb-rosa-light',
    'forestale-light':'tcb-forestale-light','carabinieri-light':'tcb-carabinieri-light'};
  var el = document.getElementById(idMap[t]);
  if(el) el.classList.add('sel');
}

// Salva tema dalla sezione inline
function salvaTemaInline() {
  if(_temaPending === null) {
    // Nessuna modifica — salva il tema corrente
    _temaPending = lsG('ct_tema','');
  }
  lsS("ct_tema", _temaPending);
  var _tme=lsG("ct_me",null);
  if(_tme){ _tme.tema=_temaPending; lsS("ct_me",_tme);
    if(window.FirebaseModule){
      var _ts=lsG("ct_session",null);
      if(_ts&&_ts.userId) window.FirebaseModule.saveUserProfile(_ts.userId,_tme,_tme.reparto).catch(function(){});
    }
  }
  var cfg=_TEMI_CFG[_temaPending]||_TEMI_CFG[""];
  toast("✓ Tema \u201c"+cfg.nome+"\u201d salvato","ok");
  _temaPending=null;
  // Aggiorna UI impostazioni
  aggTemaUI(lsG("ct_tema","")||"");
}

function salvaTema(){
  if(_temaPending===null)return;
  lsS("ct_tema", _temaPending);
  // Salva tema su Firebase nel profilo utente
  var _tme=lsG("ct_me",null);
  if(_tme){ _tme.tema=_temaPending; lsS("ct_me",_tme);
    if(window.FirebaseModule){
      var _ts=lsG("ct_session",null);
      if(_ts&&_ts.userId) window.FirebaseModule.saveUserProfile(_ts.userId,_tme,_tme.reparto).catch(function(){});
    }
  }
  var btn=document.getElementById("btn-salva-tema");
  if(btn){btn.style.opacity=".5";btn.style.pointerEvents="none";}
  var cfg=_TEMI_CFG[_temaPending]||_TEMI_CFG[""];
  toast("✓ Tema \u201c"+cfg.nome+"\u201d salvato","ok");
  _temaPending=null;
}

function prevFontSize(px, btn){
  _fontPending = px;
  _applicaFontSize(px);
  document.querySelectorAll(".font-sz-btn").forEach(function(b){b.classList.remove("sel");});
  if(btn) btn.classList.add("sel");
  var btnS = document.getElementById("btn-salva-font");
  if(btnS){btnS.style.opacity="1";btnS.style.pointerEvents="auto";}
}

function salvaFontSize(){
  if(_fontPending===null)return;
  lsS("ct_font", _fontPending);
  _applicaFontSize(_fontPending);
  var nomi={12:"Piccolo",14:"Normale",16:"Grande",18:"XL",20:"XXL"};
  var btnS=document.getElementById("btn-salva-font");
  if(btnS){btnS.style.opacity=".5";btnS.style.pointerEvents="none";}
  toast("✓ Interfaccia \u201c"+(nomi[_fontPending]||_fontPending+"px")+"\u201d salvata","ok");
  _fontPending=null;
}

// ---- GRADO PICKER ----
function apriGradoPicker(fieldId){
  window._gradoTarget=fieldId;
  renderGradoGrid();
  openM("m-grado-picker");
}

function renderGradoGrid(){
  var el=document.getElementById("grado-grid");
  if(!el)return;
  var currentVal=document.getElementById(window._gradoTarget).value||"";
  el.innerHTML=Object.keys(GR).map(function(k){
    var grado=GR[k];
    var sel=k===currentVal;
    return '<div class="grado-card'+(sel?' sel':'')+'" onclick="selezionaGrado(\''+k.replace(/'/g,"\\'")+ '\')" style="border-radius:12px;padding:12px;text-align:center;cursor:pointer;border:2px solid '+(sel?'var(--blue)':'var(--border)')+';background:var(--bg2);transition:border .2s;display:flex;flex-direction:column;gap:8px;align-items:center"><img src="'+_getGradeImgSrc(k)+'" style="height:48px;width:72px;object-fit:contain"><div style="font-size:11px;font-weight:700;color:var(--txt)">'+grado.nome+'</div></div>';
  }).join("");
}

function selezionaGrado(val) {
  // Callback per cambio grado membro (comandante/vice)
  if (window._gradoCambioCallback && window._gradoTarget === '_grado_membro_hidden') {
    var cb = window._gradoCambioCallback;
    window._gradoCambioCallback = null;
    window._gradoTarget = null;
    closeM('m-grado-picker');
    cb(val);
    return;
  }
  var target = document.getElementById(window._gradoTarget);
  if(target) {
    target.value = val;
    var g = GR[val];
    var lbl = document.getElementById('lbl-' + window._gradoTarget);
    if(lbl) { lbl.textContent = g ? g.nome : val; lbl.style.color = 'var(--txt)'; }
    if(window._gradoTarget === 'pf-grado' && typeof prevGrado === 'function') prevGrado(val);
    if(window._gradoTarget === 'mpf-grado' && typeof prevGradoMpf === 'function') prevGradoMpf(val);
  }
  closeM('m-grado-picker');
}

function selezionaTipoReparto(targetId, val, btnEl) {
  // Aggiorna l'input nascosto
  var target = document.getElementById(targetId);
  if(target) target.value = val;
  
  // Resetta lo stile di tutti i bottoni fratelli
  var parent = btnEl.parentElement;
  var pills = parent.querySelectorAll('.trep-pill');
  pills.forEach(function(p) {
    p.style.background = 'transparent';
    p.style.color = 'var(--txt)';
    p.style.fontWeight = '600';
  });
  
  // Colora il bottone cliccato
  btnEl.style.background = 'var(--blue)';
  btnEl.style.color = '#fff';
  btnEl.style.fontWeight = '800';
}

// --- GESTIONE SELEZIONE PERSONALE IN-APP ---
window._persTarget = null;

// aggSel completa definita più avanti (con Firebase users, dedup, picker)

// --- GESTIONE DATE PICKER IN-APP ---
window._dateTarget = null;
var _dpDate = new Date();

function renderDatePicker() {
  var y = _dpDate.getFullYear();
  var m = _dpDate.getMonth();
  var mesi = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
  document.getElementById('dp-month-year').textContent = (mesi[m] + ' ' + y).toUpperCase();

  var firstDay = new Date(y, m, 1).getDay();
  if(firstDay === 0) firstDay = 7;
  var daysInMonth = new Date(y, m+1, 0).getDate();

  var html = '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center;font-weight:800;margin-bottom:8px;font-size:11px;color:var(--txt2)"><div>LUN</div><div>MAR</div><div>MER</div><div>GIO</div><div>VEN</div><div>SAB</div><div>DOM</div></div>';
  html+='<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;row-gap:8px">';
  
  for(var i=1; i<firstDay; i++) html += '<div></div>';
  
  var oggiIso = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
  var targetEl = document.getElementById(window._dateTarget);
  var curSel = targetEl ? targetEl.value : '';

  for(var d=1; d<=daysInMonth; d++) {
    var selDate = y + '-' + String(m+1).padStart(2,'0') + '-' + String(d).padStart(2,'0');
    var isSel = (curSel === selDate);
    var isOggi = (oggiIso === selDate);
    var bg = isSel ? 'var(--blue)' : (isOggi ? 'var(--card2)' : 'transparent');
    var col = isSel ? '#fff' : (isOggi ? 'var(--blue)' : 'var(--txt)');
    var fw = (isSel || isOggi) ? '800' : '500';
    html += '<div onclick="scegliDate(\''+selDate+'\')" style="aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:12px;background:'+bg+';color:'+col+';font-weight:'+fw+';cursor:pointer;font-size:14px;transition:opacity .2s,transform .2s,background-color .2s,border-color .2s,color .2s,box-shadow .2s" onmousedown="this.style.transform=\'scale(0.9)\'" onmouseup="this.style.transform=\'scale(1)\'">'+d+'</div>';
  }
  html += '</div>';
  document.getElementById('dp-grid').innerHTML = html;
}

function dpMese(dir) {
  _dpDate.setMonth(_dpDate.getMonth() + dir);
  renderDatePicker();
}

function scegliDate(dStr) {
  var t = document.getElementById(window._dateTarget);
  if(t) t.value = dStr;
  // Supporta sia lbl- prefisso che _dateLblId esplicito
  var lblId = window._dateLblId || ('lbl-' + window._dateTarget);
  var lbl = document.getElementById(lblId);
  if(lbl) { lbl.textContent = dStr.split('-').reverse().join('/'); lbl.style.color = 'var(--txt)'; }
  closeM('m-datepicker');
  // Aggiorna l'anteprima turni multipli (periodo Dal / Al)
  if(typeof _turniMultiPreview === 'function') _turniMultiPreview();
  // Scelta della data per il giorno "Recupero ore" del salvadanaio straordinari
  if(window._dateTarget === 'rec-data' && typeof confermaGiornoRecupero === 'function') confermaGiornoRecupero(dStr);
}
// -----------------------------------

function apriPersPicker(targetId, lblId) {
  window._persTarget = targetId;
  window._persLblId  = lblId || null;
  aggSel(); // Rigenera la lista aggiornata
  openM('m-pers-picker');
}

// -- Wrapper apriDatePicker per il nuovo form turno ------------
// Usa il datepicker esistente ma aggiorna anche il bottone label
function apriDatePicker(hiddenId, lblId) {
  window._dateTarget = hiddenId;
  window._dateLblId  = lblId || ('lbl-' + hiddenId);
  var cur = (document.getElementById(hiddenId)||{}).value;
  if(cur) {
    var pts = cur.split('-');
    _dpDate = new Date(parseInt(pts[0]), parseInt(pts[1])-1, parseInt(pts[2]));
  } else {
    _dpDate = new Date();
  }
  renderDatePicker();
  openM('m-datepicker');
}

// -- TIME PICKER IN-APP ----------------------------------------
var _tp = { h:0, m:0, hiddenId:'', lblId:'', title:'' };

function apriTimePicker(hiddenId, lblId, title) {
  _tp.hiddenId = hiddenId;
  _tp.lblId    = lblId;
  _tp.title    = title || 'Orario';
  var cur = (document.getElementById(hiddenId)||{}).value || '';
  if(cur && cur.indexOf(':') > 0) {
    var pts = cur.split(':');
    _tp.h = parseInt(pts[0])||0;
    _tp.m = parseInt(pts[1])||0;
  } else {
    _tp.h = 0; _tp.m = 0;
  }
  var titleEl = document.getElementById('m-time-picker-title');
  if(titleEl) titleEl.textContent = '⏰ ' + _tp.title;
  _tpRender();
  // §21 — Assicurarsi che il pannello sia in primo piano, fuori da contenitori
  // che potrebbero intrappolarlo (era figlio di #pg-app) e cliccabile.
  _nfPinPicker(document.getElementById('m-time-picker'), NF_PICKER_Z['m-time-picker']);
  openM('m-time-picker');
}
function _tpRender() {
  var hStr = String(_tp.h).padStart(2,'0');
  var mStr = String(_tp.m).padStart(2,'0');
  var hEl = document.getElementById('tp-h');
  var mEl = document.getElementById('tp-m');
  var hDisp = document.getElementById('tp-h-display');
  var mDisp = document.getElementById('tp-m-display');
  if(hEl) hEl.textContent = hStr;
  if(mEl) mEl.textContent = mStr;
  if(hDisp) hDisp.textContent = hStr;
  if(mDisp) mDisp.textContent = mStr;
}
function tpChangeH(d) {
  _tp.h = ((_tp.h + d) + 24) % 24;
  _tpRender();
  if(navigator.vibrate) navigator.vibrate(5);
}
function tpChangeM(d) {
  _tp.m = ((_tp.m + d) + 60) % 60;
  _tpRender();
  if(navigator.vibrate) navigator.vibrate(5);
}
function tpSetOra(h, m) {
  _tp.h = h; _tp.m = m;
  _tpRender();
  if(navigator.vibrate) navigator.vibrate(10);
}
function tpConferma() {
  var val = String(_tp.h).padStart(2,'0') + ':' + String(_tp.m).padStart(2,'0');
  var hidden = document.getElementById(_tp.hiddenId);
  if(hidden) hidden.value = val;
  var lbl = document.getElementById(_tp.lblId);
  if(lbl) { lbl.textContent = val; lbl.style.color = 'var(--txt)'; }
  closeM('m-time-picker');
  if(navigator.vibrate) navigator.vibrate(15);
}

function selezionaPersona(id, nome, el) {
  // Multi-selezione (turni per più colleghi): toggla senza chiudere il picker
  if(window._persMulti && window._persTarget === 'mt-pers'){
    if(!window._persPickSel) window._persPickSel = [];
    var idx = -1;
    for(var i=0;i<window._persPickSel.length;i++){
      if(String(window._persPickSel[i].id) === String(id)){ idx = i; break; }
    }
    if(idx >= 0) window._persPickSel.splice(idx,1);
    else window._persPickSel.push({ id: id, nome: nome });
    if(el && el.classList){
      el.classList.toggle('pers-sel', idx < 0);
      var chk = el.querySelector('.pers-chk');
      if(chk) chk.style.display = 'flex';
    }
    if(typeof _persPickSyncUI === 'function') _persPickSyncUI();
    if(typeof haptic === 'function') haptic('light');
    return;
  }
  var target = document.getElementById(window._persTarget);
  if(target) {
    target.value = id;
    // Aggiorna label del bottone — supporta sia lbl- che _persLblId
    var lblId = window._persLblId || ('lbl-' + window._persTarget);
    var lbl = document.getElementById(lblId);
    if(lbl) {
      // Se è un div (come r-pers-sel), aggiorna textContent
      if(lbl.tagName === 'DIV') { lbl.textContent = nome; }
      else { lbl.textContent = nome; lbl.style.color = 'var(--txt)'; }
    }
    // Aggiorna anche mt-pers-sel per compatibilità con salvaTurno
    var sel = document.getElementById('mt-pers-sel');
    if(sel) sel.value = id;
    // Selezione singola nel form turno: sincronizza stato e chips
    if(window._persTarget === 'mt-pers'){
      window._turnoPersMulti = [{ id: id, nome: nome }];
      if(typeof _renderPersSelezionate === 'function') _renderPersSelezionate();
      if(typeof _turniMultiPreview === 'function') _turniMultiPreview();
    }
  }
  closeM('m-pers-picker');
}

// Aggiorna il label del bottone persona nel form turno
function _aggiornaPersBtnLabel() {
  var btnLbl = document.getElementById('mt-pers-btn-lbl');
  if(!btnLbl) return;
  var multi = window._turnoPersMulti || [];
  if(multi.length > 1){
    var nomi = multi.map(function(x){ return x.nome; });
    btnLbl.textContent = nomi.slice(0,2).join(', ') + (nomi.length > 2 ? ' +' + (nomi.length - 2) : '');
    btnLbl.style.color = 'var(--txt)';
    return;
  }
  if(multi.length === 1){
    btnLbl.textContent = multi[0].nome;
    btnLbl.style.color = 'var(--txt)';
    return;
  }
  var persId = (document.getElementById('mt-pers')||{}).value;
  if(persId) {
    var P = lsG('ct_p', []);
    var p = P.find(function(x){ return String(x.id) === String(persId); });
    if(p) { btnLbl.textContent = p.nome; btnLbl.style.color = 'var(--txt)'; return; }
  }
  btnLbl.textContent = 'Scegli collega...';
  btnLbl.style.color = 'var(--txt2)';
}
// ------------------------------------------


// ---- CENTRO NOTIFICHE ----
var _notifTab="tutti";

function aggiungiNotifica(tipo,titolo,sub,ico,colore,extra){
  var NL=lsG("ct_notifiche",[]);
  var n=Object.assign({id:Date.now()+Math.random(),tipo:tipo,titolo:titolo,sub:sub||"",ico:ico||"🔔",colore:colore||"var(--blue)",ts:new Date().toISOString(),letta:false},extra||{});
  NL.unshift(n);
  if(NL.length>100)NL=NL.slice(0,100);
  lsS("ct_notifiche",NL);
  // Salva anche su Firebase per sync cross-device
  var sess=lsG("ct_session",null);
  if(sess&&sess.userId&&window.FirebaseModule&&typeof window.FirebaseModule.saveNotifica==="function"){
    window.FirebaseModule.saveNotifica(sess.userId, n).catch(function(){});
  }
  aggiornaBadgeNotif();
}

function aggiornaBadgeNotif(){
  var NL=lsG("ct_notifiche",[]);
  var n=NL.filter(function(x){return !x.letta;}).length;
  var b=document.getElementById("notif-badge");
  if(!b)return;
  if(n>0){b.style.display="block";b.textContent=n>99?"99+":n;}
  else b.style.display="none";
}

function apriNotifCenter(){
  renderNotifCenter();
  var dr=document.getElementById("notif-drawer");
  var ov=document.getElementById("notif-overlay");
  if(!dr)return;
  ov.style.display="block";
  // forza reflow prima di aggiungere .open
  requestAnimationFrame(function(){
    requestAnimationFrame(function(){
      dr.classList.add("open");
      ov.classList.add("open");
    });
  });
  document.body.style.overflow="hidden";
}
function chiudiNotifCenter(){
  var dr=document.getElementById("notif-drawer");
  var ov=document.getElementById("notif-overlay");
  if(!dr)return;
  dr.classList.remove("open");
  ov.classList.remove("open");
  setTimeout(function(){ov.style.display="none";},320);
  document.body.style.overflow="";
}

function switchNotifTab(tab,btn){
  _notifTab=tab;
  document.querySelectorAll(".notif-pill").forEach(function(b){b.classList.remove("sel");});
  if(btn)btn.classList.add("sel");
  renderNotifCenter();
}

function renderNotifCenter(){
  var NL = lsG("ct_notifiche", []);
  var fbN = lsG("ct_notif_fb", []);
  fbN.forEach(function(fn){
    if(!NL.some(function(n){ return String(n.id)===String(fn.id); })) NL.push(fn);
  });
  NL.sort(function(a,b){ return new Date(b.ts)-new Date(a.ts); });

  var fl = _notifTab==="tutti" ? NL : NL.filter(function(n){ return n.tipo===_notifTab; });
  var nlette = fl.filter(function(n){ return !n.letta; }).length;
  var cnt = document.getElementById("nd-count");
  if(cnt) cnt.textContent = nlette>0 ? nlette+" non lette" : "Tutto letto \u2713";
  var el = document.getElementById("notif-center-list"); if(!el) return;

  if(!fl.length){
    el.innerHTML='<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:48px 20px;gap:12px;text-align:center">'
      +'<div style="font-size:48px;opacity:.3">🔔</div>'
      +'<div style="font-size:15px;font-weight:700;color:var(--txt)">Nessuna notifica</div>'
      +'<div style="font-size:12px;color:var(--txt2);line-height:1.5">Le notifiche per turni, to-do e agenda appariranno qui</div>'
      +'</div>';
    return;
  }

  // Colori e icone per tipo — M3 Expressive
  var catCfg = {
    turni:   {label:"Turni",   bg:"rgba(41,121,255,.18)",  color:"var(--blue)",   ico:"📅"},
    todo:    {label:"To-Do",   bg:"rgba(6,214,160,.18)",   color:"var(--green)",  ico:"✅"},
    agenda:  {label:"Agenda",  bg:"rgba(212,175,55,.18)",  color:"var(--gold)",   ico:"📋"},
    sistema: {label:"Sistema", bg:"rgba(150,150,150,.15)", color:"var(--txt2)",   ico:"⚙"}
  };

  el.innerHTML = fl.map(function(n){
    var isNuova = !n.letta;
    var cfg = catCfg[n.tipo] || catCfg.sistema;
    var ico = n.ico || cfg.ico;
    var azioni = "";
    if(n.azione === "approva_richiesta" && !n.letta){
      azioni = '<div class="notif-actions">'
        +'<button class="notif-btn-ok" onclick="event.stopPropagation();gestisciNotifAzione(\''+n.id+'\',\'approva\')">✓ Approva</button>'
        +'<button class="notif-btn-no" onclick="event.stopPropagation();gestisciNotifAzione(\''+n.id+'\',\'rifiuta\')">✕ Rifiuta</button>'
        +'</div>';
    }
    return '<div class="notif-item'+(isNuova?' non-letta':' letta')+'" data-nid="'+n.id+'" style="max-height:200px" onclick="segnaLetta(\''+n.id+'\',this)">'
      +'<div class="notif-ico" style="background:'+cfg.bg+';color:'+cfg.color+'">'+ico+'</div>'
      +'<div class="notif-body">'
        +'<div class="notif-cat">'
          +'<span style="color:'+cfg.color+';font-weight:800">'+cfg.label+'</span>'
          +'<span class="notif-time">'+fmtNT(n.ts)+'</span>'
        +'</div>'
        +'<div class="notif-title">'+n.titolo+'</div>'
        +(n.sub?'<div class="notif-sub">'+n.sub+'</div>':'')
        +azioni
      +'</div>'
      +(isNuova?'<div class="notif-dot"></div>':'')
    +'</div>';
  }).join("");

  el.querySelectorAll(".notif-item").forEach(function(card){
    _bindSwipeDismiss(card);
  });
}

function _bindSwipeDismiss(card){
  var startX=0, startY=0, curX=0, dragging=false, threshold=80;
  card.addEventListener("touchstart",function(e){
    startX=e.touches[0].clientX; startY=e.touches[0].clientY; dragging=true; curX=0;
    card.style.transition="none";
  },{passive:true});
  card.addEventListener("touchmove",function(e){
    if(!dragging)return;
    curX=e.touches[0].clientX-startX;
    var curY=e.touches[0].clientY-startY;
    if(Math.abs(curY)>Math.abs(curX)+10){dragging=false;card.style.transform="";return;}
    card.style.transform="translateX("+curX+"px)";
    card.style.opacity=String(1-Math.min(Math.abs(curX)/threshold,1)*0.6);
  },{passive:true});
  card.addEventListener("touchend",function(){
    if(!dragging)return; dragging=false;
    card.style.transition="";
    if(Math.abs(curX)>=threshold){
      var dir=curX>0?"swipe-out-right":"swipe-out-left";
      card.classList.add(dir);
      setTimeout(function(){
        card.classList.add("collapsing");
        card.style.maxHeight=card.offsetHeight+"px";
        requestAnimationFrame(function(){ card.style.maxHeight="0"; });
        setTimeout(function(){
          var nid=card.dataset.nid;
          _rimuoviNotifica(nid);
          card.remove();
          aggiornaBadgeNotif();
        },300);
      },200);
    } else {
      card.style.transform=""; card.style.opacity="";
    }
  });
}

function _rimuoviNotifica(id){
  var NL=lsG("ct_notifiche",[]).filter(function(n){return String(n.id)!==String(id);});
  lsS("ct_notifiche",NL);
  // Rimuovi da Firebase — cerca sia per id numerico che per doc id stringa
  if(window.FirebaseModule && typeof window.FirebaseModule.deleteNotifica==="function"){
    window.FirebaseModule.deleteNotifica(id).catch(function(){});
  }
  // Rimuovi anche da ct_notif_fb
  var fbN=lsG("ct_notif_fb",[]).filter(function(n){return String(n.id)!==String(id);});
  lsS("ct_notif_fb",fbN);
}

function gestisciNotifAzione(nid, azione){
  var NL=lsG("ct_notifiche",[]);
  var n=NL.find(function(x){return String(x.id)===String(nid);});
  if(!n)return;
  // Richiesta cambio turno: il collega accetta/rifiuta direttamente dalla notifica
  if(n.azione === "approva_richiesta" && n.richiestaId){
    fsmCambioTurno(n.richiestaId, azione === "approva" ? "collega_accetta" : "collega_rifiuta");
    segnaLetta(nid, document.querySelector('[data-nid="'+nid+'"]'));
    renderNotifCenter();
    return;
  }
  if(azione==="approva" && n.targetUid) nucleoApprova(n.targetUid);
  if(azione==="rifiuta" && n.targetUid) nucleoNega(n.targetUid);
  segnaLetta(nid, document.querySelector('[data-nid="'+nid+'"]'));
  renderNotifCenter();
}

function fmtNT(ts){
  var d=new Date(ts),now=new Date(),diff=Math.floor((now-d)/1000);
  if(diff<60)return "Adesso";
  if(diff<3600)return Math.floor(diff/60)+" min fa";
  if(diff<86400)return Math.floor(diff/3600)+" ore fa";
  return d.getDate()+"/"+(d.getMonth()+1)+"/"+d.getFullYear();
}

function segnaLetta(id,el){
  // Aggiorna localStorage
  var NL=lsG("ct_notifiche",[]);
  for(var i=0;i<NL.length;i++){if(String(NL[i].id)===String(id)){NL[i].letta=true;break;}}
  lsS("ct_notifiche",NL);
  // Aggiorna anche ct_notif_fb
  var fbN=lsG("ct_notif_fb",[]);
  for(var j=0;j<fbN.length;j++){if(String(fbN[j].id)===String(id)){fbN[j].letta=true;break;}}
  lsS("ct_notif_fb",fbN);
  // Aggiorna su Firestore
  if(window.FirebaseModule && typeof window.FirebaseModule.segnaNotificaLetta==="function"){
    window.FirebaseModule.segnaNotificaLetta(id).catch(function(){});
  }
  if(el){el.classList.remove("non-letta");el.classList.add("letta");}
  aggiornaBadgeNotif();
}

function segnaLetteTutte(){
  var NL=lsG("ct_notifiche",[]);
  NL.forEach(function(n){n.letta=true;});
  lsS("ct_notifiche",NL);
  // Aggiorna anche ct_notif_fb
  var fbN=lsG("ct_notif_fb",[]);
  fbN.forEach(function(n){n.letta=true;});
  lsS("ct_notif_fb",fbN);
  // Aggiorna su Firestore tutte le notifiche
  if(window.FirebaseModule){
    NL.concat(fbN).forEach(function(n){
      if(typeof window.FirebaseModule.segnaNotificaLetta==="function")
        window.FirebaseModule.segnaNotificaLetta(n.id).catch(function(){});
    });
  }
  renderNotifCenter();aggiornaBadgeNotif();
  toast("✓ Tutte segnate come lette","ok");
}

function cancellaNotifLette(){
  var NL=lsG("ct_notifiche",[]);
  var fbN=lsG("ct_notif_fb",[]);
  var lette=NL.filter(function(n){return n.letta;});
  var fbLette=fbN.filter(function(n){return n.letta;});
  var tot=lette.length+fbLette.length;
  if(!tot){ toast("Nessuna notifica letta da eliminare","warn"); return; }
  lsS("ct_notifiche",NL.filter(function(n){return !n.letta;}));
  lsS("ct_notif_fb",fbN.filter(function(n){return !n.letta;}));
  if(window.FirebaseModule){
    lette.concat(fbLette).forEach(function(n){
      if(typeof window.FirebaseModule.deleteNotifica==="function")
        window.FirebaseModule.deleteNotifica(n.id).catch(function(){});
    });
  }
  renderNotifCenter();aggiornaBadgeNotif();
  toast("🗑 "+tot+" notifiche eliminate","ok");
}
function segnaTutteLette(){segnaLetteTutte();}
function salvaNuovoAnnoLic(){_confermaAggiungiAnno();}

// -- Hook turni --
function notificaTurno(pnome, tipo, data) {
  var me = lsG('ct_me', null);
  // Non notificare MAI per autoassegnazione (indipendentemente dal ruolo)
  var myNome = me ? ((me.nome||'') + ' ' + (me.cognome||'')).trim().toLowerCase() : '';
  var turnoNome = (pnome||'').toLowerCase().trim();
  var isSelf = myNome && turnoNome && (
    myNome === turnoNome ||
    turnoNome.indexOf(myNome) !== -1 ||
    myNome.indexOf(turnoNome) !== -1
  );
  if(isSelf) return;
  var mN=["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];
  var d=new Date(data+"T00:00:00");
  var ds=d.getDate()+" "+mN[d.getMonth()];
  var tl={mattina:"Mattina",pomeriggio:"Pomeriggio",notte:"Notte",riposo:"Riposo",ferie:"Ferie",
    recupero:"Recupero",licenza:"Licenza",permesso:"Permesso",corso:"Corso",
    obbm:"Obbligatorio Mattina",obbp:"Obbligatorio Pomeriggio"}[tipo]||tipo;
  aggiungiNotifica("turni","Turno assegnato",pnome+"  "+tl+" del "+ds,"📅","var(--blue)");
}

// -- Hook to-do --
function notificaTodo(titolo,priorita){
  var pl={alta:"Alta 🔴",media:"Media 🟨",bassa:"Bassa 🟢"}[priorita]||priorita;
  aggiungiNotifica("todo","Nuovo promemoria",titolo+"  Priorit\u00e0 "+pl,"✅","var(--green)");
}

// -- Hook agenda --
function notificaAgenda(titolo,data,ora){
  var mN=["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];
  var d=new Date(data+"T00:00:00");
  var ds=d.getDate()+" "+mN[d.getMonth()];
  aggiungiNotifica("agenda","Nuovo appuntamento",titolo+"  "+ds+(ora?" ore "+ora:""),"📋","var(--gold)");
}


// -- MINI MENU AVATAR ------------------------------

function chiudiAvaMenu(){
  var m=document.getElementById("ava-menu");
  if(m)m.style.display="none";
}
// Toggle visibilit password
function togPwd(id, btn) {
  var inp = document.getElementById(id);
  if (!inp) return;
  var show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  if (btn) btn.innerHTML = show ? '👁' : '👀';
}
document.addEventListener("click",function(e){
  var wrap=document.getElementById("ava-wrap");
  if(wrap&&!wrap.contains(e.target)) chiudiAvaMenu();
});
// -------------------------------------------------
function aggUI(){
  try{
    // § identità: ripara `ct_my_pid` anche dopo login/sync (non solo al boot).
    try { if(typeof _nfSanificaIdentita === 'function') _nfSanificaIdentita(); } catch(e0){}
    var u = lsG("ct_me", null);
    if(!u) return;
    // Recupero foto robusto: ct_me ? ct_session ? ct_p ? ct_users
    if(!u.ava || !u.ava.startsWith('http')) {
      var _sess = lsG('ct_session', null);
      if(_sess && (_sess.ava || _sess.fotoURL) && (_sess.ava||_sess.fotoURL).startsWith('http'))
        u.ava = _sess.ava || _sess.fotoURL;
    }
    if(!u.ava || !u.ava.startsWith('http')) {
      var _myPidAv = _nfMioPid(u);   // § identità: pid validato
      var _Pav = lsG('ct_p', []);
      var _pMeAv = _Pav.find(function(p){ return p.uid === u.uid || String(p.id) === String(_myPidAv); });
      if(_pMeAv && _pMeAv.ava && _pMeAv.ava.startsWith('http')) u.ava = _pMeAv.ava;
    }
    if(!u.ava || !u.ava.startsWith('http')) {
      var _fbUsAv = lsG('ct_users', []);
      var _fbMeAv = _fbUsAv.find(function(x){ return x.uid === u.uid || x.email === (lsG('ct_session',null)||{}).email; });
      if(_fbMeAv && _fbMeAv.ava && _fbMeAv.ava.startsWith('http')) u.ava = _fbMeAv.ava;
    }
    // Persisti se trovata
    if(u.ava && u.ava.startsWith('http')) {
      var _ctMe = lsG('ct_me', null);
      if(_ctMe && (!_ctMe.ava || !_ctMe.ava.startsWith('http'))) {
        _ctMe.ava = u.ava;
        lsS('ct_me', _ctMe);
      }
    }

    var g  = GR[u.grado] || {nome:u.grado,col:"#8faac8",svg:""};
    var tp = u.tipo || "ter";
    var tpT = tp === "for" || tp === "forestale" ? "Forestale" : tp === "spe" || tp === "speciale" ? "Speciale" : "Territoriale";

    // Header in alto
    var hNome = document.getElementById("h-nome");
    if(hNome) hNome.textContent = u.nome || "";
    var hGr = document.getElementById("h-gr");
    if(hGr) hGr.textContent = g.nome || "";
    var hTipo = document.getElementById("h-tipo");
    if(hTipo) hTipo.textContent = tpT;
    var hAva = document.getElementById("h-ava");
    if(hAva){
      if(u.ava && u.ava.length > 5){
        hAva.style.backgroundImage="url("+u.ava+")";
        hAva.style.backgroundSize="cover";
        hAva.style.backgroundPosition="center";
        hAva.innerHTML="";
      } else {
        hAva.style.backgroundImage="";
        hAva.innerHTML="👤";
      }
    }

    // Rendi cliccabile per aprire mini-menu (non logout)
    var hAvaWrap = document.getElementById("h-ava-wrap") || (hAva ? hAva.parentElement : null);
    if(hAvaWrap){
      hAvaWrap.style.cursor = "pointer";
    }

    // Tesserino
    var nome  = (u.nome || "").trim();
    var cogn  = (u.cognome || "").trim();
    var rep   = u.reparto || "";

    var sign = document.getElementById("tess-sign");
    if(sign){ sign.textContent = (nome+" "+cogn).trim() || nome || cogn || ""; }

    var elNome = document.getElementById("tess-nome");
    if(elNome) elNome.textContent = (nome || "-").toUpperCase();

    var elCogn = document.getElementById("tess-cognome");
    if(elCogn) elCogn.textContent = (cogn || "-").toUpperCase();

    var elGr = document.getElementById("tess-grado");
    if(elGr) elGr.textContent = g.nome || (u.grado || "-");

    var elRep2 = document.getElementById("tess-rep");
    if(elRep2) elRep2.textContent = u.reparto || "-";

    // Firma titolare
    var elSign = document.getElementById("tess-sign");
    if(elSign) elSign.textContent = ((nome||"")+" "+(cogn||"")).trim() || "-";

    // Foto / placeholder
    var tessAva = document.getElementById("tess-ava");
    var tessPlaceholder = document.getElementById("tess-ava-placeholder");
    if(tessAva && u.ava){ tessAva.src=u.ava; tessAva.style.display="block"; if(tessPlaceholder)tessPlaceholder.style.display="none"; }
    else { if(tessAva)tessAva.style.display="none"; if(tessPlaceholder)tessPlaceholder.style.display=""; }

    // Data rilascio: leggi da ct_me, se mancante genera oggi e salva
    var elRil = document.getElementById("tess-rilascio");
    if(elRil){
      if(!u.rilasciatoIl){
        u.rilasciatoIl = new Date().toLocaleDateString("it-IT");
        lsS("ct_me", u);
        // Sincronizza su Firebase se disponibile
        if(window.FirebaseModule) window.FirebaseModule.savePersonale();
      }
      elRil.textContent = u.rilasciatoIl;
    }

    var elTipo = document.getElementById("tess-tipo");
    if(elTipo) elTipo.textContent = tpT;
    var elSpec = document.getElementById("tess-spec");
    if(elSpec) elSpec.textContent = tpT.toUpperCase();

    var elRep = document.getElementById("tess-rep");
    if(elRep) elRep.textContent = rep || "";

    // Immagine grado nel tesserino
    var elSvg = document.getElementById("tess-grado-svg");
    if(elSvg){
      var gradoSrc = _getGradeImgSrc(u.grado || '');
      if(gradoSrc){
        elSvg.innerHTML = '<img src="'+gradoSrc+'" alt="'+(u.grado||'')+'" style="height:22px;width:auto;max-width:64px;object-fit:contain;border-radius:3px">';
      } else {
        elSvg.innerHTML = '';
      }
    }

    var tAva  = document.getElementById("tess-ava");
    var tInit = document.getElementById("tess-ava-init");
    if(tAva && tInit){
      if(u.ava){
        tAva.src = u.ava;
        tAva.style.display = "block";
        tInit.style.display = "none";
      } else {
        tAva.style.display = "none";
        var ini = (nome || "").charAt(0).toUpperCase();
        tInit.textContent = ini || "\uD83D\uDC64";
        tInit.style.display = "block";
      }
    }
      // Profilo card impostazioni
    var impNome=document.getElementById('imp-nome');var impSub=document.getElementById('imp-sub');var impAva=document.getElementById('imp-ava');
    if(impNome){var _n=u.nickname||((u.nome||'')+' '+(u.cognome||'')).trim()||u.nome||'';impNome.textContent=_n||'\u2014';impNome.style.display='block';}
    if(impSub){var _r=(u.reparto||'').replace(/_/g,' ');var _g=u.grado?(GR[u.grado]?GR[u.grado].nome:u.grado):'';var _tp=u.tipo==='for'||u.tipo==='forestale'?'Forestale':u.tipo==='spe'||u.tipo==='speciale'?'Speciale':u.tipo==='radiomobile'?'Radiomobile':u.tipo||'Territoriale';var _ruoloLbl=u.ruolo==='comandante'?'👑 Comandante':u.ruolo==='vice'?'⭐ Vice Comandante':'';var _s=(_r&&_g)?_r+' \u00b7 '+_g:(_r||_g||'\u2014');_s+=_tp?' \u00b7 '+_tp:'';if(_ruoloLbl)_s+=' \u00b7 '+_ruoloLbl;impSub.innerHTML=_s;impSub.style.display='block';}
    if(impAva){if(u.ava){impAva.style.backgroundImage='url('+u.ava+')';impAva.style.backgroundSize='cover';impAva.style.backgroundPosition='center';impAva.textContent='';}else{impAva.style.backgroundImage='';impAva.textContent='\u{1F464}';}}
    // Blocco layout widget: mantiene in sync il toggle e lo stato CSS
    if(typeof applyWidgetLock === 'function') applyWidgetLock();
    // Mostra sezione Gestione Membri per Comandante (incluso admin)
    var gms = document.getElementById('gestione-membri-section');
    var isCom = (u.ruolo === 'comandante' || u.ruolo === 'vice' || u.ruolo === 'superadmin') || (u.id === 1);
    if(gms) gms.style.display = 'none'; // gestione spostata in pag-membri
    // Approvazione Militari: voce rimossa da Impostazioni (disponibile nel Menu Comando)


    // Isola "Gestione Comando" in Impostazioni: solo comandante/vice
    var isolaComando = document.getElementById('isola-gestione-comando');
    if(isolaComando) isolaComando.style.display = isCom ? 'block' : 'none';
    if(typeof _aggiornaBadgeComando === 'function') _aggiornaBadgeComando();
    // Nascondi intera sezione Gestione Reparto per gli addetti
    var secGestRep = document.getElementById('sec-gestione-reparto');
    if(secGestRep) secGestRep.style.display = isCom ? 'block' : 'none';
    // Tasto invita collega: visibile solo se in un reparto
    var btnInvita = document.getElementById('btn-invita-collega');
    if(btnInvita) btnInvita.style.display = (u && u.reparto) ? 'inline-flex' : 'none';
    // Aggiorna orari preset (renderDash è chiamato dall'hook aggUI)
    if(typeof renderOrariPreset === 'function') renderOrariPreset();
    // Aggiorna stato reparto in impostazioni
    if(typeof aggiornaStatoReparto === 'function') aggiornaStatoReparto();

    // Sincronizza toggle tesserino e dino con le preferenze salvate
    var prefs = lsG('ct_prefs', {});
    var togTess = document.getElementById('tog-tesserino');
    if(togTess) togTess.checked = prefs.tesserino !== false; // default ON
    var tessSt = document.getElementById('tess-sticky');
    if(tessSt) tessSt.style.display = 'none'; // Task 6: tesserino rimosso dalla dashboard
    // Popola tesserino in Impostazioni > Profilo (Task 6)
    // Copia il contenuto e rimuove gli id per evitare duplicati nel DOM
    var tessImp = document.getElementById('tess-sticky-imp');
    var tessOrig = document.getElementById('tess-sticky');
    if(tessImp && tessOrig) {
      tessImp.innerHTML = tessOrig.innerHTML;
      // Rimuovi tutti gli id dalla copia per evitare duplicati
      tessImp.querySelectorAll('[id]').forEach(function(el){ el.removeAttribute('id'); });
    }
    var togDino = document.getElementById('tog-dino');
    if(togDino) togDino.checked = !!prefs.dino;
    var togSuoni = document.getElementById('tog-suoni');
    if(togSuoni) togSuoni.checked = prefs.suoni !== false; // default ON
    var togVibra = document.getElementById('tog-vibra');
    if(togVibra) togVibra.checked = prefs.vibra !== false; // default ON
    var togConfetti = document.getElementById('tog-confetti');
    if(togConfetti) togConfetti.checked = prefs.confetti !== false; // default ON
    var togSnooze = document.getElementById('tog-snooze');
    if(togSnooze) togSnooze.checked = prefs.snooze !== false; // default ON
    var togLam = document.getElementById('tog-lampeggiante');
    if(togLam) togLam.checked = prefs.lampeggiante !== false; // default ON
    // Comportamento tema
    _applicaComportamentoTema();

  }catch(e){
    console.warn("aggUI err", e);
  }
  // Salvadanaio straordinari: a fine mese chiede come destinare le ore
  if (typeof _salvadanaioPromptAutomatico === 'function') _salvadanaioPromptAutomatico();
}

// ---- §41 · NOVITÀ & FIX (foglio "What's New" iOS 27) ----
var _wnShown = false;
function renderWhatsNew(){
  var ch = CT_CHANGELOG || {};
  var ver = document.getElementById('wn-ver');
  if (ver) ver.textContent = 'v' + (ch.version || CT_APP_VERSION);
  var tit = document.getElementById('wn-title');
  if (tit) tit.textContent = ch.title || 'Novità in C-Turni';
  var dat = document.getElementById('wn-date');
  if (dat) dat.textContent = ch.date || '';
  var list = document.getElementById('wn-list');
  if (!list) return;
  list.innerHTML = (ch.items || []).map(function(it){
    var isFix = /fix/i.test(String(it.badge || ''));
    var badge = it.badge ? '<span class="wn-badge' + (isFix ? ' fix' : '') + '">' + ctEsc(it.badge) + '</span>' : '';
    return '<div class="wn-item">'
      + '<div class="wn-ico">' + (it.icon || '•') + '</div>'
      + '<div class="wn-txt">'
      +   '<div class="wn-item-title">' + ctEsc(it.title || '') + badge + '</div>'
      +   '<div class="wn-item-desc">' + ctEsc(it.desc || '') + '</div>'
      + '</div></div>';
  }).join('');
}
function apriWhatsNew(){
  renderWhatsNew();
  openM('m-whats-new');
}
function chiudiWhatsNew(){
  try { localStorage.setItem('ct_seen_version', CT_APP_VERSION); } catch(e){}
  closeM('m-whats-new');
}
function chiudiNovita(){ chiudiWhatsNew(); }   // compatibilità con il vecchio id

/* Mostra il foglio UNA SOLA VOLTA per versione, solo ad app già visibile. */
function _nfWhatsNewMaybe(){
  try {
    if (_wnShown) return;
    var ov = document.getElementById('auth-overlay');
    if (ov && ov.style.display !== 'none') return;              // login ancora aperto
    if (!lsG('ct_session', null) && !lsG('ct_me', null)) return; // utente non loggato
    var seen = null;
    try { seen = localStorage.getItem('ct_seen_version'); } catch(e){}
    if (seen === CT_APP_VERSION) return;
    if (typeof _nfModaleAperto === 'function' && _nfModaleAperto()) {
      setTimeout(_nfWhatsNewMaybe, 3000);
      return;
    }
    _wnShown = true;
    renderWhatsNew();
    openM('m-whats-new');
  } catch(e){ console.warn('whatsnew:', e && e.message); }
}

// ---- SALVA PROFILO (vecchia versione rimossa — usa quella sotto) ----
// BUG FIX: questa funzione era duplicata e usava 'pf-foto' (inesistente).
// La versione corretta è definita più avanti e usa 'pf-ava-file'.

// ---- CAMBIO PASSWORD ----
function cambiaPassword(){
  var u=lsG("ct_me",null);if(!u)return;
  var old=document.getElementById("pw-old").value;
  var nw=document.getElementById("pw-new").value;
  var nw2=document.getElementById("pw-new2").value;
  var errEl=document.getElementById("pw-err");
  var okEl=document.getElementById("pw-ok");
  errEl.classList.remove("on");okEl.classList.remove("on");
  if(!old||!nw||!nw2){errEl.textContent="Compila tutti i campi";errEl.classList.add("on");return;}
  if(old!==u.pw){errEl.textContent="Password attuale errata";errEl.classList.add("on");return;}
  if(nw.length<4){errEl.textContent="La nuova password deve avere almeno 4 caratteri";errEl.classList.add("on");return;}
  if(nw!==nw2){errEl.textContent="Le nuove password non coincidono";errEl.classList.add("on");return;}
  u.pw=nw;
  lsS("ct_me",u);
  var U=lsG("ct_u",[]);
  for(var i=0;i<U.length;i++){if(U[i].id===u.id){U[i].pw=nw;break;}}
  lsS("ct_u",U);
  document.getElementById("pw-old").value="";
  document.getElementById("pw-new").value="";
  document.getElementById("pw-new2").value="";
  okEl.classList.add("on");
  setTimeout(function(){okEl.classList.remove("on");},3000);
  // Aggiorna anche Firebase Auth se disponibile
  try {
    var _fbAuth = window._fbAuth;
    if(_fbAuth && _fbAuth.currentUser && typeof _fbAuth.currentUser.updatePassword === "function"){
      _fbAuth.currentUser.updatePassword(nw).catch(function(e){
        console.warn("Firebase updatePassword:", e.message);
      });
    } else if(window._fbUpdatePassword && _fbAuth && _fbAuth.currentUser){
      window._fbUpdatePassword(_fbAuth.currentUser, nw).catch(function(e){
        console.warn("Firebase updatePassword:", e.message);
      });
    }
  } catch(e){ console.warn("Firebase pw update skip:", e); }
  toast("Password aggiornata","ok");
}

// ---- STATS ----
function stats(){
  var T=lsG("ct_t",[]),P=ctDedupPersone(lsG("ct_p",[]));
  var sp=document.getElementById("st-p"); if(sp) sp.textContent=P.length;
  var st=document.getElementById("st-t"); if(st) st.textContent=T.length;
  var n=0,f=0;
  for(var i=0;i<T.length;i++){
    if(T[i].tipo==="notte")n++;
    if(T[i].tipo==="ferie"||T[i].tipo==="licenza")f++;
  }
  var sn=document.getElementById("st-n"); if(sn) sn.textContent=n;
  var sf=document.getElementById("st-f"); if(sf) sf.textContent=f;
}

// ---- RENDER TABELLE ----
function renderOggi(){
  var oggi=_oggi();
  var T=lsG("ct_t",[]).filter(function(t){return t.data===oggi;});
  var tb=document.getElementById("tb-oggi");
  if(!tb) return;   /* §38 — la tabella è stata rimossa dalla Dashboard iOS 27 */
  if(!T.length){tb.innerHTML="<tr><td colspan=\"4\" class=\"empty\">Nessun turno oggi</td></tr>";return;}
  var P=lsG("ct_p",[]);
  tb.innerHTML=T.map(function(t){
    var p=P.find(function(x){return x.id===t.pid;});
    var gn=(p&&GR[p.grado])?GR[p.grado].nome:(p?p.grado:"");
    return "<tr><td><strong>"+t.pnome+"</strong></td><td style=\"font-size:11px\">"+gn+"</td>"+
      "<td>"+tbdg(t.tipo,t.codice)+"</td><td style=\"font-size:11px\">"+t.orario+"</td></tr>";
  }).join("");
}
function renderTurni(){
  var tb=document.getElementById("tb-turni");
  var arr=lsG("ct_t",[]).slice().sort(function(a,b){return b.data.localeCompare(a.data);});
  if(!arr.length){tb.innerHTML="<tr><td colspan=\"7\" class=\"empty\">Nessun turno inserito</td></tr>";return;}
  var P=lsG("ct_p",[]);
  var me=lsG("ct_me",null);
  var meRuolo = me ? (me.ruolo||'addetto') : 'addetto';
  var fbUsers=lsG('ct_users',[]);
  tb.innerHTML=arr.map(function(t){
    var p=P.find(function(x){return x.id===t.pid;});
    var grado=p&&p.grado?'<span style="font-size:10px;color:var(--txt2)">'+p.grado+'</span>':'';
    return "<tr class=\"t-"+t.tipo+"\"><td><strong>"+t.pnome+"</strong><br>"+grado+"</td><td>"+fmtD(t.data)+"</td>"+
      "<td>"+tbdg(t.tipo,t.codice)+"</td><td style=\"font-size:11px\">"+t.orario+"</td>"+
      "<td style=\"font-size:11px;color:var(--txt2)\">"+(t.codice||"")+"</td>"+
      "<td><button class=\"btn btn-d btn-xs\" onclick=\"delT("+t.id+")\">"+"🗑</button></td></tr>";
  }).join("");
}
// Bollino verificato/placeholder accanto al nome
// Un profilo è "verificato" se: ha uid proprio, oppure è l'utente loggato (ct_my_pid), oppure esiste in ct_u con stesso nome
function _badgeP(p){
  if(!p) return '';
  // Ha uid diretto ? verificato
  if(p.uid) return '<span class="badge-verificato" title="Registrato su C-Turni">✓</span>';
  // È l'utente loggato (match per pid salvato)
  var myPid = localStorage.getItem('ct_my_pid');
  if(myPid && String(p.id) === String(myPid)){
    return '<span class="badge-verificato" title="Registrato su C-Turni">✓</span>';
  }
  // Cerca in ct_u per nome — match robusto case-insensitive
  var U = lsG('ct_u', []);
  var pn = (p.nome||'').toLowerCase().trim();
  // Normalizza: rimuove spazi multipli
  pn = pn.replace(/\s+/g,' ');
  var found = U.some(function(u){
    var c = (u.cognome||'').toLowerCase().trim();
    var n = (u.nome||'').toLowerCase().trim();
    // Tutte le combinazioni possibili
    var varianti = [
      (c+' '+n).replace(/\s+/g,' ').trim(),
      (n+' '+c).replace(/\s+/g,' ').trim(),
      c, n
    ].filter(function(v){ return v.length > 1; });
    return varianti.some(function(v){ return v === pn; });
  });
  if(found) return '<span class="badge-verificato" title="Registrato su C-Turni">✓</span>';
  // È un placeholder senza uid ? non registrato
  if(p.placeholder) return '<span class="badge-placeholder" title="Non ancora registrato su C-Turni">◯</span>';
  // Profilo importato senza corrispondenza ? non registrato
  return '<span class="badge-placeholder" title="Non ancora registrato su C-Turni">◯</span>';
}

// Sincronizza ct_my_pid: se l'utente è loggato ma ct_my_pid non è impostato,
// cerca in ct_p un profilo con nome corrispondente a ct_me
function _syncMyPid(){
  try {
    var myPid = localStorage.getItem('ct_my_pid');
    var me = lsG('ct_me', null);
    if(!me) return;
    var uid = me.uid || me.id;
    // Se ct_my_pid è già impostato, verifica che esista ancora in ct_p
    var P = lsG('ct_p', []);
    if(myPid){
      // Auto-riparazione: se ho un uid Firebase, il pid salvato DEVE corrispondere
      // alla mia persona. Altrimenti (es. omonimia) lo correggo.
      var byUidSelf = me.uid ? P.find(function(p){ return p.uid && p.uid === me.uid; }) : null;
      if(byUidSelf && String(byUidSelf.id) !== String(myPid)){
        localStorage.setItem('ct_my_pid', String(byUidSelf.id));
        return;
      }
      var exists = P.some(function(p){ return String(p.id) === String(myPid); });
      if(exists) return; // già ok
    }
    // Cerca per uid diretto
    var byUid = P.find(function(p){ return p.uid && (p.uid === uid || p.uid === me.uid); });
    if(byUid){ localStorage.setItem('ct_my_pid', String(byUid.id)); return; }
    // ANTI-OMONIMIA: il pid si deduce dal nome SOLO se il nome completo
    // identifica una sola persona del reparto e non esiste un omonimo di nome.
    if(_nomeAmbigui(me)) return;
    // Cerca per nome+cognome (match robusto)
    var n = (me.nome||'').toLowerCase().trim();
    var c = (me.cognome||'').toLowerCase().trim();
    // Solo nome completo (cognome+nome o nome+cognome): MAI il solo nome/cognome,
    // altrimenti con un omonimo sul nome si aggancia la persona sbagliata.
    var varianti = (n && c ? [
      (c+' '+n).replace(/\s+/g,' ').trim(),
      (n+' '+c).replace(/\s+/g,' ').trim()
    ] : []).filter(function(v){ return v.length > 1; });
    var byNome = P.find(function(p){
      var pn = (p.nome||'').toLowerCase().trim().replace(/\s+/g,' ');
      return varianti.some(function(v){ return v === pn || pn === v; });
    });
    if(byNome){ localStorage.setItem('ct_my_pid', String(byNome.id)); }
  } catch(e){ console.warn('_syncMyPid:', e); }
}

function renderPers(){
  _syncMyPid();
  var tb=document.getElementById("tb-pers");
  var _rawPersonale=lsG("ct_p",[]),P=ctDedupPersone(_rawPersonale);
  if(P.length!==_rawPersonale.length)lsS('ct_p',P);
  // Filtra voci legenda o placeholder (non utenti reali)
  P = P.filter(function(p){
    if(!p.nome) return false;
    var n = (p.nome||"").toLowerCase();
    if(n.indexOf("legenda")===0 || n.indexOf("persona")===0) return false;
    if(p.tipo==="legenda") return false;
    return true;
  });

  // Deduplicazione ct_p per nome normalizzato (rimuove cloni creati da assegnazione turni)
  // Gestisce anche il caso cognome+nome vs nome+cognome
  var _normN = function(s){ return (s||'').toLowerCase().replace(/\s+/g,' ').trim(); };
  var _seenNomi = {};
  P = P.filter(function(p){
    var k = _normN(p.nome);
    if(!k) return true;
    // Genera variante invertita
    var parti = k.split(' ');
    var kInv = parti.length >= 2 ? parti.slice(1).join(' ')+' '+parti[0] : k;
    // Controlla entrambe le varianti
    var existKey = _seenNomi[k] ? k : (_seenNomi[kInv] ? kInv : null);
    if(existKey) {
      var ref = _seenNomi[existKey];
      if(p.uid && !ref.uid) ref.uid = p.uid;
      if(p.ava && !ref.ava) ref.ava = p.ava;
      if(p.licenzePool && p.licenzePool.length && (!ref.licenzePool || !ref.licenzePool.length)) ref.licenzePool = p.licenzePool;
      return false;
    }
    _seenNomi[k] = p;
    if(kInv !== k) _seenNomi[kInv] = p;
    return true;
  });

  // Aggiungi utenti Firebase approvati che non sono già in ct_p
  var me = lsG('ct_me', null);
  var myRep = (me && me.reparto) ? me.reparto.toLowerCase() : '';
  var fbUsers = lsG('ct_users', []);
  fbUsers.forEach(function(u){
    if(!u.uid || !u.nome) return;
    if(u.stato === 'pending' || u.stato === 'rejected') return;
    var uRep = (u.reparto||'').toLowerCase();
    if(myRep && uRep !== myRep) return;
    // Controlla se già presente per uid O per nome normalizzato
    var nomeCompleto = _normN((u.cognome||'') + ' ' + (u.nome||''));
    var nomeInv = _normN((u.nome||'') + ' ' + (u.cognome||''));
    var exists = P.some(function(p){
      return p.uid === u.uid
        || _normN(p.nome) === nomeCompleto
        || _normN(p.nome) === nomeInv;
    });
    if(!exists){
      P.push({
        id: u.id || u.uid,
        nome: ((u.cognome||'') + ' ' + (u.nome||'')).trim() || u.nome,
        grado: u.grado || '',
        reparto: u.reparto || '',
        uid: u.uid,
        ava: u.ava || '',
        ferieRes: u.ferieRes || u.ferie || 30,
        _fromFirebase: true
      });
    } else {
      // Aggiorna foto e dati da Firebase anche se già presente in ct_p
      for(var _pi=0;_pi<P.length;_pi++){
        if(P[_pi].uid===u.uid || _normN(P[_pi].nome)===nomeCompleto || _normN(P[_pi].nome)===nomeInv){
          if(u.ava && u.ava.startsWith('https')) P[_pi].ava=u.ava;
          if(u.grado) P[_pi].grado=u.grado;
          if(!P[_pi].uid && u.uid) P[_pi].uid=u.uid;
          break;
        }
      }
    }
  });
  if(!P.length){tb.innerHTML="<tr><td colspan=\"7\" class=\"empty\">Nessuna persona inserita</td></tr>";return;}
  var T=lsG("ct_t",[]);
  tb.innerHTML=P.map(function(p){
    var g=GR[p.grado]||{nome:p.grado};
    var tc=T.filter(function(t){return t.pid===p.id;}).length;
    var gradoSrc=_getGradeImgSrc(p.grado);
    var si=gradoSrc?"<img src=\""+gradoSrc+"\" style=\"width:50px;height:30px;object-fit:contain\">":"";
    var fr=(p.ferieRes!==undefined?p.ferieRes:30);
    var frC=fr>10?"var(--teal)":fr>0?"var(--gold)":"var(--red)";
    var _isVerif = p.uid || String(p.id) === String(localStorage.getItem('ct_my_pid'));
    var statoLabel = _isVerif
      ? '<span class="sb ok">Attivo</span>'
      : '<span class="sb" style="background:rgba(255,159,67,.15);color:var(--orange)">◯ Non registrato</span>';
    var delBtn = p._fromFirebase ? '' : "<button class=\"btn btn-d btn-xs\" onclick='delP("+JSON.stringify(String(p.id))+")'>🗑</button>";
    return "<tr><td><strong>"+ctEsc(p.nome)+"</strong>"+_badgeP(p)+"</td><td style=\"font-size:11px\">"+ctEsc(g.nome)+"</td>"+
      "<td>"+si+"</td><td style=\"font-size:11px\">"+(p.reparto||"")+"</td>"+
      "<td>"+statoLabel+"</td><td>"+tc+"</td>"+
      "<td style=\"font-weight:800;color:"+frC+"\">"+fr+"</td>"+
      "<td>"+delBtn+"</td></tr>";
  }).join("");
}

// ---- CRUD ----
function salvaPersona(){
  var n=document.getElementById("mp-nome").value.trim();
  var g=document.getElementById("mp-grado").value;
  var r=(document.getElementById("mp-rep")||{value:''}).value.trim();
  if(!n){toast("Inserisci il nome","err");return;}
  if(!g){toast("Seleziona il grado","err");return;}
  var P=lsG("ct_p",[]);
  P.push({id:Date.now(),nome:n,grado:g,reparto:r||'',ferieRes:30});
  lsS("ct_p",P);
  if(window.FirebaseModule)window.FirebaseModule.savePersona();
  renderPers();aggSel();stats();closeM("m-persona");
  document.getElementById("mp-nome").value="";
  document.getElementById("mp-grado").value="";
  var lblGrado=document.getElementById("lbl-mp-grado");
  if(lblGrado)lblGrado.textContent="Seleziona grado...";
  if(document.getElementById("mp-rep"))document.getElementById("mp-rep").value="";
  _playUiSound('save'); haptic('success');
  toast("Persona aggiunta","ok");
}
function salvaTurno(_forza){
  // Controllo ruolo: solo comandante, vice o l'utente stesso può salvare turni
  var _me = lsG('ct_me', null);
  var _isCom = _me && (_me.ruolo === 'comandante' || _me.ruolo === 'vice' || _me.ruolo === 'superadmin' || _me.id === 1);
  var _myPidCheck = parseInt(localStorage.getItem('ct_my_pid')||'0');
  function _turnoIsMio(pp){
    return (_myPidCheck && parseInt(pp) === _myPidCheck)
        || (_me && parseInt(pp) === parseInt(_me.id))
        || (_me && _me.uid && String(pp) === String(_me.uid));
  }
  // Persone: multi-selezione (più colleghi) o campo singolo legacy
  var _pSel=document.getElementById("mt-pers-sel");
  if(_pSel&&_pSel.value)document.getElementById("mt-pers").value=_pSel.value;
  var _pids=[];
  if(window._turnoPersMulti && window._turnoPersMulti.length){
    window._turnoPersMulti.forEach(function(x){
      var _v=String(x.id==null?'':x.id);
      if(_v && _pids.indexOf(_v) === -1) _pids.push(_v);
    });
  } else {
    var _pidSingle=String((document.getElementById("mt-pers")||{}).value||'');
    if(_pidSingle) _pids.push(_pidSingle);
  }
  var dt=document.getElementById("mt-data").value;
  var tp=document.getElementById("mt-tipo").value;
  if(!_pids.length){toast("Seleziona una persona","err");return;}
  if(!dt){toast("Seleziona la data","err");return;}
  if(!tp){toast("Seleziona il tipo di turno","err");return;}
  // Permessi: senza ruolo di comando si possono gestire solo i propri turni
  if(!_isCom){
    var _pidsNegati=_pids.filter(function(pp){ return !_turnoIsMio(pp); });
    if(_pidsNegati.length){ toast("Puoi modificare solo i tuoi turni personali","err"); return; }
  }
  // Giorni: singolo oppure periodo Dal/Al con filtro sui giorni della settimana
  var _eid=document.getElementById("mt-edit-id");
  var _eidV=(_eid&&_eid.value)?parseInt(_eid.value):0;
  var _date=[];
  if(window._multiGiorni && !_eidV){
    var _al=(document.getElementById("mt-data-fine")||{}).value||'';
    if(!_al){ toast("Seleziona la data di fine periodo","err"); return; }
    _date=_rangeDate(dt,_al,(document.getElementById("mt-step")||{}).value);
    if(!_date.length){ toast("Periodo non valido o nessun giorno selezionato","err"); return; }
  } else {
    _date=[dt];
  }
  var _totRichiesto = _pids.length * _date.length;
  if(!_eidV && _totRichiesto > _TURNI_MULTI_MAX){
    toast('Puoi inserire al massimo '+_TURNI_MULTI_MAX+' turni per volta. Riduci colleghi o giorni.', 'err');
    return;
  }
  var _customCodice = null;
  // §42 — la sigla può arrivare con il prefisso tecnico `custom_`: la si pulisce
  // SEMPRE e si ricava il tipo 'custom' dalla definizione in ct_turni_custom.
  var _codRawIn = String((document.getElementById('mt-turno-codice')||{}).value || '');
  var _codPulIn = _nfCodPulito(_codRawIn);
  var _tcDefIn  = _codPulIn ? _tcFindByCodice(_codPulIn) : null;
  if(_tcDefIn){ _customCodice = _tcDefIn.codice; tp = 'custom'; }
  else if(/^custom/i.test(String(tp||'')) && _codPulIn){ _customCodice = _codPulIn; tp = 'custom'; }
  // §42 — Caserma / collega esterno (solo per turni consorziati)
  var _caserma  = String((document.getElementById('mt-cons-caserma')||{}).value || '').trim();
  var _collCons = String((document.getElementById('mt-cons-collega')||{}).value || '').trim();
  var P=lsG("ct_p",[]);
  var OR={mattina:"06:00-14:00",pomeriggio:"14:00-22:00",notte:"22:00-06:00",
    riposo:"Riposo",ferie:"Ferie",licenza:"Licenza",studio:"Permesso studio",recupero:"Recupero",permesso:"Permesso",corso:"Corso"};
  var _oraIn=document.getElementById("mt-ora-in"),_oraFi=document.getElementById("mt-ora-fi");
  var _orario=(_oraIn&&_oraIn.value&&_oraFi&&_oraFi.value)?(_oraIn.value+"-"+_oraFi.value):(OR[tp]||tp);
  var T=lsG("ct_t",[]);
  var _codEl=document.getElementById("mt-turno-codice");
  var _cod=_nfCodPulito(_codEl && _codEl.value ? _codEl.value : '') || null;
  var _catEv = _TIPI_PERSONALE.indexOf(tp) !== -1 ? 'personale' : 'servizio';
  var _note=(document.getElementById("mt-note")||{}).value||"";
  var _turnoSostituito=null;
  if(_eidV){
    _turnoSostituito=T.find(function(x){return x.id===_eidV;})||null;
    T=T.filter(function(x){return x.id!==_eidV;});
    if(_turnoSostituito) restituisciMovimentiTurno(_turnoSostituito);
  }
  /* §42 — Conflitti (stesso collega + stesso giorno): chiedi conferma pulita e,
     se accettata, SOSTITUISCI il turno esistente restituendone i movimenti. */
  if(!_eidV){
    var _conf = [];
    _date.forEach(function(ds){
      _pids.forEach(function(pp){
        T.forEach(function(x){
          if(x && String(x.pid)===String(pp) && x.data===ds) _conf.push({ pp:String(pp), ds:ds, t:x });
        });
      });
    });
    if(_conf.length && !_forza){
      ctConfirm('Ci sono già <strong>' + _conf.length + '</strong> turni in quei giorni per i colleghi selezionati.<br>Sostituirli con il nuovo turno?',
        { title:'Sovrascrivere?', ico:'⚠️', ok:'Sostituisci' }).then(function(ok){
          if(ok) salvaTurno(true);
        });
      return;
    }
    if(_conf.length && _forza){
      _conf.forEach(function(c){
        try { restituisciMovimentiTurno(c.t); } catch(e){}
        try { rimuoviRecuperoMaturatoTurno(c.t); } catch(e){}
      });
      T = T.filter(function(x){
        return !_conf.some(function(c){ return String(c.t.id) === String(x.id); });
      });
    }
  }
  var _persone={};
  _pids.forEach(function(pp){
    var _p=P.find(function(x){ return String(x.id) === String(pp); });
    if(_p) _persone[pp]=_p;
  });
  // Prodotto colleghi x giorni: un turno per ogni combinazione
  var _base=Date.now(), _seq=0, _creati=[], _dupl=0, _bloccati=0, _studioErrore='';
  _pids.forEach(function(pp){
    var _p=_persone[pp];
    if(!_p) return;
    // Il pid resta numerico quando possibile (come nel turno singolo)
    var _pn=parseInt(pp,10);
    if(isNaN(_pn)) _pn=_p.id;
    _date.forEach(function(ds){
      // Salta i turni già presenti (stessa persona, data e tipo)
      var _esiste = !_eidV && (T.some(function(x){ return String(x.pid)===String(pp) && x.data===ds && x.tipo===tp; })
                   || _creati.some(function(x){ return String(x.pid)===String(pp) && x.data===ds && x.tipo===tp; }));
      if(_esiste){ _dupl++; return; }
      var _nt={id:_base+(_seq++),pid:_pn,pnome:_p.nome,data:ds,tipo:tp,
        orario:_orario,note:_note,codice:_customCodice||_cod,categoria_evento:_catEv};
      /* §42 — flag lavorativo esplicito (custom: dalla definizione) */
      var _tcDef = _customCodice ? _tcFindByCodice(_customCodice) : null;
      if(tp === 'custom') _nt.lavorativo = (_tcDef && _tcDef.lavorativo === false) ? false : true;
      else _nt.lavorativo = _turnoLavorativo({ tipo: tp, codice: _nt.codice });
      /* §42 — dati facoltativi del turno consorziato */
      if(_nfConsorziata(_nt)){
        if(_caserma)  _nt.consorziataCaserma  = _caserma;
        if(_collCons) _nt.consorziataCollega = _collCons;
      }
      if(_me && _me.uid && _studioIsMyPid(pp,_me)) _nt.ownerUid = _me.uid;
      if(tp==='studio' && _studioIsMyPid(pp,_me)){
        var _studioAnno=parseInt(ds.slice(0,4),10), _studioCheck=getPermessoStudioSummary(_studioAnno,T.concat(_creati).concat([_nt]));
        if(!_studioCheck.monte){ _studioErrore='Prima attiva le 150 ore di permesso studio nelle Impostazioni'; return; }
        if(_studioCheck.eccedenza>0){ _studioErrore='Ore permesso studio insufficienti: restano '+getPermessoStudioSummary(_studioAnno,T.concat(_creati)).rimanenti+' h'; return; }
      }
      if(!applicaMovimentiTurno(_nt)){ _bloccati++; return; }
      _creati.push(_nt);
    });
  });
  if(!_creati.length){
    // Ripristina l'eventuale turno che era in modifica
    if(_turnoSostituito){
      T.push(_turnoSostituito);
      applicaMovimentiTurno(_turnoSostituito);
      lsS("ct_t",T);
      if(window.FirebaseModule)window.FirebaseModule.saveTurni(T);
    }
    if(_studioErrore) toast(_studioErrore,"err");
    else if(_dupl) toast("Turno già presente: nessuna modifica","err");
    else if(_bloccati) toast("Ferie/recupero/937 non disponibili: nessun turno salvato","err");
    else toast("Nessun turno creato","err");
    return;
  }
  _creati.forEach(function(_nt){ T.push(_nt); });
  if(_eid)_eid.value="";
  lsS("ct_t",T);
  if(window.FirebaseModule)window.FirebaseModule.saveTurni(T);
  renderTurni();renderOggi();stats();aggiornaWidget();renderPermessiStudio();
  if(typeof renderCal === 'function') renderCal();
  closeM("m-turno");
  closeM("m-giorno");
  // Riapri la vista del giorno SOLO per un singolo turno aggiunto dal calendario
  if(_creati.length === 1 && window._turnoFromCalendar) {
    window._turnoFromCalendar = false;
    if(typeof apriSheetGiorno === 'function') {
      var sgData = document.getElementById('sg-data');
      if(sgData) sgData.value = _creati[0].data;
      mostraGiorno(_creati[0].data);
    }
  }
  window._turnoFromCalendar = false;
  _creati.forEach(function(_nt){ checkFestivoTurno(_nt); });
  if(_creati.length === 1){
    notificaTurno(_creati[0].pnome,_creati[0].tipo,_creati[0].data);
  } else {
    var _setP={},_setD={};
    _creati.forEach(function(_nt){ _setP[_nt.pid]=1; _setD[_nt.data]=1; });
    aggiungiNotifica("turni","Turni assegnati",_creati.length+" turni ("+Object.keys(_setP).length+" colleghi, "+Object.keys(_setD).length+" giorni)","📅","var(--blue)");
  }
  // Reschedula notifiche pre-turno con il nuovo turno aggiunto
  setTimeout(function(){
    if(typeof schedulaPreTurniFirebase === 'function') schedulaPreTurniFirebase();
  }, 1500);
  document.getElementById("mt-tipo").value="";document.getElementById("mt-note").value="";
  var _ri=document.getElementById("mt-ora-in"),_rf=document.getElementById("mt-ora-fi");
  if(_ri)_ri.value="";if(_rf)_rf.value="";
  var _rc=document.getElementById("mt-turno-codice");if(_rc)_rc.value="";
  document.querySelectorAll(".btn-turno-r").forEach(function(b){b.classList.remove("sel");});
  // Reset label bottoni
  var lblOraIn=document.getElementById("mt-ora-in-btn-lbl"); if(lblOraIn){lblOraIn.textContent="Inizio";lblOraIn.style.color="var(--txt2)";}
  var lblOraFi=document.getElementById("mt-ora-fi-btn-lbl"); if(lblOraFi){lblOraFi.textContent="Fine";lblOraFi.style.color="var(--txt2)";}
  var lblPers=document.getElementById("mt-pers-btn-lbl"); if(lblPers){lblPers.textContent="Scegli collega...";lblPers.style.color="var(--txt2)";}
  var lblData=document.getElementById("mt-data-btn-lbl"); if(lblData){lblData.textContent="Seleziona data...";lblData.style.color="var(--txt2)";}
  var persH=document.getElementById("mt-pers"); if(persH)persH.value="";
  if(typeof _resetTurniMulti === "function") _resetTurniMulti();
  _playUiSound('save'); haptic('success');
  var _msgOut = _creati.length === 1 ? "Turno salvato" : (_creati.length + " turni salvati");
  if(_dupl) _msgOut += " \u00b7 " + _dupl + " gi\u00e0 presenti";
  if(_bloccati) _msgOut += " \u00b7 " + _bloccati + " non salvati";
  toast(_msgOut,"ok");
  /* Â§37 â€” ore permessi studio sempre allineate dopo il salvataggio */
  try { if(typeof renderPermessiStudio==="function") renderPermessiStudio(); } catch(e){}
}
function delP(id){
  ctConfirm('Eliminare questa persona e tutti i suoi turni?', {title:'Elimina Persona', ico:'⚠️', ok:'Elimina', danger:true}).then(function(ok){
    if(!ok) return;
    lsG("ct_t",[]).filter(function(t){return String(t.pid)===String(id);}).forEach(function(t){restituisciMovimentiTurno(t);rimuoviRecuperoMaturatoTurno(t);});
    lsS("ct_p",lsG("ct_p",[]).filter(function(p){return String(p.id)!==String(id);}));
    lsS("ct_t",lsG("ct_t",[]).filter(function(t){return String(t.pid)!==String(id);}));
    if(window.FirebaseModule&&window.FirebaseModule.deletePersona)window.FirebaseModule.deletePersona(id).catch(function(e){console.warn('deletePersona:',e.message);});
    renderPers();renderTurni();renderOggi();stats();aggSel();
    _playUiSound('delete'); haptic('warning');
    toast("Eliminato","ok");
  });
}
function delT(id){
  var _me = lsG('ct_me', null);
  var _myPid = parseInt(localStorage.getItem('ct_my_pid')||'0');
  var _isCom = _me && (_me.ruolo === 'comandante' || _me.ruolo === 'vice' || _me.id === 1);
  if(!_isCom) {
    var _turno = lsG('ct_t',[]).find(function(t){ return t.id===id; });
    if(_turno && _turno.pid !== _myPid) {
      toast("Puoi eliminare solo i tuoi turni","err");
      return;
    }
  }
  ctConfirm('Eliminare questo turno?', {title:'Elimina Turno', ico:'⚠️', ok:'Elimina', danger:true}).then(function(ok){
    if(!ok) return;
    var _all=lsG("ct_t",[]),_deleted=_all.find(function(t){return String(t.id)===String(id);});
    if(_deleted){restituisciMovimentiTurno(_deleted);rimuoviRecuperoMaturatoTurno(_deleted);}
    lsS("ct_t",_all.filter(function(t){return String(t.id)!==String(id);}));
    if(window.FirebaseModule) window.FirebaseModule.deleteTurno(id);
    renderTurni();renderOggi();stats();renderPermessiStudio();
    _playUiSound('delete'); haptic('warning');
    toast("Eliminato","ok");
  });
}
function aggSel(){
  var P=lsG("ct_p",[]);
  var me = lsG('ct_me', null);
  var myRep = (me && me.reparto) ? me.reparto.toLowerCase() : '';
  // Aggiungi utenti Firebase non presenti in ct_p
  var fbUsers = lsG('ct_users', []);
  fbUsers.forEach(function(u){
    if(!u.uid || !u.nome) return;
    if(u.stato === 'pending' || u.stato === 'rejected') return;
    if(myRep && u.reparto && u.reparto.toLowerCase() !== myRep) return;
    var exists = P.some(function(p){ return p.uid === u.uid; });
    if(!exists){
      P.push({ id: u.id || u.uid, nome: ((u.cognome||'') + ' ' + (u.nome||'')).trim() || u.nome, grado: u.grado || '', reparto: u.reparto || '', uid: u.uid, ava: u.ava || '', _fromFirebase: true });
    }
  });
  // Collega placeholder Excel e Firebase, poi assicura presenza utente
  if(me && me.nome) {
    if(me.uid) _collegaPlaceholder(me.nome, me.cognome||'', me.uid, me.reparto||'');
    _syncMyPid();
    var myPid2 = parseInt(localStorage.getItem('ct_my_pid')||'0');
    P = lsG('ct_p', []);
    // Re-aggiungi utenti Firebase dopo il collegamento
    fbUsers.forEach(function(u){
      if(!u.uid || !u.nome) return;
      if(u.stato === 'pending' || u.stato === 'rejected') return;
      if(myRep && u.reparto && u.reparto.toLowerCase() !== myRep) return;
      var exists = P.some(function(p){ return p.uid === u.uid; });
      if(!exists){
        P.push({ id: u.id || u.uid, nome: ((u.cognome||'') + ' ' + (u.nome||'')).trim() || u.nome, grado: u.grado || '', reparto: u.reparto || '', uid: u.uid, ava: u.ava || '', _fromFirebase: true });
      }
    });
    var meInLista = P.some(function(p){
      return (myPid2 && p.id === myPid2) || p.id === me.id || (me.uid && p.uid === me.uid);
    });
    if(!meInLista) {
      var nuovoMe = { id: myPid2 || me.id || Date.now(), nome: ((me.cognome||'') + ' ' + (me.nome||'')).trim() || me.nome, grado: me.grado || '', reparto: me.reparto || '', uid: me.uid || '', ava: me.ava || '', ferieRes: 30, _isMe: true };
      var Ppers = lsG('ct_p', []);
      Ppers.push(nuovoMe);
      lsS('ct_p', Ppers);
      localStorage.setItem('ct_my_pid', String(nuovoMe.id));
      if(window.FirebaseModule) window.FirebaseModule.savePersona().catch(function(){});
      P.unshift(nuovoMe);
    } else {
      P = P.map(function(p){
        if((myPid2 && p.id === myPid2) || p.id === me.id || (me.uid && p.uid === me.uid)) return Object.assign({}, p, {_isMe: true});
        return p;
      });
    }
  }
  var listEl=document.getElementById("pers-picker-list");
  if(!listEl)return;
  // Deduplicazione finale prima di renderizzare
  var vistiAgg = {};
  P = P.filter(function(p){
    var key = p.uid || (p.nome||'').toLowerCase().trim();
    if(vistiAgg[key]) return false;
    vistiAgg[key] = true;
    return true;
  });
  listEl.innerHTML=P.map(function(p){
    var gn=GR[p.grado]?GR[p.grado].nome:p.grado;
    var gradoSrc = _getGradeImgSrc(p.grado);
    var isMeLabel = p._isMe ? ' <span style="font-size:10px;background:rgba(91,159,255,.2);color:var(--blue);border-radius:8px;padding:1px 6px">Tu</span>' : '';
    return '<div class="pers-card" data-pid="'+p.id+'" onclick="selezionaPersona(\''+p.id+'\',\''+p.nome.replace(/'/g,"\\'")+'\',this)" style="padding:14px 16px;border-bottom:1px solid var(--border);display:flex;gap:12px;align-items:center;cursor:pointer;transition:background .2s">'+
      (gradoSrc?'<img src="'+gradoSrc+'" alt="'+(p.grado||'')+'" style="height:32px;width:50px;object-fit:contain;flex-shrink:0;border-radius:3px">':'<div style="width:50px;height:32px;display:flex;align-items:center;justify-content:center;font-size:22px">👤</div>')+
      '<div style="flex:1;min-width:0"><div style="font-weight:700;color:var(--txt);font-size:14px">'+ctEsc(p.nome)+isMeLabel+_badgeP(p)+'</div><div style="font-size:12px;color:var(--txt2)">'+ctEsc(gn)+'</div></div>'+
      '<span class="pers-chk" style="display:none">✓</span>'+
    '</div>';
  }).join("");
  if(typeof _persPickSyncUI === 'function') _persPickSyncUI();
}

// ---- CALENDARIO ----
var cMO=new Date().getMonth(),cYR=new Date().getFullYear();
var _calSel=null; // giorno selezionato (YYYY-MM-DD) — evidenzia .cal-cell.sel
function _calSyncSel(){
  var wrap=document.getElementById('cal-wrap');
  if(!wrap) return;
  wrap.querySelectorAll('.cal-cell').forEach(function(c){
    var oc=c.getAttribute('onclick')||'';
    c.classList.toggle('sel', !!_calSel && oc.indexOf("'"+_calSel+"'")!==-1);
  });
}
// Rete di sicurezza: un singolo turno malformato non deve più bloccare
// l'intero calendario (e con esso la navigazione tra i mesi).
function renderCal(){
  try { _renderCalInterno(); }
  catch(e){ console.warn('renderCal:', e && e.message); }
}
/* ══ §27 · CALENDARIO iOS 27 — segmented views + pannello giorno ════════ */
var _calView = 'mese';   // 'mese' | 'settimana' | 'elenco'

/* §29 — Selezione giorno INTEGRATA: aggiorna griglia + pannello sotto,
   senza aprire il bottom sheet flottante (comportamento Calendario iOS). */
function calSelGiorno(ds){
  if(!ds) return;
  var p = String(ds).split('-');
  var y = parseInt(p[0], 10), m = parseInt(p[1], 10);
  if(!isNaN(y)) cYR = y;
  if(!isNaN(m)) cMO = m - 1;
  _calSel = ds;
  renderCal();
  setTimeout(function(){
    var det = document.querySelector('.cal-detail');
    if(det && det.scrollIntoView){ try { det.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch(e){} }
  }, 60);
  if(navigator.vibrate) navigator.vibrate(6);
}

function _calSetView(v){
  _calView = (v === 'settimana' || v === 'elenco') ? v : 'mese';
  renderCal();
  if(navigator.vibrate) navigator.vibrate(6);
}
function calOggi(){
  var n = new Date();
  cYR = n.getFullYear(); cMO = n.getMonth();
  _calSel = n.getFullYear() + '-' + pad(n.getMonth()+1) + '-' + pad(n.getDate());
  renderCal();
  if(navigator.vibrate) navigator.vibrate(6);
}
/* ══ §45 · FILTRO VISUALIZZAZIONE CALENDARIO + STRAORDINARI ═══════════ */
var _calFiltro = { mode: 'tutti', pid: '' };   // 'tutti' | 'miei' | 'collega' | 'straord'

/* Straordinari del giorno (solo voci "normali": esclusi chiusura/consumo). */
function _calStraordGiorno(ds){
  try {
    var iso = (_nfNormDataISO(ds) || '').slice(0, 10);
    var voci = (lsG('ct_straord', []) || []).filter(function(v){
      return v && !v.kind && v.data && (_nfNormDataISO(v.data) || '').slice(0, 10) === iso;
    });
    var min = voci.reduce(function(a, v){ return a + (Number(v.ore) || 0) * 60 + (Number(v.min) || 0); }, 0);
    return { voci: voci, min: min };
  } catch(e){ return { voci: [], min: 0 }; }
}

/* Turni del giorno secondo il filtro attivo. */
function _calTurniGiorno(T, me, ds){
  var tg = (T || []).filter(function(t){ return t && t.data === ds; });
  if(_calFiltro.mode === 'miei'){
    return tg.filter(function(t){ return _isMioTurnoStrict(t, me); });
  }
  if(_calFiltro.mode === 'collega' && _calFiltro.pid){
    return tg.filter(function(t){
      return String(t.pid) === String(_calFiltro.pid) || String(t.uid || '') === String(_calFiltro.pid);
    });
  }
  if(_calFiltro.mode === 'straord'){
    return _calStraordGiorno(ds).voci.length ? tg : [];
  }
  return tg;
}

function _calSetFiltro(mode){
  _calFiltro.mode = mode || 'tutti';
  _calFiltro.pid = '';
  var sel = document.getElementById('cal-fsel'); if(sel) sel.value = '';
  renderCal();
  if(navigator.vibrate) navigator.vibrate(6);
}
function _calSetFiltroSel(v){
  if(!v){ _calFiltro.mode = 'tutti'; _calFiltro.pid = ''; }
  else { _calFiltro.mode = 'collega'; _calFiltro.pid = String(v); }
  renderCal();
  if(navigator.vibrate) navigator.vibrate(6);
}
/* Barra filtro compatta (iOS 27): pillole + selettore collega. */
function _calFilterBar(){
  var P = [];
  try { P = (typeof ctDedupPersone === 'function') ? ctDedupPersone(lsG('ct_p', []) || []) : (lsG('ct_p', []) || []); } catch(e){ P = []; }
  var opts = P.map(function(p){
    var selp = (_calFiltro.mode === 'collega' && String(_calFiltro.pid) === String(p.id)) ? ' selected' : '';
    return '<option value="' + ctEsc(String(p.id)) + '"' + selp + '>' + ctEsc(p.nome || '—') + '</option>';
  }).join('');
  return '<div class="cal-filter">'
    + '<button type="button" class="cal-fbtn' + (_calFiltro.mode === 'tutti' ? ' on' : '') + '" onclick="_calSetFiltro(\'tutti\')">Tutti</button>'
    + '<button type="button" class="cal-fbtn' + (_calFiltro.mode === 'miei' ? ' on' : '') + '" onclick="_calSetFiltro(\'miei\')">Solo i miei</button>'
    + '<button type="button" class="cal-fbtn' + (_calFiltro.mode === 'straord' ? ' on' : '') + '" onclick="_calSetFiltro(\'straord\')" title="Giorni con straordinario">⚡</button>'
    + '<select id="cal-fsel" class="cal-fsel" onchange="_calSetFiltroSel(this.value)" aria-label="Filtra per collega">'
    + '<option value="">Tutti i colleghi</option>' + opts
    + '</select>'
    + '</div>';
}

function _calIOSHeader(mN){
  var h = '<div class="cal-ios-head">'
    + '<button class="cal-nav-btn" onclick="prevMese()" aria-label="Mese precedente">‹</button>'
    + '<button class="cal-nav-btn" onclick="nextMese()" aria-label="Mese successivo">›</button>'
    + '<div style="flex:1;min-width:0"><div class="cal-ios-month">' + mN[cMO] + '</div>'
    + '<div class="cal-ios-year">' + cYR + '</div></div>'
    + '<button class="cal-today-btn" onclick="calOggi()">Oggi</button>'
    + '</div>';
  h += '<div class="cal-seg">'
    + '<button class="' + (_calView === 'mese' ? 'on' : '') + '" onclick="_calSetView(\'mese\')">Mese</button>'
    + '<button class="' + (_calView === 'settimana' ? 'on' : '') + '" onclick="_calSetView(\'settimana\')">Settimana</button>'
    + '<button class="' + (_calView === 'elenco' ? 'on' : '') + '" onclick="_calSetView(\'elenco\')">Elenco</button>'
    + '</div>';
  /* §45 — barra filtro (Tutti / Solo i miei / ⚡ straordinari / collega) */
  h += _calFilterBar();
  return h;
}
function _calTipoInfo(t){
  var tipo = _tipoEffettivoTurno(t);
  var label = (_TIPO_LABEL && _TIPO_LABEL[tipo]) || tipo;
  var col = (_TIPO_COLOR && _TIPO_COLOR[tipo]) || 'var(--ios-accent)';
  /* §42 — turno personalizzato: nome leggibile dell'utente + suo colore */
  if(tipo === 'custom'){
    var tc = _tcFindByCodice(t && t.codice);
    if(tc){
      if(tc.nome) label = tc.nome;
      var _c = (tc.col && typeof _TC_COLORI !== 'undefined' && _TC_COLORI[tc.col]) ? _TC_COLORI[tc.col] : null;
      if(_c) col = _c;
    }
  }
  if(_nfConsorziata(t)) label = label || 'Consorziata';
  return { tipo: tipo, label: label, col: col };
}
function _calFascia(t){
  var tipo = _tipoEffettivoTurno(t);
  var cod = _nfCodPulito(t && t.codice).toUpperCase();
  // §42 — Assenze/riposi espliciti e non lavorativi finiscono in "Riposi & Assenze"
  if(_turnoLavorativo(t) === false) return 'rip';
  // Mappatura per CODICE (specifica iOS 27) con fallback sul tipo.
  if(['M','ML','OBBM','CM','CML'].indexOf(cod) !== -1 || tipo === 'mattina' || tipo === 'ml' || tipo === 'obbm' || tipo === 'cm' || tipo === 'cml') return 'matt';
  if(['P','PL','OBBP','CP','CPL'].indexOf(cod) !== -1 || tipo === 'pomeriggio' || tipo === 'pl' || tipo === 'obbp' || tipo === 'cp' || tipo === 'cpl') return 'pome';
  if(['N','S'].indexOf(cod) !== -1 || tipo === 'notte' || tipo === 'sera') return 'notte';
  // Turni personalizzati lavorativi: fascia in base all'ora di inizio
  var o = String(t && t.orario || '').split('-')[0].trim();
  var hh = parseInt(o.split(':')[0], 10);
  if(!isNaN(hh)){
    if(hh >= 4  && hh < 14) return 'matt';    // 04:00–13:59
    if(hh >= 14 && hh < 20) return 'pome';    // 14:00–19:59
    return 'notte';                            // 20:00–03:59
  }
  return 'matt';
}

/* §44 — Righe "Caserma / Collega" per i turni consorziati (Dettaglio Giorno).
   `compact` = micro-riga usata nelle liste colleghi. Tutto sanitizzato. */
function _calConsLinee(t, compact){
  if(!t || !_nfConsorziata(t)) return '';
  var cas = String(t.consorziataCaserma || '').trim();
  var col = String(t.consorziataCollega || '').trim();
  if(!cas && !col) return '';
  var pezzi = [];
  if(cas) pezzi.push('🏛️ ' + ctEsc(cas));
  if(col) pezzi.push('👮 Con: ' + ctEsc(col));
  if(compact){
    return '<div class="cal-cons-note compact">Consorziata · ' + pezzi.join(' · ') + '</div>';
  }
  return '<div class="cal-cons-note">' + pezzi.join('<br>') + '</div>';
}

/* Pannello dettaglio del giorno selezionato (split-view iOS) */
/* ══ §45 · Straordinari: blocco da mostrare nello sheet giorno ═══════ */
function _straordSheetHTML(ds){
  var st = _calStraordGiorno(ds);
  if(!st.voci.length) return '';
  var out = '<div class="cal-straord-card" style="margin-top:12px">'
    + '<div class="cal-straord-head">⚡ Straordinario registrato</div>';
  st.voci.forEach(function(v){
    var mn = (Number(v.ore) || 0) * 60 + (Number(v.min) || 0);
    out += '<div class="cal-ev">'
      + '<div class="cal-ev-bar" style="background:var(--ios-orange)"></div>'
      + '<div style="flex:1;min-width:0"><div class="cal-ev-title">' + _minLabel(mn) + '</div>'
      + (v.note ? '<div class="cal-ev-sub">' + ctEsc(v.note) + '</div>' : '')
      + '</div>'
      + '<div class="cal-ev-acts"><button class="cal-ev-btn" onclick="chiudiSheetGiorno();modificaStraord(\'' + String(v.id) + '\')" title="Modifica straordinario">✎</button></div>'
      + '</div>';
  });
  return out + '</div>';
}

/* Strumenti analisi/import: pannello dettaglio del giorno selezionato */
function _calIOSDetail(){
  var ds = _calSel; if(!ds) return '';
  var d = _parseDate(ds);
  var gN = ['Domenica','Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato'];
  var mN = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
  var me = lsG('ct_me', null);
  var T = lsG('ct_t', []);
  var P = lsG('ct_p', []);
  var fest = (typeof getNomeFestivo === 'function') ? getNomeFestivo(ds) : null;

  /* §47 — il turno del giorno serve già per l'header (pillola Permesso) */
  var _tgDia = _calTurniGiorno(T, me, ds);
  var mio = null;
  for(var i = 0; i < _tgDia.length; i++){
    if(_tgDia[i] && _isMioTurnoStrict(_tgDia[i], me)){ mio = _tgDia[i]; break; }
  }

  var h = '<div class="cal-detail">';
  h += '<div class="cal-detail-head"><div class="cal-detail-titles">'
    + '<div class="cal-detail-date">' + gN[d.getDay()] + ' ' + d.getDate() + ' ' + mN[d.getMonth()] + '</div>'
    + (fest ? '<div class="cal-detail-fest">🎉 ' + ctEsc(fest) + '</div>' : '')
    + '</div><div class="cal-detail-actions">'
    + '<button class="cal-pill cal-pill-primary" onclick="apriNuovoTurno(\'' + ds + '\')">+ Turno</button>'
    + ((mio && _turnoLavorativo(mio))
        ? '<button class="cal-pill" onclick="apriPermessoOrario(\'' + ds + '\')" title="Scala ore dal salvadanaio">⏱️ Permesso</button>'
        : '')
    + '<button class="cal-pill" onclick="mostraGiorno(\'' + ds + '\')">Dettaglio</button>'
    + '</div></div>';

  // 1. Il mio turno (rispetta il filtro attivo: §45)
  h += '<div class="cal-card cal-my-shift">';
  if(mio){
    var ti = _calTipoInfo(mio);
    h += '<div class="cal-ev cal-ev-mio">'
      + '<div class="cal-ev-bar" style="background:' + ti.col + '"></div>'
      + '<div style="flex:1;min-width:0">'
      + '<div class="cal-ev-title"><span class="cal-tu">TU</span>' + ti.label + '</div>'
      + '<div class="cal-my-sigla" style="color:' + ti.col + '">' + String(_nfCodPulito(mio.codice) || ti.tipo || '').toUpperCase() + '</div>'
      + '<div class="cal-ev-sub">' + ctEsc(mio.orario || '') + '</div>'
      + _calConsLinee(mio)
      + '</div>'
      + '<div class="cal-ev-acts">'
      + '<button class="cal-ev-btn" onclick="apriModificaTurnoGiorno(' + mio.id + ')" title="Modifica">✎</button>'
      + '<button class="cal-ev-btn" onclick="delT(' + mio.id + ')" title="Elimina">🗑</button>'
      + '</div></div>';
  } else {
    h += '<div class="cal-detail-empty">Nessun tuo turno in questa data</div>';
  }
  h += '</div>';

  // 2. Agenda del giorno
  var AG = lsG('ct_ag', []).filter(function(a){ return a && a.data === ds; });
  if(AG.length){
    h += '<div class="cal-card">';
    AG.forEach(function(a){
      h += '<div class="cal-ev">'
        + '<div class="cal-ev-bar" style="background:var(--ios-orange)"></div>'
        + '<div style="flex:1;min-width:0"><div class="cal-ev-title">' + ctEsc(a.tit || '') + '</div>'
        + '<div class="cal-ev-sub">' + (a.ora || '') + (a.luogo ? ' · ' + ctEsc(a.luogo) : '') + '</div></div></div>';
    });
    h += '</div>';
  }

  // 2b. §45 — Straordinario registrato in questo giorno
  var _stD = _calStraordGiorno(ds);
  if(_stD.voci.length){
    h += '<div class="cal-card cal-straord-card">';
    h += '<div class="cal-straord-head">⚡ Straordinario registrato</div>';
    _stD.voci.forEach(function(v){
      var _mn = (Number(v.ore) || 0) * 60 + (Number(v.min) || 0);
      h += '<div class="cal-ev">'
        + '<div class="cal-ev-bar" style="background:var(--ios-orange)"></div>'
        + '<div style="flex:1;min-width:0">'
        +   '<div class="cal-ev-title">' + _minLabel(_mn) + '</div>'
        +   (v.note ? '<div class="cal-ev-sub">' + ctEsc(v.note) + '</div>' : '')
        + '</div>'
        + '<div class="cal-ev-acts"><button class="cal-ev-btn" onclick="modificaStraord(\'' + String(v.id) + '\')" title="Modifica straordinario">✎</button></div>'
        + '</div>';
    });
    h += '</div>';
  }

  // 2c. §47 — Permessi orari del giorno (scalano dal salvadanaio)
  var _poList = _permessiOrarioGiorno(ds);
  if(_poList.length){
    h += '<div class="cal-card cal-perm-card">';
    h += '<div class="cal-perm-head">⏱️ Permesso orario</div>';
    _poList.forEach(function(v){
      var _mn2 = Number(v.min) || 0;
      h += '<div class="cal-ev">'
        + '<div class="cal-ev-bar" style="background:var(--ios-teal, #0aa)"></div>'
        + '<div style="flex:1;min-width:0">'
        +   '<div class="cal-ev-title cal-perm-pill">⏱️ Permesso orario (-' + _minLabel(_mn2) + ')</div>'
        +   (v.note ? '<div class="cal-ev-sub">' + ctEsc(v.note) + '</div>' : '')
        + '</div>'
        + '<div class="cal-ev-acts"><button class="cal-ev-btn" onclick="eliminaPermessoOrario(\'' + String(v.id) + '\')" title="Elimina permesso">🗑</button></div>'
        + '</div>';
    });
    h += '</div>';
  }

  // 3. Colleghi in servizio raggruppati per fascia
  var altri = _tgDia.filter(function(t){ return t && !_isMioTurnoStrict(t, me); });
  if(altri.length){
    var gruppi = { matt: [], pome: [], notte: [], rip: [] };
    altri.forEach(function(t){ gruppi[_calFascia(t)].push(t); });
    var heads = { matt: '🌅 Mattina', pome: '☀️ Pomeriggio', notte: '🌙 Notte / Sera', rip: '🛋️ Riposo / Assenti' };
    h += '<div class="cal-card">';
    ['matt','pome','notte','rip'].forEach(function(k){
      if(!gruppi[k].length) return;
      h += '<div class="cal-grp-head">' + heads[k] + '<span class="cal-grp-cnt">' + gruppi[k].length + '</span></div>';
      gruppi[k].forEach(function(t){
        var p = null;
        for(var j = 0; j < P.length; j++){ if(P[j] && String(P[j].id) === String(t.pid)){ p = P[j]; break; } }
        var nome = p ? (p.nome || '') : (t.pnome || '');
        var ti = _calTipoInfo(t);
        var ini = (nome || '?').trim().charAt(0).toUpperCase();
        h += '<div class="cal-list-row">'
          + '<div class="cal-ava">' + ini + '</div>'
          + '<div style="flex:1;min-width:0"><div class="cal-ev-title" style="font-size:13px">' + ctEsc(nome) + '</div>'
          + '<div class="cal-ev-sub">' + ti.label + (t.orario ? ' · ' + ctEsc(t.orario) : '') + '</div>'
          + _calConsLinee(t, true)
          + '</div>'
          + '</div>';
      });
    });
    h += '</div>';
  }
  h += '</div>';
  return h;
}

/* Viste alternative: Settimana (striscia 7 giorni + elenco) ed Elenco mensile */
function _calIOSAlt(mN){
  var gN = ['Lun','Mar','Mer','Gio','Ven','Sab','Dom'];
  var me = lsG('ct_me', null);
  var T = lsG('ct_t', []);
  var h = '';
  if(_calView === 'settimana'){
    var base = _parseDate(_calSel || (cYR + '-' + pad(cMO+1) + '-01'));
    var lun = new Date(base); lun.setDate(base.getDate() - ((base.getDay() + 6) % 7));
    var giorni = [];
    var oggi = new Date();
    var dsOggi = oggi.getFullYear() + '-' + pad(oggi.getMonth()+1) + '-' + pad(oggi.getDate());
    h += '<div class="cal-week">';
    for(var i = 0; i < 7; i++){
      var dd = new Date(lun); dd.setDate(lun.getDate() + i);
      var ds = dd.getFullYear() + '-' + pad(dd.getMonth()+1) + '-' + pad(dd.getDate());
      giorni.push(ds);
      h += '<div class="cal-week-day' + (ds === _calSel ? ' sel' : '') + (ds === dsOggi ? ' today' : '') + '" onclick="calSelGiorno(\'' + ds + '\')">'
        + '<div class="wd">' + gN[i] + '</div><div class="wn">' + dd.getDate() + '</div></div>';
    }
    h += '</div><div class="cal-card">';
    giorni.forEach(function(ds){
      // §45 — rispetta il filtro attivo (miei / collega / straordinari)
      var _tl = _calTurniGiorno(T, me, ds);
      var t = _tl.length ? (_calFiltro.mode === 'collega' ? _tl[0] : (_tl.find(function(x){ return _isMioTurnoStrict(x, me); }) || _tl[0])) : null;
      var d2 = _parseDate(ds);
      h += '<div class="cal-list-row" onclick="calSelGiorno(\'' + ds + '\')" style="cursor:pointer">'
        + '<div class="cal-ava">' + gN[(d2.getDay()+6)%7] + '</div>'
        + '<div style="flex:1"><div class="cal-ev-title" style="font-size:13px">' + d2.getDate() + '/' + pad(d2.getMonth()+1) + '</div>'
        + '<div class="cal-ev-sub">' + (t ? (_calTipoInfo(t).label + (t.orario ? ' · ' + t.orario : '')) : 'Nessun turno') + '</div></div>'
        + '</div>';
    });
    h += '</div>';
    return h;
  }
  var pref = cYR + '-' + pad(cMO+1);
  var mese = T.filter(function(t){
    if(!t || !t.data || String(t.data).indexOf(pref) !== 0) return false;
    /* §45 — elenco filtrato */
    return _calTurniGiorno(T, me, t.data).some(function(x){ return x === t; });
  });
  mese.sort(function(a,b){ return String(a.data).localeCompare(String(b.data)); });
  var cur = '';
  h += '<div class="cal-card">';
  if(!mese.length) h += '<div class="cal-detail-empty">Nessun turno in questo mese</div>';
  mese.forEach(function(t){
    if(t.data !== cur){
      cur = t.data;
      var d3 = _parseDate(cur);
      h += '<div class="cal-elenco-day">' + gN[(d3.getDay()+6)%7] + ' ' + d3.getDate() + ' ' + mN[d3.getMonth()] + '</div>';
    }
    var ti = _calTipoInfo(t);
    var mio = _isMioTurnoStrict(t, me);
    h += '<div class="cal-list-row" onclick="calSelGiorno(\'' + t.data + '\')" style="cursor:pointer">'
      + '<div class="cal-ev-bar" style="background:' + ti.col + ';height:26px"></div>'
      + '<div style="flex:1;min-width:0"><div class="cal-ev-title" style="font-size:13px">' + (mio ? 'Tu' : (t.pnome || '')) + ' · ' + ti.label + '</div>'
      + '<div class="cal-ev-sub">' + (t.orario || '') + '</div></div></div>';
  });
  h += '</div>';
  return h;
}

function _renderCalInterno(){
  var mN=["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno",
          "Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
  var gN=["Lun","Mar","Mer","Gio","Ven","Sab","Dom"];
  var og=new Date();
  var nG=new Date(cYR,cMO+1,0).getDate();
  var off=(new Date(cYR,cMO,1).getDay()+6)%7;
  var T=lsG("ct_t",[]);
  var me=lsG("ct_me",null);
  var myPid=parseInt(_nfMioPid(me)||'0');   // § identità: pid validato (mai ereditato)
  var myUid=(me&&(me.uid||me.id))||null;
  // Giorno selezionato: default su oggi alla prima apertura
  var _todayDs=og.getFullYear()+"-"+pad(og.getMonth()+1)+"-"+pad(og.getDate());
  if(_calSel===null) _calSel=_todayDs;

  var cols={
    mattina:"#ffb300",pomeriggio:"#ff6d00",notte:"#7c4dff",
    riposo:"#c8102e",ferie:"#00c853",licenza:"#00c853",studio:"#00bcd4",
    recupero:"#00c853",permesso:"#00c853",corso:"#2979ff",
    ml:"#ffb300",pl:"#ff6d00",recuperoOre:"#00897b"
  };
  var labels={
    mattina:"M",pomeriggio:"P",notte:"N",riposo:"R",
    ferie:"F",licenza:"L",studio:"PS",recupero:"Rec",permesso:"Per",corso:"C",
    ml:"ML",pl:"PL",recuperoOre:_RECUPERO_ORE_SHORT
  };
  var ord=['mattina','ml','pomeriggio','pl','notte','riposo','ferie','licenza','studio','recupero','recuperoOre','permesso','corso'];

  var h="";
  /* §27 — header iOS 27 (mese/anno, frecce, Oggi) + segmented viste */
  h += _calIOSHeader(mN);
  if(_calView !== 'mese'){
    h += _calIOSAlt(mN);
    var _cw = document.getElementById("cal-wrap");
    if(_cw) _cw.innerHTML = h;
    if(typeof _renderMieRichieste === 'function') _renderMieRichieste();
    return;
  }
  h+="<div style=\"background:transparent;overflow:hidden;margin-bottom:12px\">";
  h+="<div class=\"cal-grid\" style=\"background:var(--bg2);padding:6px 6px 0\">";
  gN.forEach(function(g){h+="<div style=\"text-align:center;font-size:9px;font-weight:700;color:var(--txt2);padding:2px\">"+g+"</div>";});
  h+="</div>";
  h+="<div class=\"cal-grid\" style=\"padding:6px\">";
  for(var i=0;i<off;i++)h+="<div class=\"cal-cell empty\"></div>";

  for(var g=1;g<=nG;g++){
    var ds=cYR+"-"+pad(cMO+1)+"-"+pad(g);
    var tg=_calTurniGiorno(T, me, ds);   // §45 — applica il filtro attivo
    var isO=(g===og.getDate()&&cMO===og.getMonth()&&cYR===og.getFullYear());

    // Trova il turno dell'utente corrente per questo giorno
    var mioTurno=null;
    if(tg.length>0){
      mioTurno=tg.find(function(t){
        return (myPid && t.pid===myPid) ||
               (myUid && (t.uid===myUid || t.pid===myUid));
      })||null;
    }

    h+="<div class=\"cal-cell"+(isO?" today":"")+((ds===_calSel)?" sel":"")+"\" onclick=\"calSelGiorno('"+ds+"')\">";
    h+="<div style=\"display:flex;align-items:center;justify-content:space-between\">";
    h+="<div class=\"cal-day-n\" style=\""+(isO?"color:var(--blue);font-weight:800":"")+"\">"+g+"</div>";

    // Icona meteo predittiva — solo giorni futuri (o oggi) con previsione disponibile
    var dsDate = new Date(cYR, cMO, g);
    var oggiDate = new Date(og.getFullYear(), og.getMonth(), og.getDate());
    var isFutureOrToday = dsDate >= oggiDate;
    var prevDs = _meteoPrevCache && _meteoPrevCache[ds];
    if (isFutureOrToday && prevDs) {
      var calEmoji = METEO_CAL_EMOJI[prevDs.wc] || '';
      var calDesc  = METEO_DESC[prevDs.wc] || '';
      var calTemp  = prevDs.tMax !== null ? prevDs.tMax + '°' : '';
      if (calEmoji) {
        h += '<span class="cal-meteo-ico" title="' + calDesc + (calTemp ? ' · ' + calTemp : '') + '">'
          + calEmoji
          + (calTemp ? '<span class="cal-meteo-temp">' + calTemp + '</span>' : '')
          + '</span>';
      }
    } else {
      h += '<span></span>'; // placeholder per mantenere il flex layout
    }

    h+="</div>";

    if(tg.length>0){
      // 1. Badge del turno dell'utente — sempre in primo piano, evidenziato
      if(mioTurno){
        // Tipo canonico e sigla SEMPRE definiti: un turno importato può non
        // avere `tipo` e faceva crashare `renderCal` (undefined.slice), così
        // i mesi precedenti con turni "mutilati" non si aprivano più.
        var _tipoMio = _tipoEffettivoTurno(mioTurno);
        var _isRO = (_tipoMio === 'recuperoOre') || _isRecuperoOreTurno(mioTurno);
        var c=_isRO ? cols.recuperoOre : (cols[_tipoMio]||'#8faac8');
        var _sigla = String(mioTurno.codice || _tipoMio || '?').trim();
        var lbl=_isRO ? _RECUPERO_ORE_SHORT : (labels[_tipoMio]||(_sigla.slice(0,2)||'?').toUpperCase());
        h+="<div class=\"cal-badge\" style=\"background:"+c+"33;color:"+c+";border:1px solid "+c+"88;font-weight:900\">"
          +"<span class=\"cal-badge-dot\" style=\"background:"+c+"\"></span>"
          +"<span>"+lbl+"</span>"
          +"</div>";
      }

      // 2. Raggruppa gli altri turni per tipo (escluso il mio)
      var altriTurni=tg.filter(function(t){
        if(!mioTurno) return true;
        return t!==mioTurno;
      });
      if(altriTurni.length>0){
        var gruppi={};
        altriTurni.forEach(function(t){
          var tipo=_isRecuperoOreTurno(t)?'recuperoOre':(t.tipo||'altro');
          if(!gruppi[tipo]) gruppi[tipo]=0;
          gruppi[tipo]++;
        });
        var tipiOrdinati=Object.keys(gruppi).sort(function(a,b){
          return (ord.indexOf(a)+1||99)-(ord.indexOf(b)+1||99);
        });
        // Max 2 tipi degli altri (se ho già il mio badge) oppure 3 se non ho turno
        var maxAltri=mioTurno?2:3;
        tipiOrdinati.slice(0,maxAltri).forEach(function(tipo){
          var c=cols[tipo]||'#8faac8';
          var lbl=labels[tipo]||tipo.slice(0,2).toUpperCase();
          var cnt=gruppi[tipo];
          h+="<div class=\"cal-badge\" style=\"background:"+c+"18;color:"+c+"\">"
            +"<span class=\"cal-badge-dot\" style=\"background:"+c+";opacity:.7\"></span>"
            +(cnt>1?"<span class=\"cal-badge-cnt\">"+cnt+"</span>":"")
            +"<span style=\"overflow:hidden;text-overflow:ellipsis;opacity:.85\">"+lbl+"</span>"
            +"</div>";
        });
        if(tipiOrdinati.length>maxAltri){
          h+="<div style=\"font-size:7px;color:var(--txt2)\">+altro</div>";
        }
      }
    }
    /* §45 — indicatore straordinari del giorno (discreto, sotto i badge) */
    try {
      if(_calFiltro.mode !== 'collega'){
        var _stG = _calStraordGiorno(ds);
        if(_stG.min > 0){
          h += '<div class="cal-straord" title="Straordinario registrato"><span class="cal-straord-ico">⚡</span>' + _minLabel(_stG.min) + '</div>';
        }
        /* §47 — micro-indicatore permesso orario */
        var _poG = _permessiOrarioGiorno(ds);
        if(_poG.length){
          var _poMin = _poG.reduce(function(a, v){ return a + (Number(v.min) || 0); }, 0);
          h += '<div class="cal-perm" title="Permesso orario"><span class="cal-straord-ico">⏱️</span>' + _minLabel(_poMin) + '</div>';
        }
      }
    } catch(e){}
    h+="</div>";
  }
  h+="</div></div>";
  /* §27 — pannello dettaglio giorno sotto la griglia (split-view iOS) */
  try { h += _calIOSDetail(); } catch(e){ console.warn('calDetail:', e && e.message); }
  document.getElementById("cal-wrap").innerHTML=h;
  // Richieste cambio turno (Blocco 2)
  if(typeof _renderMieRichieste === 'function') _renderMieRichieste();
}
function prevMese(){cMO--;if(cMO<0){cMO=11;cYR--;}renderCal();}
function nextMese(){cMO++;if(cMO>11){cMO=0;cYR++;}renderCal();}

// Tab Todo/Agenda nel calendario
var _calTab = 'todo';
function calTab(tab) {
  _calTab = tab;
  var isTodo = tab === 'todo';
  document.getElementById('cal-panel-todo').style.display = isTodo ? '' : 'none';
  document.getElementById('cal-panel-agenda').style.display = isTodo ? 'none' : '';
  var btnTodo = document.getElementById('cal-tab-todo');
  var btnAg = document.getElementById('cal-tab-agenda');
  if(btnTodo) { btnTodo.style.background = isTodo ? 'var(--blue)' : 'transparent'; btnTodo.style.color = isTodo ? '#fff' : 'var(--txt2)'; btnTodo.style.fontWeight = isTodo ? '700' : '600'; }
  if(btnAg) { btnAg.style.background = isTodo ? 'transparent' : 'var(--blue)'; btnAg.style.color = isTodo ? 'var(--txt2)' : '#fff'; btnAg.style.fontWeight = isTodo ? '600' : '700'; }
}
function mostraGiorno(ds){
  _calSel=ds;
  if(typeof _calSyncSel==='function') _calSyncSel();
  var mN=["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno",
          "Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
  var d=_parseDate(ds);
  var tit=d.getDate()+" "+mN[d.getMonth()]+" "+d.getFullYear();
  var T=lsG("ct_t",[]).filter(function(t){return t.data===ds;});
  var P=lsG("ct_p",[]);
  var me=lsG("ct_me",null);
  var myPid=parseInt(_nfMioPid(me)||'0');   // § identità: pid validato

  // Ordina per grado
  T.sort(function(a,b){
    var pa=P.find(function(x){return x.id===a.pid;});
    var pb=P.find(function(x){return x.id===b.pid;});
    return _gradoPrio(pa?pa.grado:'') - _gradoPrio(pb?pb.grado:'');
  });

  var _fbUsers = lsG('ct_users', []);

  // -- Card 1: prospetto turni del giorno (raggruppati per tipo) --
  var myT = T.find(function(t){ return t.pid===myPid || (me&&t.uid&&t.uid===(me.uid||me.id)); });
  var mgTurnoEl = document.getElementById('mg-turno');
  if(mgTurnoEl){
    var colMap={
      mattina:'#ff6d00',ml:'#ff8c00',pomeriggio:'#e65100',pl:'#d84000',
      notte:'#7c4dff',sera:'#5c35cc',
      riposo:'#00c853',ferie:'#00bcd4',recupero:'#d4af37',permesso:'#e91e63',
      corso:'#2979ff',licenza:'#00bcd4','937':'#00bcd4','104':'#9c27b0',
      ls:'#607d8b',fest:'#ff9800',esame:'#795548',custom:'#546e7a',recuperoOre:'#00897b'
    };
    var tipoLabel={
      mattina:'Mattina',ml:'Mattina Lunga',pomeriggio:'Pomeriggio',pl:'Pomeriggio Lungo',
      notte:'Notte',sera:'Sera',
      riposo:'Riposo',ferie:'Ferie',recupero:'Recupero',permesso:'Permesso',
      corso:'Corso',licenza:'Lic. Studio',studio:'Permesso studio','937':'Lic. 937','104':'Art. 104',
      ls:'Donaz./Malattia',fest:'Festivo',esame:'Esame',custom:'Custom',recuperoOre:'Recupero ore'
    };

    // Raggruppa per tipo — tipo canonico ESATTO condiviso (vedi _tipoEffettivoTurno)
    var gruppi = {};
    T.forEach(function(t){
      var tipo = _tipoEffettivoTurno(t);
      if(!gruppi[tipo]) gruppi[tipo] = [];
      gruppi[tipo].push(t);
    });

    var html = '<div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.7px;color:var(--txt2);margin-bottom:12px">📋 Prospetto turni</div>';

    if(!T.length){
      html += '<div style="font-size:13px;color:var(--txt2);text-align:center;padding:12px 0">Nessun turno inserito</div>';
      html += '<button onclick="chiudiSheetGiorno();apriNuovoTurno(\''+ds+'\')" style="width:100%;margin-top:10px;background:var(--blue);color:#fff;border:none;border-radius:14px;padding:12px;font-size:13px;font-weight:700;cursor:pointer;appearance:none;-webkit-appearance:none;">➕ Aggiungi turno</button>';
    } else {
      Object.keys(gruppi).forEach(function(tipo){
        var col = colMap[tipo] || 'var(--blue)';
        var lbl = tipoLabel[tipo] || tipo;
        var persone = gruppi[tipo];
        // Orario: usa quello salvato, oppure il preset per quel tipo esatto
        var orario = persone[0].orario && persone[0].orario.indexOf('-')>0 ? persone[0].orario : '';
        if(!orario && typeof getOrariPreset === 'function'){
          var _op = getOrariPreset();
          var _pk = tipo; // tipo è già normalizzato (ml, pl, mattina, ecc.)
          if(_op[_pk]) orario = _op[_pk].in + '-' + _op[_pk].out;
        }

        html += '<div style="background:'+col+'18;border:1.5px solid '+col+'44;border-radius:16px;padding:12px 14px;margin-bottom:10px">';
        // Header tipo
        html += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">';
        html += '<div style="width:10px;height:10px;border-radius:50%;background:'+col+';flex-shrink:0"></div>';
        html += '<div style="font-size:13px;font-weight:800;color:var(--txt)">'+lbl+'</div>';
        if(orario) html += '<div style="font-size:11px;color:var(--txt2);margin-left:auto">🕐 '+orario+'</div>';
        html += '</div>';
        /* §44 — Caserma / Collega dei turni consorziati (CFR. dettaglio giorno) */
        var _consTxt = '';
        persone.forEach(function(t){
          if(_consTxt || !_nfConsorziata(t)) return;
          var _pz = [];
          if(t.consorziataCaserma) _pz.push('🏛️ '+ctEsc(t.consorziataCaserma));
          if(t.consorziataCollega) _pz.push('👮 Con: '+ctEsc(t.consorziataCollega));
          if(_pz.length) _consTxt = _pz.join(' · ');
        });
        if(_consTxt) html += '<div class="cal-cons-note compact" style="margin:-4px 0 8px">'+_consTxt+'</div>';

        // Persone nel gruppo
        html += '<div style="display:flex;flex-wrap:wrap;gap:8px">';
        persone.forEach(function(t){
          var isMe = t.pid===myPid || (me&&t.uid&&t.uid===(me.uid||me.id));
          var p = P.find(function(x){return x.id===t.pid;});
          var uFb = _fbUsers.find(function(u){return u.uid&&p&&u.uid===p.uid;});
          var ava = (uFb&&uFb.ava)?uFb.ava:(p&&p.ava?p.ava:'');
          var nome = t.pnome || (p?p.nome:'') || '';
          var nomeCorto = nome.split(' ')[0] || nome;

          html += '<div style="display:flex;align-items:center;gap:6px;padding:6px 10px 6px 6px;border-radius:20px;'+
            (isMe
              ? 'background:'+col+';border:2px solid #fff;box-shadow:0 0 0 2px '+col+';'
              : 'background:var(--bg2);border:1.5px solid var(--border);')+
            '">';
          // Avatar
          if(ava){
            html += '<div style="width:24px;height:24px;border-radius:50%;background:url(\''+ava+'\') center/cover;flex-shrink:0;border:1px solid rgba(255,255,255,.3)"></div>';
          } else {
            html += '<div style="width:24px;height:24px;border-radius:50%;background:'+(isMe?'rgba(255,255,255,.25)':'var(--bg)')+';display:flex;align-items:center;justify-content:center;font-size:12px;flex-shrink:0">👤</div>';
          }
          html += '<div style="font-size:12px;font-weight:'+(isMe?'800':'600')+';color:'+(isMe?'#fff':'var(--txt)')+'">'+nome+(isMe?' <span style="font-size:9px;font-weight:700;opacity:.85">(tu)</span>':'')+'</div>';
          html += '</div>';
        });
        html += '</div>';

        // Tasto modifica: il mio turno sempre, o qualsiasi turno se sono comandante/vice
        var _meCheck = lsG('ct_me', null);
        var _isCom = _meCheck && (_meCheck.ruolo === 'comandante' || _meCheck.ruolo === 'vice');
        if(_isCom) {
          // Comandante/vice: bottone modifica su ogni turno del gruppo
          gruppi[tipo].forEach(function(t){
            var p = P.find(function(x){return x.id===t.pid;});
            var nomeBtn = t.pnome || (p ? p.nome : '') || '';
            html += '<button onclick="apriModificaTurnoGiorno('+t.id+')" style="margin-top:6px;margin-right:6px;background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.3);border-radius:10px;padding:6px 12px;font-size:11px;font-weight:700;color:'+(col==='var(--blue)'?'var(--blue)':'#fff')+';cursor:pointer;appearance:none;-webkit-appearance:none;">✎ '+nomeBtn+'</button>';
          });
        } else if(myT && gruppi[tipo].some(function(t){ return t.pid===myPid || (me&&t.uid&&t.uid===(me.uid||me.id)); })){
          html += '<button onclick="apriModificaTurnoGiorno('+myT.id+')" style="margin-top:10px;background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.3);border-radius:10px;padding:6px 12px;font-size:11px;font-weight:700;color:'+(col==='var(--blue)'?'var(--blue)':'#fff')+';cursor:pointer;appearance:none;-webkit-appearance:none;">✎ Modifica il mio turno</button>';
        }
        html += '</div>';
      });
    }
    mgTurnoEl.innerHTML = html + _straordSheetHTML(ds);
  }

  // -- Card 3: To-Do del giorno --
  var mgTodoEl = document.getElementById('mg-todo');
  if(mgTodoEl){
    var TD=lsG("ct_td",[]).filter(function(t){ return t.data===ds; });
    var tdHtml='<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">';
    tdHtml+='<div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.7px;color:var(--txt2)">✅ To-Do del giorno</div>';
    tdHtml+='<button onclick="chiudiSheetGiorno();openM(\'m-todo\')" style="background:none;border:none;font-size:11px;font-weight:700;color:var(--blue);cursor:pointer;padding:0;appearance:none;-webkit-appearance:none;">+ Nuovo</button>';
    tdHtml+='</div>';
    if(!TD.length){
      tdHtml+='<div style="font-size:12px;color:var(--txt2);text-align:center;padding:8px 0">Nessun promemoria per questo giorno</div>';
    } else {
      TD.forEach(function(t){
        var prioCol={alta:'var(--red)',media:'var(--gold)',bassa:'var(--green)'}[t.prio]||'var(--txt2)';
        tdHtml+='<div style="display:flex;align-items:flex-start;gap:10px;padding:8px 0;border-bottom:1px solid var(--border)">';
        tdHtml+='<button onclick="toggleTodo('+t.id+');mostraGiorno(\''+ds+'\')" style="width:24px;height:24px;border-radius:50%;border:2px solid '+(t.done?'var(--green)':'var(--border2)')+';background:'+(t.done?'var(--green)':'none')+';color:#fff;font-size:12px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;appearance:none;-webkit-appearance:none;">'+(t.done?'✓':'')+'</button>';
        tdHtml+='<div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:700;color:var(--txt);'+(t.done?'text-decoration:line-through;opacity:.5':'')+'">'+(t.tit||'')+'</div>';
        if(t.note) tdHtml+='<div style="font-size:11px;color:var(--txt2);margin-top:2px">'+(t.note)+'</div>';
        tdHtml+='<div style="font-size:10px;font-weight:700;color:'+prioCol+';margin-top:3px;text-transform:uppercase">'+t.prio+'</div>';
        tdHtml+='</div></div>';
      });
    }
    mgTodoEl.innerHTML=tdHtml;
  }

  // -- Aggiorna header e data nascosta (§44: l'header è gestito da _iosSheetHeader)
  var sgData=document.getElementById('sg-data');
  if(sgData) sgData.value=ds;

  // -- Compatibilità: aggiorna anche i vecchi elementi se esistono --
  var mgTitOld=document.getElementById('mg-tit');
  if(mgTitOld) mgTitOld.innerHTML='📅 '+tit;
  var mtData=document.getElementById('mt-data');
  if(mtData) mtData.value=ds;
  var lblMtData=document.getElementById('lbl-mt-data');
  if(lblMtData) lblMtData.textContent=ds.split('-').reverse().join('/');

  // -- Apri lo sheet (non il vecchio modal) --
  try { _iosSheetHeader(ds); } catch(e){ console.warn('iosSheetHeader:', e && e.message); }
  if(typeof apriSheetGiorno==='function') {
    apriSheetGiorno();
  } else {
    openM("m-giorno");
  }
}

/* §28.1 — Header iOS 27 della sheet giorno: giorno in maiuscoletto, data
   grande, pillola festività e Action Pill con + Turno / + Impegno /
   WhatsApp / chiudi. Inserito come primo figlio del pannello. */
/* §44 — Header UNICO della sheet giorno: data una sola volta (17px/700) a
   sinistra, pillola `+ Turno` (blu iOS) e chiudi a destra. Niente più doppia
   intestazione con la vecchia barra statica `#sg-tit`. */
function _iosSheetHeader(ds){
  var sheet = document.getElementById('sheet-giorno');
  if(!sheet) return;
  var box = sheet.firstElementChild;
  if(!box) return;
  var old = box.querySelector('.ios-sheet-head');
  if(old) old.remove();
  var d = _parseDate(ds);
  var gN = ['Domenica','Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato'];
  var mN = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
  var fest = (typeof getNomeFestivo === 'function') ? getNomeFestivo(ds) : null;
  var html = '<div class="ios-sheet-head">'
    + '<div class="ios-sheet-titles">'
    +   '<div class="ios-sheet-date">' + gN[d.getDay()] + ' ' + d.getDate() + ' ' + mN[d.getMonth()] + '</div>'
    +   (fest ? '<div class="ios-sheet-fest">🎉 ' + ctEsc(fest) + '</div>' : '')
    + '</div>'
    + '<div class="ios-sheet-acts">'
    +   '<button class="ios-sheet-pill" onclick="chiudiSheetGiorno();apriNuovoTurno(\'' + ds + '\')">+ Turno</button>'
    +   '<button class="ios-sheet-btn close" onclick="chiudiSheetGiorno()" title="Chiudi" aria-label="Chiudi">✕</button>'
    + '</div></div>';
  box.insertAdjacentHTML('afterbegin', html);
}

// ---- REPORT ----
function renderRep(){
  var T=lsG("ct_t",[]),P=lsG("ct_p",[]);
  var w=document.getElementById("rep-wrap");
  // Periodo selector
  var selHTML='<div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap">';
  selHTML+='<button class="btn btn-sm" id="rp-m" onclick="setRepPer(\'m\')" style="width:auto">Mensile</button>';
  selHTML+='<button class="btn btn-sm" id="rp-s" onclick="setRepPer(\'s\')" style="width:auto">Semestrale</button>';
  selHTML+='<button class="btn btn-sm" id="rp-a" onclick="setRepPer(\'a\')" style="width:auto">Annuale</button>';
  selHTML+='<select id="rp-sel-mese" class="fc" style="width:auto;padding:8px 10px;font-size:12px" onchange="renderRepData()">';
  var mN=["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
  var now=new Date();
  for(var mi=0;mi<12;mi++)selHTML+='<option value="'+mi+'"'+(mi===now.getMonth()?' selected':'')+'>'+mN[mi]+'</option>';
  selHTML+='</select></div>';
  w.innerHTML=selHTML+'<div id="rep-data"></div>';
  if(!window._repPer)window._repPer='m';
  document.getElementById("rp-"+window._repPer).classList.add("btn-p");
  renderRepData();
}
function setRepPer(p){
  window._repPer=p;
  ["m","s","a"].forEach(function(x){var b=document.getElementById("rp-"+x);if(b){b.className="btn btn-sm"+(x===p?" btn-p":"");}});
  renderRepData();
}
function renderRepData(){
  var T=lsG("ct_t",[]);
  var P=ctDedupPersone(lsG("ct_p",[]));
  var me=lsG("ct_me",null);
  var isCom = me && (me.ruolo==='comandante' || me.ruolo==='vice');

  // Aggiungi utenti Firebase non ancora in ct_p (per uid)
  var fbUsers=lsG('ct_users',[]);
  fbUsers.forEach(function(u){
    if(!u.uid||!u.nome)return;
    if(u.stato==='pending'||u.stato==='rejected')return;
    var exists=P.some(function(p){return p.uid===u.uid;});
    if(!exists){
      P.push({
        id:u.uid,
        nome:((u.cognome||'')+' '+(u.nome||'')).trim()||u.nome,
        uid:u.uid,
        _fromFirebase:true
      });
    }
  });

  // ── DEDUPLICAZIONE: un solo record per persona ──────────────
  // Strategia: raggruppa per uid (se presente), poi per nome normalizzato
  var seen = {}; // uid → indice in Pclean
  var seenNome = {}; // nome normalizzato → indice in Pclean
  var Pclean = [];
  P.forEach(function(p){
    var uid = p.uid || null;
    var nome = (p.nome||'').toLowerCase().replace(/\s+/g,' ').trim();
    if(uid && seen[uid] !== undefined){
      // Già presente per uid — aggiorna id numerico se mancante
      var existing = Pclean[seen[uid]];
      if(!existing.id || existing.id === existing.uid) existing.id = p.id || existing.id;
      return;
    }
    if(seenNome[nome] !== undefined){
      // Già presente per nome — unisci uid se mancante
      var ex2 = Pclean[seenNome[nome]];
      if(!ex2.uid && uid) { ex2.uid = uid; seen[uid] = seenNome[nome]; }
      return;
    }
    var idx = Pclean.length;
    Pclean.push(p);
    if(uid) seen[uid] = idx;
    if(nome) seenNome[nome] = idx;
  });
  P = Pclean;
  // ────────────────────────────────────────────────────────────

  var d=document.getElementById("rep-data");if(!d)return;
  var per=window._repPer||"m";
  var now=new Date(),anno=now.getFullYear();
  var mesSel=parseInt((document.getElementById("rp-sel-mese")||{value:now.getMonth()}).value);

  var Tf=T.filter(function(t){
    var dt=new Date(t.data+"T00:00:00");
    var inPeriodo;
    if(per==="m")inPeriodo=dt.getFullYear()===anno&&dt.getMonth()===mesSel;
    else if(per==="s"){var m=dt.getMonth();inPeriodo=dt.getFullYear()===anno&&(mesSel<6?(m<6):(m>=6));}
    else inPeriodo=dt.getFullYear()===anno;
    if(!inPeriodo)return false;
    // Addetti vedono solo i propri turni nei conteggi in alto
    // (match uid/pid + fallback sul nome SOLO senza omonimi: vedi
    //  _isMioTurnoReport → stessa logica usata dal PDF, numeri identici)
    if(!isCom && me) return _isMioTurnoReport(t, me);
    return true;
  });
  if(!Tf.length){d.innerHTML='<div style="padding:30px;text-align:center;color:var(--txt2);font-size:13px">Nessun dato nel periodo selezionato</div>';return;}

  var conti={mattina:0,ml:0,pomeriggio:0,pl:0,notte:0,sera:0,riposo:0,recupero:0,ferie:0,licenza:0,studio:0,'937':0,'104':0,ls:0,permesso:0,fest:0,corso:0,esame:0,recuperoOre:0,custom:0};
  var conti1515=0;
  Tf.forEach(function(t){
    var _k=_tipoEffettivoTurno(t);
    if(conti[_k]===undefined)conti[_k]=0;
    conti[_k]++;
    if(t.codice==="1515")conti1515++;
  });
  // Etichette e colori condivisi con il Calendario (uniformi per ogni tipologia)
  var lbl=_TIPO_LABEL;
  var cl=_TIPO_COLOR;
  var clIco=_TIPO_ICO_EXT;

  var h='<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:14px">';
  Object.keys(conti).forEach(function(k){
    if(!conti[k]&&k!=="mattina"&&k!=="pomeriggio"&&k!=="ferie")return;
    var extra=(k==="mattina"&&conti1515)?' <span style="font-size:10px;color:var(--txt2)">(di cui 1515: '+conti1515+')</span>':"";
    var _ck=cl[k]||'var(--blue)', _lk=lbl[k]||k, _ik=clIco[k]||'';
    h+='<div class="rep-count-card" style="background:var(--card);border:1px solid var(--border);border-left:4px solid '+_ck+';border-radius:12px;padding:12px">';
    h+='<div style="font-size:10px;font-weight:800;color:'+_ck+';text-transform:uppercase;letter-spacing:.4px;margin-bottom:4px">'+_ik+' '+_lk+'</div>';
    h+='<div style="font-size:22px;font-weight:900">'+conti[k]+extra+'</div></div>';
  });
  h+='</div>';

  if(P.length){
    // Indice turni per pid/uid e — solo per nomi NON ambigui — per pnome
    var tByPid={}, tByNome={};
    // Tf è già filtrato: per Addetto contiene solo i propri turni;
    // Comandante e Vice continuano a vedere l'intero reparto.
    var TfAll = Tf;
    // ANTI-OMONIMIA: i nomi completi duplicati in rubrica NON possono essere
    // usati per attribuire i turni (verrebbero scambiati fra omonimi).
    var _nomeDup={}, _nomeCnt={};
    P.forEach(function(p){
      var _nk=_nomeFullNorm(p.nome);
      if(!_nk) return;
      _nomeCnt[_nk]=(_nomeCnt[_nk]||0)+1;
    });
    Object.keys(_nomeCnt).forEach(function(_nk){ if(_nomeCnt[_nk]>1) _nomeDup[_nk]=1; });
    TfAll.forEach(function(t){
      var k=(t.pid===undefined||t.pid===null||t.pid==='')?'':String(t.pid);
      if(k){ if(!tByPid[k])tByPid[k]=[]; tByPid[k].push(t); }
      // Solo i turni SENZA pid/uid possono essere agganciati per nome, e solo
      // se quel nome completo NON è duplicato in rubrica.
      if(t.pnome && !k && !t.uid && !t.ownerUid){
        var n=_nomeFullNorm(t.pnome);
        if(n && !_nomeDup[n]){ if(!tByNome[n])tByNome[n]=[]; tByNome[n].push(t); }
      }
    });

    // Se addetto: mostra solo se stesso; se comandante: mostra tutti
    // ANTI-OMONIMIA: identificazione SOLO per uid/pid — mai per nome.
    var PfiltRep = isCom ? P : P.filter(function(p){
      if(!me) return false;
      var myPidStr = String(localStorage.getItem('ct_my_pid')||me.id||'');
      if(myPidStr && String(p.id) === myPidStr) return true;
      if(me.uid && p.uid && p.uid === me.uid) return true;
      if(me.id && p.id && String(p.id) === String(me.id)) return true;
      return false;
    });

    var righe='';
    var totT=TfAll.length||1;
    PfiltRep.forEach(function(p){
      var visti={}, turniP=[];
      function addT(arr){(arr||[]).forEach(function(t){
        var tk = t.id ? String(t.id) : [String(t.pid||t.uid||''),t.data||'',t.tipo||'',t.orario||''].join('|');
        if(visti[tk]) return;
        visti[tk]=true; turniP.push(t);
      });}
      addT(tByPid[String(p.id)]);
      if(p.uid) addT(tByPid[String(p.uid)]);
      // Per nome SOLO se non ambiguo (nessun omonimo con lo stesso nome completo)
      var pn=_nomeFullNorm(p.nome);
      if(pn) addT(tByNome[pn]);
      var _pp=(p.nome||'').split(' ');
      var pnRev=_pp.length>=2 ? _nomeFullNorm(_pp.slice(1).join(' ')+' '+_pp[0]) : '';
      if(pnRev && pnRev!==pn) addT(tByNome[pnRev]);
      // Per l'utente corrente: fallback definitivo SOLO su uid/pid (strict)
      if(!isCom && me && (p.uid===me.uid || String(p.id)===String(me.id) || String(p.id)===String(localStorage.getItem('ct_my_pid')||''))){
        TfAll.forEach(function(t){
          var tk = t.id ? String(t.id) : [String(t.pid||t.uid||''),t.data||'',t.tipo||'',t.orario||''].join('|');
          if(_isMioTurnoStrict(t,me)&&!visti[tk]){visti[tk]=true;turniP.push(t);}
        });
      }
      if(!turniP.length)return;
      var pc=turniP.length;
      var pct=Math.round(pc/totT*100);
      var tipiP={};
      turniP.forEach(function(t){var _k=_tipoEffettivoTurno(t);tipiP[_k]=(tipiP[_k]||0)+1;});
      righe+='<div style="padding:10px 14px;border-bottom:1px solid var(--border)">';
      righe+='<div style="display:flex;justify-content:space-between;margin-bottom:5px"><span style="font-size:12px;font-weight:700">'+p.nome+'</span><span style="font-size:12px;font-weight:700;color:var(--blue)">'+pc+' turni</span></div>';
      righe+='<div style="height:8px;background:var(--border);border-radius:4px;margin-bottom:4px"><div style="height:100%;width:'+pct+'%;background:var(--blue);border-radius:4px"></div></div>';
      var bk='';Object.keys(tipiP).forEach(function(k){
        var c2=cl[k]||'#888';var l2=lbl[k]||k;var i2=clIco[k]||'';
        bk+='<span style="font-size:9px;background:'+c2+'22;color:'+c2+';border:1px solid '+c2+'44;border-radius:10px;padding:1px 5px;margin-right:3px">'+i2+' '+l2+': '+tipiP[k]+'</span>';
      });
      righe+='<div style="margin-top:3px">'+bk+'</div></div>';
    });
    if(righe){
      h+='<div style="background:var(--card);border:1px solid var(--border);border-radius:12px;overflow:hidden;margin-bottom:14px">';
      h+='<div style="padding:11px 14px;border-bottom:1px solid var(--border);font-weight:700;font-size:13px">👥 Carico per persona</div>';
      h+=righe+'</div>';
    }
  }

  var svgH=120,svgW=320,pad=30,barW2=Math.floor((svgW-pad*2)/9)-4;
  var keys=Object.keys(conti).filter(function(k){return conti[k]>0;});
  var maxV=Math.max.apply(null,keys.map(function(k){return conti[k];}));
  if(keys.length&&maxV>0){
    h+='<div style="background:var(--card);border:1px solid var(--border);border-radius:12px;padding:14px;overflow-x:auto">';
    h+='<div style="font-size:12px;font-weight:700;margin-bottom:10px">📊 Distribuzione turni</div>';
    h+='<svg viewBox="0 0 '+(pad*2+keys.length*(barW2+6))+' '+(svgH+30)+'" style="width:100%;max-width:500px">';
    keys.forEach(function(k,i){
      var bh=Math.round((conti[k]/maxV)*(svgH-10));
      var x=pad+i*(barW2+6);var y=svgH-bh;
      h+='<rect x="'+x+'" y="'+y+'" width="'+barW2+'" height="'+bh+'" rx="3" fill="'+cl[k]+'" opacity=".85"/>';
      h+='<text x="'+(x+barW2/2)+'" y="'+(y-3)+'" text-anchor="middle" font-size="9" fill="'+cl[k]+'">'+conti[k]+'</text>';
      h+='<text x="'+(x+barW2/2)+'" y="'+(svgH+14)+'" text-anchor="middle" font-size="8" fill="var(--txt2)">'+k.substring(0,3)+'</text>';
    });
    h+='</svg></div>';
  }
  d.innerHTML=h;
}

// ---- STRAORDINARI PERSONALI ----
// Storage: ct_straord = [ { id, data, ore, min, tipo, note } ]
// Voci speciali del salvadanaio (stesso array, riconoscibili dal campo kind):
//   { id, kind:'chiusura', mese:'YYYY-MM', minPagate, minRecupero, chiusoIl }
//   { id, kind:'consumo',  mese:'YYYY-MM', min, data, turnoId, creatoIl }
// Dati personali — salvati su Firebase in /utenti/{uid}/straordinari

var _straordMese = null; // { y, m } — null = mese corrente

function _straordGetMese() {
  if (!_straordMese) {
    var n = new Date();
    _straordMese = { y: n.getFullYear(), m: n.getMonth() };
  }
  return _straordMese;
}

/* ── SALVADANAIO ORE STRAORDINARIO ─────────────────────────────────────────
   Tutto vive in ct_straord (già sincronizzato su Firestore), così il
   salvadanaio è sempre ricalcolabile dai dati grezzi:
     voce normale       { id, data, ore, min, tipo, note }                     → ore lavorate
     { id, kind:'chiusura', mese:'YYYY-MM', minPagate, minRecupero, chiusoIl } → decisione di fine mese
     { id, kind:'consumo',  mese:'YYYY-MM', min, data, turnoId, creatoIl }     → ore spese per un giorno "Recupero ore"
   Internamente le ore sono sempre gestite in MINUTI.                                */
var _SALV_ORE_GIORNO_DEFAULT = 6;
// Giorno di licenza generato dal salvadanaio (etichette condivise)
var _RECUPERO_ORE_COD = 'RECUPERO ORE';
var _RECUPERO_ORE_LABEL = '\uD83D\uDD04 Recupero ore';  // 🔄 Recupero ore
var _RECUPERO_ORE_SHORT = 'RO';
var _TURNI_MULTI_MAX = 180; // protezione UI/sync: massimo 180 assegnazioni in una sola operazione

function oreGiornoLicenza() {
  var v = parseFloat(lsG('ct_straord_ore_giorno', null));
  if (!v || v <= 0) v = _SALV_ORE_GIORNO_DEFAULT;
  return v;
}

function _minLabel(min) {
  min = Math.max(0, Math.round(Number(min) || 0));
  return Math.floor(min / 60) + 'h ' + ('0' + (min % 60)).slice(-2) + 'm';
}
function _minDaOre(v) { return Math.max(0, Math.round(parseFloat(v || 0) * 60)); }
function _salvMeseCorrente() {
  var n = new Date();
  return n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2);
}
function _salvMeseLabel(mesePfx) {
  var p = String(mesePfx || '').split('-');
  if (p.length < 2) return mesePfx || '';
  var mN = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno',
            'Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
  return (mN[parseInt(p[1], 10) - 1] || p[1]) + ' ' + p[0];
}
/* §36 — Normalizzazione data in LETTURA: le voci possono arrivare in ISO
   (input date) oppure DD/MM/YYYY (import/legacy). I confronti su mese
   (`YYYY-MM`) e i render usano sempre ISO, senza riscrivere lo storage. */
function _nfNormDataISO(v){
  var s = String(v == null ? '' : v).trim();
  if(!s) return '';
  if(/^\d{4}-\d{1,2}-\d{1,2}/.test(s)){
    var p = s.slice(0, 10).split('-');
    return p[0] + '-' + ('0' + parseInt(p[1], 10)).slice(-2) + '-' + ('0' + parseInt(p[2], 10)).slice(-2);
  }
  var m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/.exec(s);
  if(m){
    var y = m[3].length === 2 ? ('20' + m[3]) : m[3];
    return y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  }
  var t = Date.parse(s);
  if(!isNaN(t)){
    var d = new Date(t);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  return s;
}
function _salvVociLavoro(tutti) {
  return (tutti || []).filter(function(v){ return v && !v.kind && v.data; })
    .map(function(v){
      var d = _nfNormDataISO(v.data);
      if(!d || d === v.data) return v;
      var c = {}; for(var k in v) c[k] = v[k];
      c.data = d;
      return c;
    });
}
function _salvChiusure(tutti)    { return (tutti || []).filter(function(v){ return v && v.kind === 'chiusura' && v.mese; }); }
function _salvConsumi(tutti)     { return (tutti || []).filter(function(v){ return v && v.kind === 'consumo'; }); }

// Calcolo completo del salvadanaio (funzione pura, usata anche dai test)
function _salvCalcola(tutti, meseCorrente) {
  tutti = tutti || [];
  meseCorrente = meseCorrente || _salvMeseCorrente();
  var perMese = {};
  function bucket(mese) {
    if (!perMese[mese]) perMese[mese] = { mese: mese, minLavorate: 0, minPagate: 0, minRecupero: 0, chiuso: false, chiusoIl: '' };
    return perMese[mese];
  }
  _salvVociLavoro(tutti).forEach(function(v) {
    var b = bucket(String(v.data).slice(0, 7));
    b.minLavorate += (Number(v.ore) || 0) * 60 + (Number(v.min) || 0);
  });
  _salvChiusure(tutti).forEach(function(c) {
    var b = bucket(c.mese);
    b.minPagate   += (Number(c.minPagate)   || 0);
    b.minRecupero += (Number(c.minRecupero) || 0);
    b.chiuso = true;
    if (c.chiusoIl) b.chiusoIl = c.chiusoIl;
    // Ore lavorate al momento della chiusura: serve a capire se DOPO sono
    // state aggiunte nuove ore al mese (che tornano "da destinare").
    if (c.minLavorate !== undefined) b.minLavorateChiusura = Number(c.minLavorate) || 0;
  });
  var mesi = Object.keys(perMese).map(function(k){ return perMese[k]; })
    .sort(function(a, b){ return a.mese.localeCompare(b.mese); });
  var minRecuperoTot = 0, minPagateTot = 0;
  mesi.forEach(function(b) {
    b.minDaDestinare = Math.max(0, b.minLavorate - b.minPagate - b.minRecupero);
    // Mese mai gestito → l'app deve chiedere. Mese GIÀ chiuso ma con nuove ore
    // aggiunte dopo la chiusura → deve richiedere anche lui (altrimenti restano
    // ore "da destinare" che l'utente non riesce più a smistare).
    b.nuoveOreDopoChiusura = b.chiuso && b.minLavorateChiusura !== undefined
      ? Math.max(0, b.minLavorate - b.minLavorateChiusura) : 0;
    b.daChiedere = b.minDaDestinare > 0 && (!b.chiuso || b.nuoveOreDopoChiusura > 0);
    minRecuperoTot += b.minRecupero;
    minPagateTot   += b.minPagate;
  });
  // §40 — Saldo GLOBALE del salvadanaio su tutta la storia:
  //   recuperate (tutti i mesi chiusi) − consumate (tutti i giorni "Recupero ore")
  // Riaprendo un mese le cui ore erano già state spese il saldo può diventare
  // negativo: `minDeficit` lo espone (invece di nasconderlo con un blocco).
  var minConsumatiTot = _salvConsumi(tutti).reduce(function(a, c){ return a + (Number(c.min) || 0); }, 0);
  var minSaldoNetto = minRecuperoTot - minConsumatiTot;
  var minDisponibili = Math.max(0, minSaldoNetto);
  var minDeficit = minSaldoNetto < 0 ? Math.abs(minSaldoNetto) : 0;
  var oreG = oreGiornoLicenza();
  return {
    meseCorrente: meseCorrente,
    mesi: mesi,
    corrente: perMese[meseCorrente] || null,
    precedenti: mesi.filter(function(b){ return b.mese < meseCorrente; }),
    minRecuperoTot: minRecuperoTot,
    minConsumati: minConsumatiTot,
    minConsumatiTot: minConsumatiTot,
    minSaldoNetto: minSaldoNetto,
    minDisponibili: minDisponibili,
    minDeficit: minDeficit,
    minPagateTot: minPagateTot,
    oreGiorno: oreG,
    giorniDisponibili: Math.floor(minDisponibili / (oreG * 60))
  };
}
function salvadanaioOre(tutti) { return _salvCalcola(tutti || lsG('ct_straord', []), _salvMeseCorrente()); }

function _salvSalva(tutti) { lsS('ct_straord', tutti); _straordSyncFirebase(); }

// Registra il consumo di ore per un giorno "Recupero ore" (reversibile)
function _salvConsumoAdd(min, data, turnoId) {
  var tutti = lsG('ct_straord', []);
  var mov = {
    id: 'c' + Date.now() + Math.floor(Math.random() * 1000),
    kind: 'consumo', min: Math.max(0, Math.round(min)),
    mese: String(data || _oggi()).slice(0, 7), data: data || _oggi(),
    turnoId: turnoId || null, creatoIl: new Date().toISOString()
  };
  tutti.push(mov); _salvSalva(tutti);
  return mov;
}
function _salvConsumoRemove(movId, turnoId) {
  var out = lsG('ct_straord', []).filter(function(v) {
    if (v && v.kind === 'consumo') {
      if (movId && String(v.id) === String(movId)) return false;
      if (!movId && turnoId && String(v.turnoId) === String(turnoId)) return false;
    }
    return true;
  });
  _salvSalva(out);
}

// Chiude (o aggiorna la chiusura di) un mese: ore a pagamento + ore a recupero.
// `minPagate`/`minRecupero` sono i TOTALI del mese (non i delta): quando il mese
// è già chiuso e sono state aggiunte nuove ore, il tetto non è il residuo ma il
// totale lavorato — altrimenti l'utente non riesce più a modificare le ore e il
// mese resta con ore "da destinare" impossibili da smistare.
function salvadanaioChiudi(mesePfx, minPagate, minRecupero) {
  var s = _salvCalcola(lsG('ct_straord', []), _salvMeseCorrente());
  var b = null;
  s.mesi.forEach(function(x){ if (x.mese === mesePfx) b = x; });
  var daDestinare = b ? b.minDaDestinare : 0;
  var limite = (b && b.chiuso) ? b.minLavorate : daDestinare;
  var pag = Math.max(0, Math.round(Number(minPagate) || 0));
  var rec = Math.max(0, Math.round(Number(minRecupero) || 0));
  if (pag + rec <= 0)          return { ok: false, err: 'Inserisci almeno un\'ora da pagare o da mettere a recupero.' };
  if (pag + rec > limite)      return { ok: false, err: 'Troppe ore: il mese ha ' + _minLabel(limite) + ' lavorate in totale.' };
  var tutti = lsG('ct_straord', []).filter(function(v){ return !(v && v.kind === 'chiusura' && v.mese === mesePfx); });
  tutti.push({
    id: 'k' + Date.now(), kind: 'chiusura', mese: mesePfx,
    minPagate: pag, minRecupero: rec, chiusoIl: new Date().toISOString(),
    // fotografia delle ore lavorate: permette di distinguere le ore aggiunte
    // dopo la chiusura dalle ore già smistate.
    minLavorate: b ? b.minLavorate : 0
  });
  _salvSalva(tutti);
  return { ok: true, minPagate: pag, minRecupero: rec, minResiduo: Math.max(0, (b ? b.minLavorate : 0) - (pag + rec)) };
}

// Riapre un mese chiuso: le ore tornano "da destinare".
// §40 — La riapertura non è MAI bloccata: i giorni "Recupero ore" già creati
// restano a calendario (con il loro consumo registrato), quindi il saldo può
// andare temporaneamente in scoperto (`minDeficit`). Vietarla costringeva
// l'utente a cancellare manualmente i giorni dal calendario per poter
// correggere le ore di un mese passato.
function salvadanaioRiapriMese(mesePfx) {
  var tutti = lsG('ct_straord', []);
  var s = _salvCalcola(tutti, _salvMeseCorrente());
  var b = null;
  s.mesi.forEach(function(x){ if (x.mese === mesePfx) b = x; });
  if (!b || !b.chiuso) return { ok: false, err: 'Questo mese non risulta chiuso.' };
  var chiusura = null;
  tutti.forEach(function(v){ if (v && v.kind === 'chiusura' && v.mese === mesePfx) chiusura = v; });
  _salvSalva(tutti.filter(function(v){ return !(v && v.kind === 'chiusura' && v.mese === mesePfx); }));
  var dopo = _salvCalcola(lsG('ct_straord', []), _salvMeseCorrente());
  return {
    ok: true,
    mese: mesePfx,
    minRipristinate: chiusura ? ((Number(chiusura.minPagate) || 0) + (Number(chiusura.minRecupero) || 0)) : 0,
    minSaldoNetto: dopo.minSaldoNetto,
    minDeficit: dopo.minDeficit
  };
}

/* §40 — Dopo QUALSIASI modifica alle ore: ricalcola UI + sincronizza il cloud.
   Copre salvadanaio (disponibili/scoperto), lista e totali straordinari,
   widget Dashboard e profilo cloud. */
function _salvDopoModifica() {
  try { _straordSyncFirebase(); } catch(e){ console.warn('salv sync:', e && e.message); }
  try {
    if (typeof _nfRenderOreUI === 'function') _nfRenderOreUI();
    else if (typeof renderStraord === 'function') renderStraord();
  } catch(e){ console.warn('salv render:', e && e.message); }
}

function _salvMioPid() {
  var me0 = lsG('ct_me', null);
  var pid = parseInt(_nfMioPid(me0) || '0', 10);   // § identità: pid validato
  if (pid) return pid;
  var me = me0;
  if (!me) return 0;
  var p = lsG('ct_p', []).find(function(x) {
    return String(x.id) === String(me.id) || (me.uid && String(x.uid) === String(me.uid));
  });
  return p ? p.id : (me.id || 0);
}

// Un mese con chiusura registrata non permette di modificare/eliminare le ore
function _salvMeseChiuso(mesePfx) {
  var s = _salvCalcola(lsG('ct_straord', []), _salvMeseCorrente());
  var b = null;
  s.mesi.forEach(function(x){ if (x.mese === mesePfx) b = x; });
  return !!(b && b.chiuso);
}




function straordCambiaMese(delta) {
  var ms = _straordGetMese();
  ms.m += delta;
  if (ms.m > 11) { ms.m = 0; ms.y++; }
  if (ms.m < 0)  { ms.m = 11; ms.y--; }
  renderStraord();
}

// ── Tab switch Report (§52: il tab "Straordinari" è stato rimosso) ─────────
function switchRepTab(tab) {
  /* Vecchi collegamenti al tab Straordinari: si va alla schermata dedicata */
  if (tab === 'straord') {
    if (typeof apriSubpagStraord === 'function') { apriSubpagStraord(); return; }
    tab = 'turni';
  }
  var tabs = document.querySelectorAll('.rep-tab');
  tabs.forEach(function(t){ t.classList.toggle('active', true); });
  var turniEl = document.getElementById('rep-tab-turni');
  if (turniEl) turniEl.style.display = '';
  renderRep();
  // Micro-transizione GPU (solo transform/opacity) sul pannello attivo
  if (turniEl) {
    turniEl.classList.remove('rep-panel-in');
    void turniEl.offsetWidth; // reflow per riavviare l'animazione
    turniEl.classList.add('rep-panel-in');
    setTimeout(function(){ turniEl.classList.remove('rep-panel-in'); }, 340);
  }
}

var _STRAORD_TIPI = {
  ordinario:   { label:'Ordinario',   color:'var(--blue)',   icon:'⏱️' },
  festivo:     { label:'Festivo',     color:'var(--gold)',   icon:'🎉' },
  notturno:    { label:'Notturno',    color:'#9c27b0',       icon:'🌙' },
  reperibilita:{ label:'Reperibilità',color:'var(--teal)',   icon:'📡' }
};

function renderStraord() {
  var ms = _straordGetMese();
  var mesi = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno',
              'Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
  var lbl = document.getElementById('straord-mese-lbl');
  if (lbl) lbl.textContent = mesi[ms.m] + ' ' + ms.y;

  var tutti = lsG('ct_straord', []);
  var mesePfx = ms.y + '-' + ('0'+(ms.m+1)).slice(-2);
  var voci = _salvVociLavoro(tutti).filter(function(v){ return v.data && v.data.startsWith(mesePfx); });
  voci.sort(function(a,b){ return a.data > b.data ? 1 : -1; });

  // Totale minuti
  var totMin = voci.reduce(function(acc,v){ return acc + (v.ore||0)*60 + (v.min||0); }, 0);
  var totH = Math.floor(totMin/60), totM = totMin%60;

  var totEl = document.getElementById('straord-totale-hdr');
  if (totEl) totEl.textContent = totH + 'h ' + ('0'+totM).slice(-2) + 'm';

  // Stato chiusura del mese visualizzato (salvadanaio)
  var nettoEl = document.getElementById('straord-netto-hdr');
  if (nettoEl) {
    var _bM = null;
    _salvCalcola(tutti, _salvMeseCorrente()).mesi.forEach(function(x){ if (x.mese === mesePfx) _bM = x; });
    if (_bM && (_bM.minPagate || _bM.minRecupero)) {
      nettoEl.innerHTML = '💰 ' + _minLabel(_bM.minPagate) + ' a pagamento &middot; '
        + '🔄 ' + _minLabel(_bM.minRecupero) + ' a recupero'
        + (_bM.minDaDestinare > 0 ? ' &middot; da destinare ' + _minLabel(_bM.minDaDestinare) : '');
    } else {
      nettoEl.textContent = '';
    }
  }

  // Cards per tipo
  var contatori = {};
  voci.forEach(function(v){
    var t = v.tipo || 'ordinario';
    if (!contatori[t]) contatori[t] = 0;
    contatori[t] += (v.ore||0)*60 + (v.min||0);
  });
  var cardsEl = document.getElementById('straord-cards');
  if (cardsEl) {
    if (!Object.keys(contatori).length) {
      cardsEl.innerHTML = '<div style="grid-column:1/-1;padding:16px;text-align:center;color:var(--txt2);font-size:13px">Nessuno straordinario questo mese</div>';
    } else {
      cardsEl.innerHTML = Object.keys(contatori).map(function(t){
        var m = contatori[t];
        var h = Math.floor(m/60), mm = m%60;
        var cfg = _STRAORD_TIPI[t] || { label:t, color:'var(--blue)', icon:'⏱️' };
        return '<div style="background:var(--card);border:1px solid var(--border);border-radius:14px;padding:14px">'
          + '<div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.6px;color:var(--txt2);margin-bottom:4px">' + cfg.icon + ' ' + cfg.label + '</div>'
          + '<div style="font-size:22px;font-weight:900;color:' + cfg.color + '">' + h + 'h ' + ('0'+mm).slice(-2) + 'm</div>'
          + '</div>';
      }).join('');
    }
  }

  // Lista dettaglio con modifica/elimina
  var detEl = document.getElementById('straord-detail');
  if (detEl) {
    if (!voci.length) {
      detEl.innerHTML = '<div style="padding:20px;text-align:center;color:var(--txt2);font-size:13px">Nessuna voce — tocca + Aggiungi</div>';
    } else {
      var gN = ['Dom','Lun','Mar','Mer','Gio','Ven','Sab'];
      detEl.innerHTML = voci.map(function(v){
        var d = new Date(v.data + 'T00:00:00');
        var dLabel = gN[d.getDay()] + ' ' + d.getDate() + '/' + (d.getMonth()+1) + '/' + d.getFullYear();
        var hStr = (v.ore||0) + 'h ' + ('0'+(v.min||0)).slice(-2) + 'm';
        var cfg = _STRAORD_TIPI[v.tipo] || { label:v.tipo||'Ordinario', color:'var(--blue)', icon:'⏱️' };
        return '<div class="straord-row">'
          + '<div style="flex:1;min-width:0">'
          + '<div style="font-size:13px;font-weight:700;color:var(--txt)">' + dLabel + '</div>'
          + '<div style="font-size:11px;margin-top:2px">'
          + '<span style="color:' + cfg.color + ';font-weight:700">' + cfg.icon + ' ' + cfg.label + '</span>'
          + (v.note ? '<span style="color:var(--txt2)"> — ' + v.note + '</span>' : '')
          + '</div>'
          + '</div>'
          + '<div style="font-size:16px;font-weight:900;color:var(--blue);flex-shrink:0;margin-right:8px">' + hStr + '</div>'
          + '<div style="display:flex;flex-direction:column;gap:4px;flex-shrink:0">'
          + '<button onclick="modificaStraord(\'' + v.id + '\')" class="straord-act-btn" style="color:var(--blue)">✏️</button>'
          + '<button onclick="eliminaStraord(\'' + v.id + '\')" class="straord-act-btn" style="color:var(--red)">🗑️</button>'
          + '</div>'
          + '</div>';
      }).join('');
    }
  }

  // Aggiorna anche il widget dashboard
  var me = lsG('ct_me', null);
  if (me && typeof renderWidgetProssimo === 'function') renderWidgetProssimo(me);
  // Salvadanaio ore (mese in corso, arretrati, disponibili, pagamenti)
  if (typeof renderSalvadanaio === 'function') renderSalvadanaio();
}

/* ── UI: sezione Salvadanaio (tab Straordinari) ───────────────── */

// Riga di un mese del salvadanaio
function _salvMeseHtml(b, isCorrente) {
  var out = '<div class="salv-card">';
  out += '<div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px">'
      +  '<strong style="font-size:13px;color:var(--txt)">' + (isCorrente ? 'Mese in corso · ' : '') + _salvMeseLabel(b.mese) + '</strong>'
      +  (b.chiuso ? '<span class="salv-badge ok">chiuso</span>' : (isCorrente ? '' : '<span class="salv-badge warn">da chiudere</span>'))
      +  '</div>';
  out += '<div style="font-size:12px;color:var(--txt2);margin-top:5px;line-height:1.6">'
      +  'Lavorate <strong style="color:var(--txt)">' + _minLabel(b.minLavorate) + '</strong> · '
      +  'Da destinare <strong style="color:var(--gold)">' + _minLabel(b.minDaDestinare) + '</strong> · '
      +  'A recupero <strong style="color:var(--teal)">' + _minLabel(b.minRecupero) + '</strong> · '
      +  'Pagate <strong style="color:var(--blue)">' + _minLabel(b.minPagate) + '</strong></div>';
  var btns = '';
  if (b.minDaDestinare > 0) {
    btns += '<button class="btn btn-p btn-xs" style="width:auto" onclick="apriChiusuraMese(\'' + b.mese + '\')">'
          + (b.chiuso ? 'Destina il resto' : 'Chiudi mese') + '</button>';
  }
  if (b.chiuso) btns += '<button class="btn btn-g btn-xs" style="width:auto" onclick="riapriMeseSalvadanaio(\'' + b.mese + '\')">Riapri</button>';
  if (btns) out += '<div style="display:flex;gap:8px;margin-top:9px;flex-wrap:wrap">' + btns + '</div>';
  return out + '</div>';
}

// Anteprima e righe del salvadanaio: chiamata da renderStraord()
function renderSalvadanaio() {
  var s = salvadanaioOre();
  var deficit = s.minDeficit || 0;
  var hd = document.getElementById('salv-hd-tot');
  if (hd) {
    if (deficit > 0) {
      hd.textContent = 'scoperto ' + _minLabel(deficit);
      hd.style.color = 'var(--red)';
      hd.style.fontWeight = '800';
    } else {
      hd.textContent = 'disponibili ' + _minLabel(s.minDisponibili);
      hd.style.color = '';
      hd.style.fontWeight = '';
    }
  }
  var w = document.getElementById('wstr-salv-val');
  if (w) {
    if (deficit > 0) { w.textContent = '-' + _minLabel(deficit); w.style.color = 'var(--red)'; }
    else { w.textContent = _minLabel(s.minDisponibili); w.style.color = ''; }
  }

  // 1. Ore disponibili + creazione giorno "Recupero ore"
  var el1 = document.getElementById('salv-disponibili');
  if (el1) {
    // ── Cruscotto visivo: barra solida + chip colorati (M3 Expressive) ──
    var b = s.corrente;
    var lav = b ? (b.minLavorate || 0) : 0;
    var segR = lav > 0 ? Math.round((b.minRecupero || 0) / lav * 100) : 0;
    var segD = lav > 0 ? Math.round((b.minDaDestinare || 0) / lav * 100) : 0;
    var segP = Math.max(0, 100 - segR - segD);
    var pagateTot = (s.mesi || []).reduce(function(a, x){ return a + (x.minPagate || 0); }, 0);
    var dash =
      '<div class="salv-dash">'
      + '<div class="wstr-bar-wrap" style="height:10px;display:flex">'
      +   '<div class="wstr-bar-fill" style="width:' + segR + '%;background:var(--teal)"></div>'
      +   '<div class="wstr-bar-fill" style="width:' + segD + '%;background:var(--gold)"></div>'
      +   '<div class="wstr-bar-fill" style="width:' + segP + '%;background:var(--blue)"></div>'
      + '</div>'
      + '<div class="salv-chips">'
      +   '<span class="salv-chip" style="--c:var(--txt)">🕑 Lavorate <b>' + _minLabel(lav) + '</b></span>'
      +   '<span class="salv-chip" style="--c:var(--gold)">🎯 Da destinare <b>' + _minLabel(b ? b.minDaDestinare : 0) + '</b></span>'
      +   '<span class="salv-chip" style="--c:var(--blue)">💰 A pagamento <b>' + _minLabel(pagateTot) + '</b></span>'
      +   '<span class="salv-chip" style="--c:var(--teal)">🌴 Giorni RO <b>' + s.giorniDisponibili + '</b></span>'
      + '</div>'
      + '</div>';
    // §40 — Avviso discreto (non bloccante) quando il saldo è in scoperto
    var warn = deficit > 0
      ? '<div class="salv-deficit" role="status">'
        + '<span style="font-size:15px;line-height:1.1;flex-shrink:0">⚠️</span>'
        + '<span>Saldo in scoperto di <strong>' + _minLabel(deficit) + '</strong>'
        + ' (riaperti/modificati mesi con ore già spese in giorni <em>Recupero ore</em>):'
        + ' richiudi il mese o accumula nuove ore per compensare.</span></div>'
      : '';
    var puoCreare = s.minDisponibili >= s.oreGiorno * 60;
    var btnAttr = puoCreare ? 'style="width:100%"' : 'style="width:100%;opacity:.45" disabled';
    el1.innerHTML = dash
      + '<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.6px;color:var(--txt2);margin-top:4px">Disponibili per recupero</div>'
    + '<div style="font-size:26px;font-weight:900;line-height:1.15;color:' + (deficit > 0 ? 'var(--red)' : 'var(--teal)') + '">' + _minLabel(s.minDisponibili) + '</div>'
    + '<div style="font-size:11px;color:var(--txt2);margin-bottom:10px">= ' + s.giorniDisponibili + ' '
    +   (s.giorniDisponibili === 1 ? 'giorno' : 'giorni') + ' di licenza &middot; 1 giorno = ' + s.oreGiorno + 'h</div>'
    + '<button class="btn btn-p btn-sm" ' + btnAttr + ' onclick="apriCreaGiornoRecupero()">🔄 Crea giorno "Recupero ore"</button>'
    + '<button class="btn btn-g btn-sm" style="width:100%;margin-top:8px" onclick="apriPermessoOrario()">⏱️ Usa permesso orario</button>'
    + (puoCreare ? '' : '<div style="font-size:10.5px;color:var(--txt2);margin-top:6px">Servono ' + _minLabel(s.oreGiorno * 60) + ' per un nuovo giorno &ldquo;Recupero ore&rdquo;.</div>')
    + warn
    + '<div style="display:flex;align-items:center;gap:8px;margin-top:10px">'
    +   '<span style="font-size:11px;color:var(--txt2)">Ore per 1 giorno</span>'
    +   '<input type="number" class="fc" id="salv-ore-giorno" min="1" max="12" step="1" value="' + s.oreGiorno + '" onchange="salvaOreGiorno()" style="width:72px;text-align:center">'
    + '</div>';
  }

  // 2. Mese in corso
  var el2 = document.getElementById('salv-mese-corrente');
  if (el2) {
    el2.innerHTML = '<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.6px;color:var(--txt2);margin-bottom:8px">Mese in corso</div>'
      + (s.corrente ? _salvMeseHtml(s.corrente, true)
                    : '<div style="font-size:12px;color:var(--txt2)">Nessuna ora registrata in ' + _salvMeseLabel(s.meseCorrente) + '</div>');
  }

  // 3. Mesi precedenti (arretrato)
  var el3 = document.getElementById('salv-mesi-passati');
  if (el3) {
    el3.innerHTML = '<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.6px;color:var(--txt2);margin-bottom:8px">Mesi precedenti</div>'
      + (s.precedenti.length ? s.precedenti.map(function(b){ return _salvMeseHtml(b, false); }).join('')
                             : '<div style="font-size:12px;color:var(--txt2)">Nessun mese precedente</div>');
  }

  // 4. Storico pagamenti (le ore pagate escono dal salvadanaio)
  var el4 = document.getElementById('salv-pagati');
  if (el4) {
    var pagati = s.mesi.filter(function(b){ return b.minPagate > 0; });
    el4.innerHTML = '<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.6px;color:var(--txt2);margin-bottom:8px">Pagamenti</div>'
      + (pagati.length
          ? pagati.map(function(b){
              return '<div style="display:flex;align-items:center;justify-content:space-between;font-size:12px;color:var(--txt2);padding:4px 0">'
                + '<span>' + _salvMeseLabel(b.mese) + '</span>'
                + '<strong style="color:var(--blue)">💰 ' + _minLabel(b.minPagate) + '</strong></div>';
            }).join('')
          : '<div style="font-size:12px;color:var(--txt2)">Nessuna ora messa a pagamento</div>');
  }
}


// Impostazione: ore necessarie per generare 1 giorno di licenza
function salvaOreGiorno() {
  var el = document.getElementById('salv-ore-giorno');
  var v = parseFloat((el || {}).value || '6');
  if (!v || v <= 0) v = _SALV_ORE_GIORNO_DEFAULT;
  lsS('ct_straord_ore_giorno', v);
  toast('1 giorno "Recupero ore" = ' + v + 'h', 'ok');
  renderSalvadanaio();
}

// Crea un giorno di licenza "Recupero ore" spendendo le ore del salvadanaio
function apriCreaGiornoRecupero() {
  var s = salvadanaioOre();
  var ore = oreGiornoLicenza();
  if (!_salvMioPid()) { toast('Profilo non disponibile', 'err'); return; }
  if (s.minDisponibili < ore * 60) {
    toast('Servono ' + _minLabel(ore * 60) + ' nel salvadanaio: disponibili ' + _minLabel(s.minDisponibili), 'err');
    return;
  }
  var d = document.getElementById('rec-data');
  if (d) d.value = '';
  apriDatePicker('rec-data', 'rec-data-lbl');
}

function confermaGiornoRecupero(ds) {
  ds = ds || ((document.getElementById('rec-data') || {}).value || '');
  if (!ds) return;
  var ore = oreGiornoLicenza();
  var pid = _salvMioPid();
  if (!pid) { toast('Profilo non disponibile', 'err'); return; }
  var me = lsG('ct_me', null);
  var p = lsG('ct_p', []).find(function(x){ return String(x.id) === String(pid); });
  var nome = (p && p.nome) || (me ? ((me.cognome || '') + ' ' + (me.nome || '')).trim() : '');
  var t = {
    id: Date.now(), pid: pid, pnome: nome, data: ds, tipo: 'licenza',
    orario: 'Recupero ore', note: 'Giorno generato dal salvadanaio straordinari',
    codice: 'RECUPERO ORE', categoria_evento: 'personale',
    recuperoOre: true, oreRecupero: ore
  };
  if (!applicaMovimentiTurno(t)) return;   // verifica e scala le ore del salvadanaio
  var T = lsG('ct_t', []);
  T.push(t);
  lsS('ct_t', T);
  if (window.FirebaseModule) window.FirebaseModule.saveTurni(T);
  renderTurni(); renderOggi(); stats(); aggiornaWidget(); renderPermessiStudio();
  if (typeof renderCal === 'function') renderCal();
  renderStraord();
  toast('Giorno "Recupero ore" creato: ' + fmtD(ds) + ' (' + ore + 'h)', 'ok');
  haptic('success');
}

// Riapre un mese chiuso (le ore tornano da destinare)
function riapriMeseSalvadanaio(mesePfx) {
  ctConfirm('Riaprire <strong>' + _salvMeseLabel(mesePfx) + '</strong>?<br>Le ore del mese tornano "da destinare".',
    { title: 'Riapri mese', ico: '🐷', ok: 'Riapri' }).then(function(ok) {
    if (!ok) return;
    var r = salvadanaioRiapriMese(mesePfx);
    if (!r.ok) { toast(r.err, 'err'); return; }
    _salvDopoModifica();
    if (r.minDeficit > 0) toast('Mese riaperto · saldo in scoperto di ' + _minLabel(r.minDeficit), 'ok');
    else toast('Mese riaperto', 'ok');
  });
}
/* ══ §47 · PERMESSI ORARI — scala ore/minuti parziali dal salvadanaio ═══
   Non sostituiscono il turno: sono consumi (kind:'consumo') con flag
   `permessoOrario`, quindi `_salvCalcola()` li detrae automaticamente. */

function _permessiOrarioGiorno(ds){
  try {
    var iso = (_nfNormDataISO(ds) || '').slice(0, 10);
    return (lsG('ct_straord', []) || []).filter(function(v){
      return v && v.kind === 'consumo' && v.permessoOrario === true &&
             (_nfNormDataISO(v.data) || '').slice(0, 10) === iso;
    });
  } catch(e){ return []; }
}

function apriPermessoOrario(ds){
  var data = ds || (function(){
    var n = new Date();
    return n.getFullYear() + '-' + ('0'+(n.getMonth()+1)).slice(-2) + '-' + ('0'+n.getDate()).slice(-2);
  })();
  var dEl = document.getElementById('po-data'); if(dEl) dEl.value = data;
  var lEl = document.getElementById('po-data-lbl');
  if(lEl){ lEl.textContent = data.split('-').reverse().join('/'); lEl.style.color = 'var(--txt)'; }
  var oEl = document.getElementById('po-ore'); if(oEl) oEl.value = '0';
  var mEl = document.getElementById('po-min'); if(mEl) mEl.value = '0';
  var nEl = document.getElementById('po-note'); if(nEl) nEl.value = '';
  _poPreview();
  openM('m-permesso-orario');
}

function _poMinuti(){
  var o = parseInt((document.getElementById('po-ore')||{}).value || '0', 10);
  var m = parseInt((document.getElementById('po-min')||{}).value || '0', 10);
  if(isNaN(o) || o < 0) o = 0;
  if(o > 8) o = 8;
  if(isNaN(m) || m < 0) m = 0;
  return o * 60 + m;
}

function _poPreview(){
  var el = document.getElementById('po-preview');
  if(!el) return;
  var s = (typeof salvadanaioOre === 'function') ? salvadanaioOre() : { minDisponibili: 0 };
  var richiesti = _poMinuti();
  var dopo = (s.minDisponibili || 0) - richiesti;
  var ok = richiesti > 0 && dopo >= 0;
  el.innerHTML = '<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.6px;color:var(--txt2)">Saldo salvadanaio</div>'
    + '<div style="display:flex;align-items:baseline;gap:8px;margin-top:4px;flex-wrap:wrap">'
    +   '<span style="font-size:16px;font-weight:800;color:var(--txt)">' + _minLabel(s.minDisponibili || 0) + '</span>'
    +   '<span style="color:var(--txt2)">→</span>'
    +   '<span style="font-size:16px;font-weight:900;color:' + (dopo < 0 ? 'var(--red)' : 'var(--teal)') + '">' + _minLabel(Math.max(0, dopo)) + '</span>'
    +   (richiesti ? '<span style="font-size:11px;color:var(--txt2)">(-' + _minLabel(richiesti) + ')</span>' : '')
    + '</div>'
    + (richiesti > 0 && dopo < 0
        ? '<div style="font-size:11px;color:var(--red);margin-top:4px">Ore insufficienti: disponibili ' + _minLabel(s.minDisponibili || 0) + '</div>'
        : '');
  el.classList.toggle('po-warn', richiesti > 0 && dopo < 0);
  el.classList.toggle('po-ok', ok);
}

function salvaPermessoOrario(){
  var ds = ((document.getElementById('po-data')||{}).value || '').trim();
  var minuti = _poMinuti();
  var note = String((document.getElementById('po-note')||{}).value || '').trim();
  if(!ds){ toast('Seleziona la data del permesso', 'err'); return; }
  if(minuti <= 0){ toast('Indica almeno 15 minuti da scalare', 'err'); return; }
  var s = salvadanaioOre();
  if((s.minDisponibili || 0) < minuti){
    toast('Salvadanaio insufficiente: disponibili ' + _minLabel(s.minDisponibili || 0), 'err');
    return;
  }
  var iso = (_nfNormDataISO(ds) || ds).slice(0, 10);
  var tutti = lsG('ct_straord', []);
  tutti.push({
    id: 'p' + Date.now() + Math.floor(Math.random() * 1000),
    kind: 'consumo', permessoOrario: true,
    min: Math.round(minuti), mese: iso.slice(0, 7), data: iso,
    note: note, creatoIl: new Date().toISOString()
  });
  _salvSalva(tutti);        // scrive + sincronizza su Firestore
  _salvDopoModifica();      // ricalcola salvadanaio, straordinari, widget
  if(typeof renderCal === 'function') renderCal();
  closeM('m-permesso-orario');
  try { haptic('success'); } catch(e){}
  toast('Permesso orario di ' + _minLabel(minuti) + ' registrato', 'ok');
}

function eliminaPermessoOrario(id){
  ctConfirm('Eliminare questo permesso orario?<br>Le ore tornano subito disponibili.',
    { title:'Elimina permesso', ico:'⏱️', ok:'Elimina', danger:true }).then(function(ok){
    if(!ok) return;
    _salvConsumoRemove(id);
    _salvDopoModifica();
    if(typeof renderCal === 'function') renderCal();
    toast('Permesso orario eliminato: ore ripristinate', 'ok');
  });
}

/* ── §50 · Router delle schermate dedicate (figlie di `.cont`) ───────────
   Le due schermate sono vere `.pag`: si mostrano come le altre tab, con la
   Bottom Bar che resta su Impostazioni. Nessuno spostamento di DOM a runtime:
   il contenuto reale (`#rep-tab-straord`, `#sec-ferie`) è già dentro di loro. */
function _subpagMostra(id){
  document.querySelectorAll('.pag').forEach(function(p){ p.classList.remove('on'); });
  var t = document.getElementById(id);
  if(t){
    t.classList.add('on');                 // stessa classe attiva usata da vaiBN()
    /* nessun display:none inline deve sopravvivere */
    try { t.style.display = ''; t.style.removeProperty('display'); } catch(e){}
  }
  document.querySelectorAll('.bn-item').forEach(function(b){ b.classList.remove('on'); });
  var bn = document.getElementById('bn-imp');
  if(bn) bn.classList.add('on');
  var cont = document.querySelector('.cont');
  if(cont) cont.scrollTop = 0;
  window._subpagAttiva = id;
}

/* Se per qualsiasi motivo il contenuto non viene renderizzato, mostra un
   messaggio: MAI uno schermo completamente bianco. */
function _subpagFallback(bodyId, msg){
  try {
    var body = document.getElementById(bodyId);
    if(!body) return;
    var vis = 0;
    for(var i = 0; i < body.children.length; i++){
      var c = body.children[i];
      if(c.style.display !== 'none' && getComputedStyle(c).display !== 'none') vis++;
    }
    var old = body.querySelector('.subpag-empty');
    if(vis > 0){ if(old) old.remove(); return; }
    if(old) return;
    var d = document.createElement('div');
    d.className = 'subpag-empty';
    d.textContent = msg || 'Nessun dato disponibile al momento.';
    body.appendChild(d);
  } catch(e){}
}

function apriSubpagStraord(){
  _subpagMostra('subpag-straord');
  try { renderStraord(); } catch(e){ console.error('[subpag-straord] renderStraord:', e); }
  try { renderSalvadanaio(); } catch(e){ console.error('[subpag-straord] renderSalvadanaio:', e); }
  try { if(typeof _nfRenderOreUI === 'function') _nfRenderOreUI(); } catch(e){ console.error('[subpag-straord] _nfRenderOreUI:', e); }
  _subpagFallback('subpag-straord-body', 'Nessuno straordinario registrato. Usa + Aggiungi per iniziare.');
  try { if(navigator.vibrate) navigator.vibrate(6); } catch(e){}
}

function apriSubpagFerie(){
  _subpagMostra('subpag-ferie');
  try { renderFeriePool(); } catch(e){ console.error('[subpag-ferie] renderFeriePool:', e); }
  try { renderPermessiStudio(); } catch(e){ console.error('[subpag-ferie] renderPermessiStudio:', e); }
  _subpagFallback('subpag-ferie-body', 'Nessun saldo ferie configurato. Aggiungi un anno per iniziare.');
  try { if(navigator.vibrate) navigator.vibrate(6); } catch(e){}
}

/* §51 — esposizione esplicita su window (gli onclick sono attributi HTML) */
window.apriSubpagStraord = apriSubpagStraord;
window.apriSubpagFerie   = apriSubpagFerie;
window.chiudiSubpagImp   = chiudiSubpagImp;
window.apriSubpag        = apriSubpag;
window.chiudiSubpag      = chiudiSubpag;

function chiudiSubpagImp(){
  window._subpagAttiva = null;
  if(typeof vaiBN === 'function') vaiBN('imp', 99);
}

/* Compatibilità con le chiamate esistenti (`apriSubpag('straord'|'ferie')`) */
function apriSubpag(name){ return (name === 'ferie') ? apriSubpagFerie() : apriSubpagStraord(); }
function chiudiSubpag(){ if(window._subpagAttiva) chiudiSubpagImp(); }
/* Il vecchio spostamento dinamico non serve più (contenuto statico) */
function _subpagSposta(){}

/* ══════════════════════════════════════════════════════════════════════
   §54 · SUPERADMIN — ACCESSO FANTASMA (UID-LOCKED) + TELECOMANDO GLOBALE
   ----------------------------------------------------------------------
   · Nessuna voce statica in index.html: la riga "Console Superadmin" viene
     iniettata in `#pag-imp` SOLO se l'UID Firebase corrisponde a quello
     autorizzato (il ruolo del profilo resta `comandante`, intatto).
   · `superadmin.js` è caricato in modo lazy alla prima apertura: tutti gli
     altri utenti non scaricano nemmeno il file e non vedono alcun elemento.
   · `config/app` (banner, manutenzione, forceReload) viene letto da TUTTI
     i client in modo leggero e non bloccante (try/catch: documento assente
     = nessun effetto).
   ══════════════════════════════════════════════════════════════════════ */
var CT_SUPERADMIN_UID = '37YGzwsnLMRbsNEhi5sgzVP5Ixx1';
/* Suffisso di release "silenziosa": allineato ai `?v=` di index.html e al
   CACHE_NAME del service worker. NON tocca CT_APP_VERSION / CT_CHANGELOG. */
var CT_ASSET_TAG = '5.17.0';

function _saUid(){
  try {
    if(window._fbAuth && window._fbAuth.currentUser && window._fbAuth.currentUser.uid)
      return String(window._fbAuth.currentUser.uid);
  } catch(e){}
  var s = lsG('ct_session', null);
  return (s && s.userId) ? String(s.userId) : '';
}
function _saIsSuperAdmin(){ return _saUid() === CT_SUPERADMIN_UID; }

/* Riga Inset Grouped SUBITO SOTTO il profilo — solo per l'UID autorizzato.
   Inserita dentro l'isola "Profilo e Reparto", subito dopo la card del
   profilo (e il suo corpo espandibile), prima della voce Password: è la
   prima cosa che si vede aprendo Impostazioni. */
function _saSettingsRowHtml(){
  return '<div class="m3-row-ico" style="background:rgba(212,175,55,.16)">\uD83D\uDEE1\uFE0F</div>'
    + '<div class="m3-row-body"><div class="m3-row-title">Console Superadmin</div>'
    + '<div class="m3-row-sub">Controllo globale Firebase</div></div>'
    + '<div class="m3-row-right">\u203A</div>';
}
function _saInjectSettingsRow(){
  if(!_saIsSuperAdmin()){ _saRemoveSettingsRow(); return; }   // self-heal: mai tracce per altri
  if(document.getElementById('sa-imp-row')) return;   // anti-duplicato
  var pag = document.getElementById('pag-imp');
  if(!pag) return;
  var row = document.createElement('div');
  row.className = 'm3-row tap';
  row.id = 'sa-imp-row';
  row.setAttribute('data-sa-open', '1');
  row.setAttribute('role', 'button');
  row.setAttribute('tabindex', '0');
  row.innerHTML = _saSettingsRowHtml();
  /* Punto di aggancio: dopo il blocco Profilo (card + form espandibile) */
  var anchor = document.getElementById('imp-profilo-body') ||
               document.getElementById('imp-profilo-card');
  if(anchor && anchor.parentNode){
    if(anchor.nextSibling) anchor.parentNode.insertBefore(row, anchor.nextSibling);
    else anchor.parentNode.appendChild(row);
    return;
  }
  /* Fallback: primo gruppo di Impostazioni */
  var firstGroup = pag.querySelector ? pag.querySelector('.m3-list-group') : null;
  if(firstGroup && firstGroup.parentNode){
    if(firstGroup.firstChild) firstGroup.insertBefore(row, firstGroup.firstChild);
    else firstGroup.appendChild(row);
    return;
  }
  if(pag.firstChild) pag.insertBefore(row, pag.firstChild);
  else pag.appendChild(row);
}
/* ── §56 · Badge rosso delle richieste di reset password (solo Superadmin) ── */
function _saResetBadge(n){
  var row = document.getElementById('sa-imp-row');
  if(!row) return;
  var badge = document.getElementById('sa-reset-badge');
  if(!badge){
    badge = document.createElement('span');
    badge.id = 'sa-reset-badge';
    badge.className = 'sa-reset-badge';
    badge.setAttribute('aria-label', 'Richieste reset password');
    var right = row.querySelector ? row.querySelector('.m3-row-right') : null;
    if(right && right.parentNode) right.parentNode.insertBefore(badge, right);
    else row.appendChild(badge);
  }
  var num = Number(n) || 0;
  badge.textContent = num > 99 ? '99+' : String(num);
  badge.style.display = num > 0 ? 'inline-flex' : 'none';
}
function _saCountReset(){
  if(!_saIsSuperAdmin()) return;
  if(!window._fbGetDocs || !window._fbCollection || !window._fbDb) return;
  try {
    window._fbGetDocs(window._fbCollection(window._fbDb, 'richieste_reset'))
      .then(function(snap){
        var n = 0;
        snap.forEach(function(d){
          var v = (d && d.data) ? (d.data() || {}) : {};
          if(String(v.stato || '') === 'pending') n++;
        });
        _saResetBadge(n);
      }).catch(function(){ /* offline o regole non ancora distribuite */ });
  } catch(e){}
}
window._saResetBadge = _saResetBadge;
window._saCountReset = _saCountReset;

/* Rimozione (logout / cambio account): nessuna traccia lasciata nel DOM */
function _saRemoveSettingsRow(){
  var row = document.getElementById('sa-imp-row');
  if(row && row.parentNode) row.parentNode.removeChild(row);
  var title = document.getElementById('sa-imp-title');
  if(title && title.parentNode) title.parentNode.removeChild(title);
}
/* Apertura a prova di blocco: click in fase di cattura + tastiera.
   Funziona anche se l'handler inline venisse intercettato da un layer. */
var _saRowBound = false;
function _saBindOpenRow(){
  if(_saRowBound || !document || !document.addEventListener) return;
  _saRowBound = true;
  document.addEventListener('click', function(e){
    try{
      var t = e.target;
      if(!t || !t.closest) return;
      if(!t.closest('#sa-imp-row')) return;
      if(e.preventDefault) e.preventDefault();
      if(e.stopPropagation) e.stopPropagation();
      apriConsoleSuperadmin();
    }catch(err){ console.warn('[superadmin] row click:', err); }
  }, true);
  document.addEventListener('keydown', function(e){
    try{
      if(e.key !== 'Enter' && e.key !== ' ') return;
      var t = e.target;
      if(!t || !t.closest || !t.closest('#sa-imp-row')) return;
      if(e.preventDefault) e.preventDefault();
      apriConsoleSuperadmin();
    }catch(err){}
  }, true);
}

/* Caricamento lazy del modulo: nessun download per gli altri utenti */
function _saLoadModule(cb){
  if(window.CTSuperadmin && typeof window.CTSuperadmin.open === 'function'){ cb(); return; }
  var existing = document.getElementById('sa-module-script');
  if(existing){
    existing.addEventListener('load', function(){ try { cb(); } catch(e){} });
    return;
  }
  var s = document.createElement('script');
  s.id = 'sa-module-script';
  s.async = true;
  s.src = './superadmin.js?v=' + encodeURIComponent(CT_ASSET_TAG);
  s.onload = function(){ try { cb(); } catch(e){ console.error('[superadmin] init:', e); } };
  s.onerror = function(){
    try { toast('Console Superadmin non disponibile (verifica la connessione)', 'err'); } catch(e){}
  };
  document.head.appendChild(s);
}

function _subpagSuperadminMostra(){
  _subpagMostra('subpag-superadmin');
  try { if(navigator.vibrate) navigator.vibrate(6); } catch(e){}
}

function apriConsoleSuperadmin(){
  if(!_saIsSuperAdmin()) return;          // nessuna traccia per gli altri
  _saLoadModule(function(){
    _subpagSuperadminMostra();
    try {
      if(window.CTSuperadmin && typeof window.CTSuperadmin.open === 'function') window.CTSuperadmin.open();
      else toast('Modulo Console non disponibile', 'err');
    } catch(e) {
      console.error('[superadmin] open:', e);
      toast('Errore apertura Console: ' + (e && e.message ? e.message : e), 'err');
    }
  });
}


/* ── §54 · Telecomando globale: lettura non bloccante di /config/app ─── */
function _saRemoteConfig(){
  if(!window._fbGetDoc || !window._fbDoc || !window._fbDb) return Promise.resolve(null);
  return window._fbGetDoc(window._fbDoc(window._fbDb, 'config', 'app'))
    .then(function(snap){
      if(!snap || typeof snap.exists !== 'function' || !snap.exists()) return null;
      return snap.data() || null;
    })
    .catch(function(){ return null; });   // documento assente/offline → nessun effetto
}

/* Banner globale in cima alla Dashboard (testo sanitizzato con ctEsc) */
function _saBanner(cfg){
  var attivo = cfg && cfg.bannerAttivo === true && String(cfg.bannerTesto || '').trim() !== '';
  var old = document.getElementById('sa-global-banner');
  if(!attivo){ if(old && old.parentNode) old.parentNode.removeChild(old); return; }
  var tipo = String(cfg.bannerTipo || 'info').toLowerCase();
  if(['info','warn','danger'].indexOf(tipo) === -1) tipo = 'info';
  var el = old;
  if(!el){
    el = document.createElement('div');
    el.id = 'sa-global-banner';
    var host = document.getElementById('pag-dash');
    if(!host) return;
    host.insertBefore(el, host.firstChild);
  }
  el.className = 'sa-banner sa-banner-' + tipo;
  el.innerHTML = '<span class="sa-banner-ico">'
    + (tipo === 'danger' ? '\u26D4' : (tipo === 'warn' ? '\u26A0\uFE0F' : '\u2139\uFE0F'))
    + '</span><span class="sa-banner-txt">' + ctEsc(String(cfg.bannerTesto || '')) + '</span>';
}

/* Modalità manutenzione: schermata pulita per tutti tranne il Superadmin */
function _saManutenzione(cfg){
  var on = !!(cfg && cfg.manutenzione === true);
  var old = document.getElementById('sa-maint-overlay');
  if(!on || _saIsSuperAdmin()){
    if(old && old.parentNode) old.parentNode.removeChild(old);
    document.documentElement.classList.remove('sa-maint-on');
    return;
  }
  document.documentElement.classList.add('sa-maint-on');
  if(old) return;
  var msg = String(cfg.manutenzioneMsg || '').trim() || 'Stiamo aggiornando C-Turni. Riprova tra qualche minuto.';
  var ov = document.createElement('div');
  ov.id = 'sa-maint-overlay';
  ov.className = 'sa-maint';
  ov.innerHTML = '<div class="sa-maint-box">'
    + '<div class="sa-maint-ico">\uD83D\uDEE0\uFE0F</div>'
    + '<div class="sa-maint-title">Manutenzione in corso</div>'
    + '<div class="sa-maint-msg">' + ctEsc(msg) + '</div>'
    + '<button type="button" class="sa-maint-btn" onclick="location.reload()">Riprova</button>'
    + '</div>';
  document.body.appendChild(ov);
}

/* Forza ricarica dei client obsoleti (una sola volta per timestamp) */
function _saForceReload(cfg){
  var ts = Number(cfg && cfg.forceReloadTs || 0);
  if(!ts) return;
  var last = 0;
  try { last = Number(localStorage.getItem('ct_last_force_reload') || 0); } catch(e){}
  if(ts <= last) return;
  try { localStorage.setItem('ct_last_force_reload', String(ts)); } catch(e){}
  if(_saIsSuperAdmin()) return;                 // non interrompe la Console
  try {
    var at = Number(sessionStorage.getItem('ct_sa_reload_at') || 0);
    if(at && (Date.now() - at) < 30000) return; // guardia anti-loop
    sessionStorage.setItem('ct_sa_reload_at', String(Date.now()));
  } catch(e){}
  setTimeout(function(){ try { location.reload(); } catch(e){} }, 500);
}

/* Boot §54: riga fantasma (solo UID) + telecomando globale (tutti) */
function _saBoot(){
  try { _saBindOpenRow(); } catch(e){ console.warn('[superadmin] bind row:', e); }
  try { _saInjectSettingsRow(); } catch(e){ console.warn('[superadmin] inject:', e); }
  try { setTimeout(function(){ try { _saCountReset(); } catch(e){} }, 900); } catch(e){}
  try {
    _saRemoteConfig().then(function(cfg){
      if(!cfg) return;
      try { _saBanner(cfg); } catch(e){}
      try { _saManutenzione(cfg); } catch(e){}
      try { _saForceReload(cfg); } catch(e){}
      /* §64 — riprogrammazione forzata delle notifiche (Telecomando) */
      try { if(typeof _nfRemoteResync === 'function') _nfRemoteResync(cfg); } catch(e){}
    });
  } catch(e){}
}

window.CT_SUPERADMIN_UID     = CT_SUPERADMIN_UID;
window._saBoot               = _saBoot;
window._saIsSuperAdmin       = _saIsSuperAdmin;
window._saRemoteConfig       = _saRemoteConfig;
window.apriConsoleSuperadmin = apriConsoleSuperadmin;
window.apriSubpagSuperadmin  = _subpagSuperadminMostra;
window._saRemoveSettingsRow  = _saRemoveSettingsRow;
window._saInjectSettingsRow  = _saInjectSettingsRow;

/* ── §47 · Collegamenti rapidi delle voci in Impostazioni ── */
function apriStraordinariCompleto(){ apriSubpagStraord(); }
function apriFerieLicenze(){ apriSubpagFerie(); }

/* ── §47 · Changelog in Impostazioni: SOLO l'ultima release ── */
function renderChangelogImp(){
  var el = document.getElementById('changelog-imp-list');
  if(!el) return;
  var ch = (typeof CT_CHANGELOG === 'object' && CT_CHANGELOG) ? CT_CHANGELOG : null;
  if(!ch || !ch.items || !ch.items.length){ el.innerHTML = ''; return; }
  el.innerHTML = '<div style="font-weight:800;color:var(--gold);margin-bottom:6px;font-size:13px">'
      + 'v' + ctEsc(String(ch.version || CT_APP_VERSION)) + ' — ' + ctEsc(String(ch.date || '')) + '</div>'
    + '<div style="padding-left:10px;border-left:2px solid var(--gold);line-height:1.55">'
    + ch.items.map(function(it){
        return '<div style="margin-bottom:6px">' + (it.icon ? it.icon + ' ' : '')
          + '<strong>' + ctEsc(String(it.title || '')) + '</strong>'
          + (it.desc ? ' — ' + ctEsc(String(it.desc || '')) : '') + '</div>';
      }).join('')
    + '</div>';
}

/* ── §47 · Anticipo notifiche turno: SEMPRE la scelta dell'utente ── */
function _nfAnticipoMin(){
  var raw = null;
  try { raw = lsG('ct_notif_pre', null); } catch(e){ raw = null; }
  var v = parseInt(raw, 10);
  if(isNaN(v) || v < 0){
    var me = lsG('ct_me', null);
    v = me ? parseInt(me.notif_pre, 10) : NaN;
  }
  if(isNaN(v) || v < 0) v = 60;      // unico fallback (nessun 120 hardcoded)
  if(v > 2880) v = 2880;             // tetto 48h
  return v;
}
/* Azzera il dedupe dei turni futuri (dopo un cambio di anticipo). */
function _nfNotifPurgeTurniFuturi(){
  try {
    var m = _nfSentMap(), now = Date.now(), chg = false;
    var mine = {};
    _turniMieiUnici(lsG('ct_t', []), lsG('ct_me', null) || {}).forEach(function(t){ mine[_nfTagTurno(t)] = t; });
    Object.keys(m).forEach(function(tag){
      if(tag.indexOf('ct-turno-') !== 0) return;
      var t = mine[tag];
      if(!t) return;
      var d = new Date(String(t.data).replace(/-/g, '/'));
      if(!isNaN(d.getTime()) && d.getTime() > now){ delete m[tag]; chg = true; }
    });
    if(chg) _nfSentSave(m);
    try { _nfIdbClear('sent'); } catch(e){}
    return chg;
  } catch(e){ return false; }
}




function apriModalStraord(data) {
  var titEl = document.getElementById('m-straord-titolo');
  if (titEl) titEl.textContent = '⏱️ Aggiungi Straordinario';
  var idEl = document.getElementById('straord-edit-id');
  if (idEl) idEl.value = '';

  // Data — usa oggi come default
  var oggi = data || _oggi();
  var dataEl = document.getElementById('straord-data');
  if (dataEl) dataEl.value = oggi;
  var dataLbl = document.getElementById('straord-data-lbl');
  if (dataLbl) { dataLbl.textContent = oggi.split('-').reverse().join('/'); dataLbl.style.color = 'var(--txt)'; }

  // Ore — reset a 1
  var oreEl = document.getElementById('straord-ore');
  if (oreEl) oreEl.value = '1';
  var oreLbl = document.getElementById('straord-ore-lbl');
  if (oreLbl) oreLbl.textContent = '1h';

  // Minuti — reset a 0
  _straordResetPills('straord-min-pill', 0);
  var minEl = document.getElementById('straord-min');
  if (minEl) minEl.value = '0';

  // Tipo — reset a ordinario
  _straordResetPills('straord-tipo-pill', 'ordinario');
  var tipoEl = document.getElementById('straord-tipo');
  if (tipoEl) tipoEl.value = 'ordinario';

  // Note
  var noteEl = document.getElementById('straord-note');
  if (noteEl) noteEl.value = '';

  var errEl = document.getElementById('straord-err');
  if (errEl) errEl.style.display = 'none';
  openM('m-straord');
}
/* ── Wizard di chiusura mese ──────────────────────────────────── */
var _salvMeseInChiusura = '';

function _salvDaDestinare(mesePfx) {
  var s = _salvCalcola(lsG('ct_straord', []), _salvMeseCorrente());
  var b = null;
  s.mesi.forEach(function(x){ if (x.mese === mesePfx) b = x; });
  return b || { mese: mesePfx, minLavorate: 0, minPagate: 0, minRecupero: 0, minDaDestinare: 0, chiuso: false };
}

function apriChiusuraMese(mesePfx) {
  mesePfx = mesePfx || _salvMeseCorrente();
  _salvMeseInChiusura = mesePfx;
  var b = _salvDaDestinare(mesePfx);
  var tit = document.getElementById('chiusura-titolo');
  if (tit) tit.textContent = 'Chiusura ' + _salvMeseLabel(mesePfx);
  var ric = document.getElementById('chiusura-riepilogo');
  if (ric) {
    ric.innerHTML = 'Ore lavorate nel mese: <strong style="color:var(--txt)">' + _minLabel(b.minLavorate) + '</strong><br>'
      + (b.minPagate   ? 'Già a pagamento: <strong style="color:var(--blue)">' + _minLabel(b.minPagate) + '</strong><br>' : '')
      + (b.minRecupero ? 'Già a recupero: <strong style="color:var(--teal)">' + _minLabel(b.minRecupero) + '</strong><br>' : '')
      + 'Da destinare: <strong style="color:var(--gold)">' + _minLabel(b.minDaDestinare) + '</strong>';
  }
  var pEl = document.getElementById('chiusura-pagate');
  var rEl = document.getElementById('chiusura-recupero');
  // Prefill con i valori GIÀ assegnati: i campi rappresentano i totali del mese,
  // non solo il residuo. Prima ripartivano da 0 e salvando "il resto" si
  // perdevano le ore già destinate (il mese tornava con ore da destinare).
  if (pEl) pEl.value = b.minPagate   ? String(b.minPagate / 60)   : '0';
  if (rEl) rEl.value = b.minRecupero ? String(b.minRecupero / 60) : '0';
  var err = document.getElementById('chiusura-err'); if (err) { err.style.display = 'none'; err.textContent = ''; }
  _chiusuraAnteprima();
  openM('m-chiusura-straord');
}

function _chiusuraAnteprima() {
  var el = document.getElementById('chiusura-anteprima');
  if (!el) return;
  var b = _salvDaDestinare(_salvMeseInChiusura);
  var pag = _minDaOre((document.getElementById('chiusura-pagate') || {}).value);
  var rec = _minDaOre((document.getElementById('chiusura-recupero') || {}).value);
  // Tetto dei totali: mese già chiuso → tutte le ore lavorate; mese nuovo → il
  // residuo (che coincide con le ore lavorate perché nulla è ancora assegnato).
  var limite = b.chiuso ? b.minLavorate : b.minDaDestinare;
  var resta = limite - pag - rec;
  var oreG = oreGiornoLicenza();
  var err = (pag + rec) > limite;
  el.style.color = err ? 'var(--red)' : 'var(--txt2)';
  el.innerHTML = (err ? '⚠ Superi le ' + _minLabel(limite) + ' lavorate nel mese. ' : '')
    + 'A pagamento: <strong style="color:var(--blue)">' + _minLabel(pag) + '</strong> (escono dall\'app) &middot; '
    + 'A recupero: <strong style="color:var(--teal)">' + _minLabel(rec) + '</strong>'
    + ' = ' + Math.floor(rec / (oreG * 60)) + ' giorni<br>'
    + 'Resta in memoria (arretrato): <strong style="color:var(--gold)">' + _minLabel(Math.max(0, resta)) + '</strong>'
    // Avviso "minuti scoperti": se il residuo non è zero ma è minore di un'ora,
    // evidenzia che restano minuti non assegnati (tipico di assegnazioni parziali).
    + (!err && resta > 0 && resta < 60
        ? '<br><span style="color:var(--gold)">⏳ Restano ' + resta + ' min da destinare: usa “Tutto a pagamento” o “Tutto a recupero”.</span>'
        : '');
}

// Assegna in un tap TUTTE le ore del mese, senza lasciare minuti scoperti.
function chiusuraAssegnaTutto(quale) {
  var b = _salvDaDestinare(_salvMeseInChiusura);
  // Totale del mese (non il solo residuo): il salvataggio sostituisce la
  // chiusura precedente, quindi il valore da scrivere è minLavorate.
  var da = b.chiuso ? (b.minLavorate || 0) : (b.minDaDestinare || 0);
  var pEl = document.getElementById('chiusura-pagate');
  var rEl = document.getElementById('chiusura-recupero');
  var err = document.getElementById('chiusura-err');
  if (err) { err.style.display = 'none'; err.textContent = ''; }
  if (quale === 'pag') { if (pEl) pEl.value = String(da / 60); if (rEl) rEl.value = '0'; }
  else                 { if (rEl) rEl.value = String(da / 60); if (pEl) pEl.value = '0'; }
  _chiusuraAnteprima();
  if (navigator.vibrate) navigator.vibrate(10);
}

function salvaChiusuraMese() {
  var err = document.getElementById('chiusura-err');
  var pag = _minDaOre((document.getElementById('chiusura-pagate') || {}).value);
  var rec = _minDaOre((document.getElementById('chiusura-recupero') || {}).value);
  var r = salvadanaioChiudi(_salvMeseInChiusura, pag, rec);
  if (!r.ok) {
    if (err) { err.textContent = r.err; err.style.display = ''; }
    return;
  }
  closeM('m-chiusura-straord');
  _salvDopoModifica();
  haptic('success');
  toast(_minLabel(r.minPagate) + ' a pagamento &middot; ' + _minLabel(r.minRecupero) + ' a recupero', 'ok');
}

// A fine mese l'app chiede come destinare le ore (una volta al giorno)
function _salvadanaioPromptAutomatico() {
  try {
    var oggi = _oggi();
    if (lsG('ct_salv_prompt_ts', null) === oggi) return;
    var s = _salvCalcola(lsG('ct_straord', []), _salvMeseCorrente());
    var candidati = s.precedenti.filter(function(b){ return b.daChiedere; });
    if (!candidati.length) return;
    lsS('ct_salv_prompt_ts', oggi);
    var tot = candidati.reduce(function(a, b){ return a + b.minDaDestinare; }, 0);
    aggiungiNotifica('straord', 'Chiudi il mese di straordinari', _minLabel(tot) + ' da destinare: pagamento o recupero', '🐖', 'var(--teal)');
    setTimeout(function(){ apriChiusuraMese(candidati[0].mese); }, 900);
  } catch (e) { console.warn('salvadanaio prompt', e); }
}

function modificaStraord(id) {
  var tutti = lsG('ct_straord', []);
  var v = tutti.find(function(x){ return x.id === id; });
  if (!v) return;

  var titEl = document.getElementById('m-straord-titolo');
  if (titEl) titEl.textContent = '✏️ Modifica Straordinario';
  var idEl = document.getElementById('straord-edit-id');
  if (idEl) idEl.value = id;

  // Data
  var d = v.data || _oggi();
  var dataEl = document.getElementById('straord-data');
  if (dataEl) dataEl.value = d;
  var dataLbl = document.getElementById('straord-data-lbl');
  if (dataLbl) { dataLbl.textContent = d.split('-').reverse().join('/'); dataLbl.style.color = 'var(--txt)'; }

  // Ore
  var ore = v.ore || 0;
  var oreEl = document.getElementById('straord-ore');
  if (oreEl) oreEl.value = String(ore);
  var oreLbl = document.getElementById('straord-ore-lbl');
  if (oreLbl) oreLbl.textContent = ore + 'h';

  // Minuti
  var min = v.min || 0;
  _straordResetPills('straord-min-pill', min);
  var minEl = document.getElementById('straord-min');
  if (minEl) minEl.value = String(min);

  // Tipo
  var tipo = v.tipo || 'ordinario';
  _straordResetPills('straord-tipo-pill', tipo);
  var tipoEl = document.getElementById('straord-tipo');
  if (tipoEl) tipoEl.value = tipo;

  // Note
  var noteEl = document.getElementById('straord-note');
  if (noteEl) noteEl.value = v.note || '';

  var errEl = document.getElementById('straord-err');
  if (errEl) errEl.style.display = 'none';
  openM('m-straord');
}

// Helper: attiva la pill con il valore dato, disattiva le altre
function _straordResetPills(cls, val) {
  document.querySelectorAll('.' + cls).forEach(function(btn) {
    var bval = btn.dataset.min !== undefined ? parseInt(btn.dataset.min) : btn.dataset.tipo;
    btn.classList.toggle('active', bval == val);
  });
}

// Stepper ore
function straordStepOre(delta) {
  var el = document.getElementById('straord-ore');
  var lbl = document.getElementById('straord-ore-lbl');
  var val = parseInt(el.value || '0') + delta;
  if (val < 0) val = 0;
  if (val > 24) val = 24;
  el.value = String(val);
  if (lbl) lbl.textContent = val + 'h';
  haptic('light');
}

// Selezione minuti
function straordSetMin(min, btn) {
  document.querySelectorAll('.straord-min-pill').forEach(function(b){ b.classList.remove('active'); });
  btn.classList.add('active');
  var el = document.getElementById('straord-min');
  if (el) el.value = String(min);
  haptic('light');
}

// Selezione tipo straordinario (il markup la richiamava ma la funzione mancava).
function straordSetTipo(tipo, btn) {
  document.querySelectorAll('#m-straord .straord-tipo-pill').forEach(function(b){ b.classList.remove('active'); });
  if(btn) btn.classList.add('active');
  var el=document.getElementById('straord-tipo');
  if(el) el.value=tipo;
  haptic('light');
}

// Selezione tipo alert
function alertSetTipo(tipo, btn) {
  document.querySelectorAll('#m-alert .straord-tipo-pill').forEach(function(b){ b.classList.remove('active'); });
  if (btn) btn.classList.add('active');
  var el = document.getElementById('al-tipo');
  if (el) el.value = tipo;
  haptic('light');
}

function salvaStraord() {
  var editId = ((document.getElementById('straord-edit-id') || {}).value || '').trim();
  var data  = (document.getElementById('straord-data')  || {}).value || '';
  var ore   = parseInt((document.getElementById('straord-ore')  || {}).value || '0', 10);
  var min   = parseInt((document.getElementById('straord-min')  || {}).value || '0', 10);
  var tipo  = (document.getElementById('straord-tipo')  || {}).value || 'ordinario';
  var note  = ((document.getElementById('straord-note') || {}).value || '').trim();
  var errEl = document.getElementById('straord-err');

  if (!data) {
    if (errEl) { errEl.textContent = 'Seleziona una data'; errEl.style.display = ''; }
    return;
  }
  if (!ore && !min) {
    if (errEl) { errEl.textContent = 'Inserisci almeno 15 minuti'; errEl.style.display = ''; }
    return;
  }

  var tutti = lsG('ct_straord', []);

  if (editId) {
    var _vEdit = tutti.find(function(x){ return x.id === editId; });
    if (_vEdit && _salvMeseChiuso(String(_vEdit.data || '').slice(0, 7))) {
      if (errEl) { errEl.textContent = 'Mese già chiuso: riaprilo dal salvadanaio per modificare le ore'; errEl.style.display = ''; }
      toast('Mese chiuso: riaprilo dal salvadanaio per modificare le ore', 'err');
      return;
    }
  }

  if (editId) {
    var idx = tutti.findIndex(function(x){ return x.id === editId; });
    if (idx >= 0) tutti[idx] = { id: editId, data: data, ore: ore, min: min, tipo: tipo, note: note };
    toast('Straordinario aggiornato ✓', 'ok');
  } else {
    tutti.push({ id: String(Date.now()), data: data, ore: ore, min: min, tipo: tipo, note: note });
    toast('Straordinario salvato ✓', 'ok');
  }

  lsS('ct_straord', tutti);
  closeM('m-straord');
  _salvDopoModifica();   // §40 — sync cloud + salvadanaio, straordinari, widget
  haptic('success');
}

function eliminaStraord(id) {
  ctConfirm('Eliminare questa voce?', { title:'Elimina', ico:'🗑️', ok:'Elimina', danger:true }).then(function(ok) {
    if (!ok) return;
    var tutti = lsG('ct_straord', []);
    var _vDel = tutti.find(function(x){ return x.id === id; });
    if (_vDel && _salvMeseChiuso(String(_vDel.data || '').slice(0, 7))) {
      toast('Mese chiuso: riaprilo dal salvadanaio prima di eliminare le ore', 'err');
      return;
    }
    lsS('ct_straord', tutti.filter(function(v){ return v.id !== id; }));
    _salvDopoModifica();   // §40
    toast('Voce eliminata', 'ok');
  });
}

function _straordSyncFirebase() {
  var sess = lsG('ct_session', null);
  if (!sess || !sess.userId || !window.FirebaseModule) return;
  var uid = sess.userId;
  var tutti = lsG('ct_straord', []);
  if (window._fbSetDoc && window._fbDoc) {
    var dbRef = window._fbDb || (typeof db !== 'undefined' ? db : null);
    if (!dbRef) return;
    window._fbSetDoc(window._fbDoc(dbRef, 'utenti', uid), { straordinari: tutti }, { merge: true })
      .catch(function(e){ console.warn('straord sync:', e.message); });
  }
}

/* §36 — Rinfresca TUTTE le superfici che mostrano ore (Dashboard widget,
   salvadanaio, tab Straordinari). Usata dopo load/sync e dai render chiave. */
/* ══ §38 · DASHBOARD iOS 27 — foglio "Modifica Dashboard" e widget Saldi ══ */
function _dashEditOpen(){
  var p = document.getElementById('dash-organizza-panel');
  if(!p) return;
  if(typeof renderDopList === 'function'){ try { renderDopList(); } catch(e){} }
  p.classList.add('open');
  if(navigator.vibrate) navigator.vibrate(8);
}
function _dashEditClose(){
  var p = document.getElementById('dash-organizza-panel');
  if(p) p.classList.remove('open');
}

/* Widget "Saldi": giorni ferie/licenze residui + ore permessi studio (150h).
   Usa le fonti ufficiali (getFeriePool / getPermessoStudioSummary) e non
   dipende da `me` per mostrare i valori: se il profilo manca, mostra "—". */
function renderWidgetSaldi(){
  var elF = document.getElementById('wsaldi-ferie');
  var elS = document.getElementById('wsaldi-studio');
  if(!elF && !elS) return;
  try {
    var me = lsG('ct_me', null);
    var pid = me ? (me.id != null && me.id !== '' ? me.id : (me.uid || '')) : '';
    if(!pid){ try { pid = localStorage.getItem('ct_my_pid') || ''; } catch(e){} }
    var tot = 0, ok = false, summ = null;
    try {
      if(typeof getFerieSummary === 'function'){
        summ = getFerieSummary(pid || '');
        tot = summ.residueAttuali;      // §48 — residui ad oggi (scala da soli)
        ok = true;
      } else if(pid && typeof getFeriePool === 'function'){
        tot = (getFeriePool(pid) || []).reduce(function(a, x){ return a + (Number(x.giorni) || 0); }, 0);
        ok = true;
      }
    } catch(e){}
    if(elF) elF.textContent = ok ? (tot + ' gg') : '—';
    /* §48 — promemoria dei giorni già programmati in calendario */
    var sub = document.getElementById('wsaldi-ferie-sub');
    if(sub){
      if(ok && summ && summ.programmate > 0){
        sub.style.display = '';
        sub.textContent = '📅 ' + summ.programmate + (summ.programmate === 1 ? ' gg programmato' : ' gg programmati')
          + ' (' + summ.libereReali + ' liberi)';
      } else {
        sub.style.display = 'none';
        sub.textContent = '';
      }
    }
    var s = { monte: 0, usati: 0, rimanenti: 0 };
    try {
      if(typeof getPermessoStudioSummary === 'function') s = getPermessoStudioSummary(new Date().getFullYear());
    } catch(e){}
    if(elS) elS.textContent = s.monte ? (s.rimanenti + ' h') : '—';
    var bar = document.getElementById('wsaldi-studio-bar');
    if(bar) bar.style.width = (s.monte ? Math.min(100, (s.usati / s.monte) * 100) : 0) + '%';
  } catch(e){ console.warn('renderWidgetSaldi:', e && e.message); }
}

function _nfRenderOreUI(){
  try { if (typeof renderStraord === 'function') renderStraord(); } catch(e){}
  try { if (typeof renderSalvadanaio === 'function') renderSalvadanaio(); } catch(e){}
  /* §37 — anche i permessi studio (ore residue) sono una superficie "ore" */
  try { if (typeof renderPermessiStudio === 'function') renderPermessiStudio(); } catch(e){}
  /* §38 — widget Saldi Ferie & 150h Studio in Dashboard */
  try { if (typeof renderWidgetSaldi === 'function') renderWidgetSaldi(); } catch(e){}
  try {
    var me = lsG('ct_me', null);
    // Il conteggio ore non dipende da `me`: il widget va aggiornato anche se il
    // profilo non è ancora stato caricato (primo paint / dopo un purge).
    if (typeof renderWidgetProssimo === 'function') renderWidgetProssimo(me || {});
  } catch(e){}
}

// Unisce gli straordinari di Firestore con quelli locali (idempotente, per id)
function _straordLoadFirebase(prof) {
  if (!prof || !Array.isArray(prof.straordinari)) return;
  var fb = prof.straordinari.filter(function(v){ return v && v.id != null; });
  var locali = lsG('ct_straord', []);
  /* §36 — Se il locale è VUOTO (dopo logout+purge, o su un nuovo dispositivo)
     la cache in memoria non deve bloccare il ripristino: era questa la causa
     delle "ore a zero" (fbKey identica → return anticipato → nessun dato). */
  if (!locali.length) {
    window._straordFbKey = null;
    window._straordPushKey = null;
    if (fb.length) lsS('ct_straord', fb);
    _nfRenderOreUI();
    return;
  }
  var fbKey = fb.map(function(v){ return String(v.id); }).sort().join('|');
  if (window._straordFbKey === fbKey) {      // stesso contenuto cloud: solo UI
    _nfRenderOreUI();
    return;
  }
  window._straordFbKey = fbKey;
  var fbIds = {}, locIds = {};
  fb.forEach(function(v){ fbIds[String(v.id)] = true; });
  locali.forEach(function(v){ if (v && v.id != null) locIds[String(v.id)] = true; });
  var soloLocali  = locali.filter(function(v){ return v && v.id != null && !fbIds[String(v.id)]; });
  var daCloud     = fb.filter(function(v){ return !locIds[String(v.id)]; });
  if (!soloLocali.length && !daCloud.length) return;            // già allineati
  lsS('ct_straord', fb.concat(soloLocali));
  // Riporta in cloud le voci presenti solo in locale (una volta per insieme di id)
  if (soloLocali.length) {
    var pushKey = soloLocali.map(function(v){ return String(v.id); }).sort().join('|');
    if (window._straordPushKey !== pushKey) { window._straordPushKey = pushKey; _straordSyncFirebase(); }
  }
  if (typeof renderStraord === 'function') renderStraord();
  _nfRenderOreUI();
}

function condividiStraordWA() {
  var ms = _straordGetMese();
  var mesi = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno',
              'Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
  var mesePfx = ms.y + '-' + ('0'+(ms.m+1)).slice(-2);
  var tutti = lsG('ct_straord', []);
  var voci = _salvVociLavoro(tutti).filter(function(v){ return v.data && v.data.startsWith(mesePfx); });
  voci.sort(function(a,b){ return a.data > b.data ? 1 : -1; });

  var me = lsG('ct_me', null);
  var nome = me ? ((me.nome||'') + ' ' + (me.cognome||'')).trim() : '';
  var gN = ['Dom','Lun','Mar','Mer','Gio','Ven','Sab'];

  var righe = ['⏱️ *Straordinari ' + mesi[ms.m] + ' ' + ms.y + (nome ? ' — ' + nome : '') + '*', '─────────────────'];

  if (!voci.length) {
    righe.push('Nessuno straordinario registrato');
  } else {
    var totMin = 0;
    voci.forEach(function(v){
      var d = new Date(v.data + 'T00:00:00');
      var dLabel = gN[d.getDay()] + ' ' + d.getDate() + '/' + (d.getMonth()+1);
      var hStr = (v.ore||0) + 'h ' + ('0'+(v.min||0)).slice(-2) + 'm';
      var cfg = _STRAORD_TIPI[v.tipo] || { label:v.tipo||'Ordinario', icon:'⏱️' };
      righe.push('*' + dLabel + '* — ' + hStr + ' ' + cfg.icon + ' ' + cfg.label + (v.note ? ' — ' + v.note : ''));
      totMin += (v.ore||0)*60 + (v.min||0);
    });
    righe.push('─────────────────');
    righe.push('*Totale: ' + Math.floor(totMin/60) + 'h ' + ('0'+(totMin%60)).slice(-2) + 'm*');
  }
  righe.push('_C-Turni_');
  _apriWA(righe.join('\n'));
}



// ---- CONDIVISIONE TURNI (WhatsApp) ----
function apriSheetWA(){
  var sgData = document.getElementById('sg-data');
  var ds = sgData && sgData.value ? sgData.value : null;
  if(ds) _condividiGiornoWA(ds);
  else condividiTurniWA();
}

function _condividiGiornoWA(ds){
  var me = lsG('ct_me', null);
  var T = lsG('ct_t', []).filter(function(t){ return t.data === ds; });
  var P = lsG('ct_p', []);
  var mN = ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];
  var d = new Date(ds + 'T00:00:00');
  var gN = ['Dom','Lun','Mar','Mer','Gio','Ven','Sab'];
  var dataLabel = gN[d.getDay()] + ' ' + d.getDate() + ' ' + mN[d.getMonth()] + ' ' + d.getFullYear();
  var tipoLabel = {
    mattina:'🌅 Mattina', ml:'🌅 Mattina Lunga', pomeriggio:'☀️ Pomeriggio', pl:'☀️ Pomeriggio Lungo',
    notte:'🌙 Notte', riposo:'💤 Riposo', recupero:'🔄 Recupero', ferie:'🏖️ Ferie',
    permesso:'🕐 Permesso', studio:'🎓 Permesso studio', corso:'🎓 Corso', licenza:'📚 Licenza'
  };
  var righe = ['📅 *Turni ' + dataLabel + '*', '─────────────────'];
  if(!T.length){
    righe.push('Nessun turno inserito');
  } else {
    var gruppi = {};
    T.forEach(function(t){
      var tipo = _tipoEffettivoTurno(t);
      if(!gruppi[tipo]) gruppi[tipo] = [];
      var p = P.find(function(x){ return x.id === t.pid; });
      var nome = t.pnome || (p ? p.nome : '') || 'Militare';
      gruppi[tipo].push(nome + (t.orario ? ' (' + t.orario + ')' : ''));
    });
    Object.keys(gruppi).forEach(function(tipo){
      var _lblT = _TIPO_LABEL[tipo] ? (((_TIPO_ICO_EXT[tipo] || '') + ' ' + (_TIPO_LABEL[tipo] || '')).trim())
                                    : (tipoLabel[tipo] || _RECUPERO_ORE_LABEL);
      righe.push('*' + _lblT + '*: ' + gruppi[tipo].join(', '));
    });
  }
  righe.push('─────────────────');
  righe.push('_C-Turni_');
  _apriWA(righe.join('\n'));
}

/* ══════════════════════════════════════════════════════════════════════
   §59 · CONDIVISIONE WHATSAPP — Giorno / Settimana / Mese
   Selettore rapido iOS 27 con anteprima, copia e share.
   ══════════════════════════════════════════════════════════════════════ */
var _waState = { periodo: 'giorno', anchor: null };
var _waMN = ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];
var _waGN = ['Dom','Lun','Mar','Mer','Gio','Ven','Sab'];

function _waMe(){ return lsG('ct_me', null); }
function _waDataAnchor(){
  if(!_waState.anchor) _waState.anchor = new Date();
  return new Date(_waState.anchor.getTime());
}
function _waIso(d){
  return d.getFullYear() + '-' + ('0'+(d.getMonth()+1)).slice(-2) + '-' + ('0'+d.getDate()).slice(-2);
}
function _waNome(){
  var me = _waMe() || {};
  return ((me.cognome || '') + ' ' + (me.nome || '')).trim() ||
         String(me.nickname || '').trim() || '';
}
function _waTurnoOf(ds){
  var me = _waMe();
  if(!me) return null;
  var T = lsG('ct_t', []) || [];
  var found = null;
  for(var i = 0; i < T.length && !found; i++){
    var t = T[i];
    if(!t) continue;
    var iso = (typeof _nfNormDataISO === 'function') ? _nfNormDataISO(t.data) : String(t.data || '');
    if(String(iso).slice(0,10) !== ds) continue;
    var mine = (typeof _isMioTurnoStrict === 'function') ? _isMioTurnoStrict(t, me)
             : (typeof _isMyTurno === 'function' ? _isMyTurno(t, me) : false);
    if(mine) found = t;
  }
  return found;
}
function _waRigaTurno(t){
  if(!t) return '💤 Riposo';
  var cod = String(t.codice || t.tipo || '').toUpperCase();
  var out = cod + (t.orario ? ' (' + t.orario + ')' : '');
  if(t.consorziataCaserma) out += ' · 🏛 ' + t.consorziataCaserma;
  if(t.consorziataCollega) out += ' · 👮 ' + t.consorziataCollega;
  if(t.note) out += ' · ' + t.note;
  return out;
}
function _waTesto(){
  if(!_waMe()) return { testo: '', range: '' };
  var anchor = _waDataAnchor();
  var nome = _waNome();
  var head = '📅 *C-Turni*' + (nome ? ' — ' + nome : '');
  var righe = [];
  var range = '';
  if(_waState.periodo === 'giorno'){
    var g = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    range = _waGN[g.getDay()] + ' ' + ('0'+g.getDate()).slice(-2) + '/' + ('0'+(g.getMonth()+1)).slice(-2) + '/' + g.getFullYear();
    righe.push(head, '─────────────────', '*' + range + '*', _waRigaTurno(_waTurnoOf(_waIso(g))), '─────────────────', '_C-Turni_');
  } else if(_waState.periodo === 'settimana'){
    var lun = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    lun.setDate(lun.getDate() - ((lun.getDay() + 6) % 7));
    var fine = new Date(lun.getTime()); fine.setDate(lun.getDate() + 6);
    range = ('0'+lun.getDate()).slice(-2) + '/' + ('0'+(lun.getMonth()+1)).slice(-2)
          + ' – ' + ('0'+fine.getDate()).slice(-2) + '/' + ('0'+(fine.getMonth()+1)).slice(-2);
    righe.push(head, '─────────────────', '*Settimana ' + range + '*');
    for(var i = 0; i < 7; i++){
      var d = new Date(lun.getTime()); d.setDate(lun.getDate() + i);
      righe.push('*' + _waGN[d.getDay()] + ' ' + ('0'+d.getDate()).slice(-2) + '/' + ('0'+(d.getMonth()+1)).slice(-2)
        + '*: ' + _waRigaTurno(_waTurnoOf(_waIso(d))));
    }
    righe.push('─────────────────', '_C-Turni_');
  } else {
    var y = anchor.getFullYear(), m = anchor.getMonth();
    var dim = new Date(y, m + 1, 0).getDate();
    range = _waMN[m] + ' ' + y;
    righe.push(head, '─────────────────', '*Turni ' + range + '*');
    var n = 0;
    for(var dd = 1; dd <= dim; dd++){
      var g2 = new Date(y, m, dd);
      var t2 = _waTurnoOf(_waIso(g2));
      if(!t2) continue;
      n++;
      righe.push('*' + ('0'+dd).slice(-2) + '/' + ('0'+(m+1)).slice(-2) + ' (' + _waGN[g2.getDay()] + ')*: ' + _waRigaTurno(t2));
    }
    if(!n) righe.push('_Nessun turno registrato nel mese_');
    righe.push('─────────────────', '_C-Turni_');
  }
  return { testo: righe.join('\n'), range: range };
}
function _waRender(){
  var out = _waTesto();
  var p = document.getElementById('wa-preview'); if(p) p.textContent = out.testo;
  var r = document.getElementById('wa-range');   if(r) r.textContent = out.range || '—';
  var segs = document.querySelectorAll('#wa-seg .wa-seg-btn');
  for(var i = 0; i < segs.length; i++){
    segs[i].classList.toggle('on', segs[i].getAttribute('data-wa') === _waState.periodo);
  }
  return out;
}
function apriWAOpzioni(periodo, anchorIso){
  _waState.periodo = (periodo === 'settimana' || periodo === 'mese') ? periodo : 'giorno';
  if(anchorIso){
    var p = String(anchorIso).slice(0, 10).split('-');
    _waState.anchor = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10), 12, 0, 0, 0);
  } else {
    _waState.anchor = new Date();
  }
  if(!_waState.anchor || isNaN(_waState.anchor.getTime())) _waState.anchor = new Date();
  _waRender();
  openM('m-wa-share');
}
function waSelPeriodo(p){
  _waState.periodo = (p === 'settimana' || p === 'mese') ? p : 'giorno';
  _waRender();
  try { haptic('light'); } catch(e){}
}
function waShift(dir){
  var a = _waDataAnchor();
  var d = Number(dir) || 0;
  if(_waState.periodo === 'giorno') a.setDate(a.getDate() + d);
  else if(_waState.periodo === 'settimana') a.setDate(a.getDate() + 7 * d);
  else a.setMonth(a.getMonth() + d);
  _waState.anchor = a;
  _waRender();
}
function waCondividi(){
  var testo = _waTesto().testo;
  if(!testo){ toast('Accedi prima per condividere i turni', 'err'); return; }
  try { haptic('success'); } catch(e){}
  _apriWA(testo);
}
function waCopiaTesto(){
  var testo = _waTesto().testo;
  if(!testo){ toast('Accedi prima per condividere i turni', 'err'); return; }
  var ok = function(){ toast('Testo copiato negli appunti', 'ok'); };
  var fb = function(){
    try {
      var ta = document.createElement('textarea');
      ta.value = testo;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus(); ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      ok();
    } catch(e){ toast('Copia non disponibile su questo dispositivo', 'err'); }
  };
  try {
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(testo).then(ok).catch(fb);
      return;
    }
  } catch(e){}
  fb();
}
window.apriWAOpzioni = apriWAOpzioni;
window.waSelPeriodo  = waSelPeriodo;
window.waShift       = waShift;
window.waCondividi   = waCondividi;
window.waCopiaTesto  = waCopiaTesto;

/* Compatibilità: i pulsanti esistenti aprono il selettore (settimana) */
function condividiTurniWA() {
  apriWAOpzioni('settimana');
}

function _apriWA(testo) {
  var url = 'https://wa.me/?text=' + encodeURIComponent(testo);
  if(navigator.share) {
    navigator.share({ text: testo }).catch(function(){ window.open(url, '_blank'); });
  } else {
    window.open(url, '_blank');
  }
}

// ---- IMPORT EXCEL ----
var _xlsWb=null;
var _xlsNuovePersone=0;
function importXL(file){
  if(!file)return;
  if(!file.name.match(/\.xlsx?$/i)){toast("Seleziona un file .xlsx","err");return;}
  var r=new FileReader();
  r.onload=function(e){
    try{
      _xlsWb=XLSX.read(e.target.result,{type:"array"});
      var fogli=_xlsWb.SheetNames;
      // Mostra sempre il modal selezione (1 o più fogli)
      var lista=document.getElementById("fogli-lista");
      lista.innerHTML=fogli.map(function(sn,i){
        var rows=XLSX.utils.sheet_to_json(_xlsWb.Sheets[sn],{header:1,defval:""});
        var nRighe=Math.max(0,rows.length-1);
        return '<label style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--bg2);border-radius:10px;cursor:pointer;border:1px solid var(--border)">'+
          '<input type="checkbox" checked data-foglio="'+sn+'" style="width:17px;height:17px;accent-color:var(--blue);cursor:pointer;flex-shrink:0">'+
          '<div style="flex:1">'+
            '<div style="font-weight:700;font-size:13px">📄 '+sn+'</div>'+
            '<div style="font-size:10px;color:var(--txt2)">'+nRighe+' righe dati</div>'+
          '</div>'+
          '<span style="font-size:10px;padding:2px 8px;border-radius:20px;background:rgba(41,121,255,.15);color:var(--blue)">Foglio '+(i+1)+'</span>'+
        '</label>';
      }).join("");
      openM("m-fogli");
    }catch(ex){toast("Errore lettura file: "+ex.message,"err");}
  };
  r.readAsArrayBuffer(file);
}
function toggleTuttiF(){
  var boxes=document.querySelectorAll("#fogli-lista input[type=checkbox]");
  var tuttiOn=Array.from(boxes).every(function(b){return b.checked;});
  boxes.forEach(function(b){b.checked=!tuttiOn;});
}
function confermImportF(modoSost){
  if(!_xlsWb){closeM("m-fogli");return;}
  var boxes=document.querySelectorAll("#fogli-lista input[type=checkbox]");
  var selezionati=Array.from(boxes).filter(function(b){return b.checked;}).map(function(b){return b.getAttribute("data-foglio");});
  if(!selezionati.length){toast("Seleziona almeno un foglio","err");return;}

  // Chiudi modal immediatamente
  closeM("m-fogli");
  setTimeout(function(){ closeM("m-fogli"); }, 80);

  var dateDaRimuovere={};
  if(modoSost){
    selezionati.forEach(function(sn){
      var rows=XLSX.utils.sheet_to_json(_xlsWb.Sheets[sn],{header:1,defval:""});
      var anno=new Date().getFullYear(),mese=null;
      var mM={"gen":0,"gennaio":0,"jan":0,"january":0,
    "feb":1,"febbraio":1,"february":1,
    "mar":2,"marzo":2,"march":2,
    "apr":3,"aprile":3,"april":3,
    "mag":4,"maggio":4,"may":4,
    "giu":5,"giugno":5,"jun":5,"june":5,
    "lug":6,"luglio":6,"jul":6,"july":6,
    "ago":7,"agosto":7,"aug":7,"august":7,
    "set":8,"settembre":8,"sep":8,"september":8,
    "ott":9,"ottobre":9,"oct":9,"october":9,
    "nov":10,"novembre":10,"november":10,
    "dic":11,"dicembre":11,"dec":11,"december":11,
    "01":0,"02":1,"03":2,"04":3,"05":4,"06":5,
    "07":6,"08":7,"09":8,"10":9,"11":10,"12":11};
      (function(){
        var _tok=sn.toLowerCase().replace(/[-_/\\.,]/g," ").split(/\s+/);
        Object.keys(mM).forEach(function(k){
          if(mese!==null)return;
          _tok.forEach(function(t){if(t===k||t.indexOf(k)===0)mese=mM[k];});
        });
        if(mese===null)Object.keys(mM).forEach(function(k){if(sn.toLowerCase().indexOf(k)!==-1)mese=mM[k];});
      })();
      var _maR = _xlsRilevaMeseAnno(sn, rows);
      if(mese === null && _maR.mese !== null) mese = _maR.mese;
      if(mese === null) mese = new Date().getMonth();
      if(_maR.anno) anno = _maR.anno;
      dateDaRimuovere[anno+"-"+("0"+(mese+1)).slice(-2)]=true;
    });

    // Rimuovi dal localStorage
    var T=lsG("ct_t",[]);
    T.filter(function(t){return dateDaRimuovere[t.data.substring(0,7)];}).forEach(function(t){restituisciMovimentiTurno(t);rimuoviRecuperoMaturatoTurno(t);});
    T=T.filter(function(t){ return !dateDaRimuovere[t.data.substring(0,7)]; });
    lsS("ct_t",T);

    // Rimuovi da Firebase (async, non blocca)
    if(window.FirebaseModule && window.FirebaseModule.deleteTurniMesi) {
      window.FirebaseModule.deleteTurniMesi(Object.keys(dateDaRimuovere)).catch(function(e){ console.warn('deleteTurniMesi:', e.message); });
    }
  }

  var tot=0;
  _xlsNuovePersone=0;
  selezionati.forEach(function(sn){
    tot+=parseSheet(XLSX.utils.sheet_to_json(_xlsWb.Sheets[sn],{header:1,defval:""}),sn);
  });

  document.getElementById("xi").value="";
  _xlsWb=null;
  // Deduplicazione ct_p: rimuovi persone con stesso nome normalizzato
  // Gestisce anche il caso cognome+nome vs nome+cognome (formato Excel vs Firebase)
  var _Pall = lsG("ct_p",[]);
  var _seenMap = {}; // chiave → oggetto persona tenuto
  var _PallDedup = [];

  function _nNorm(s){ return (s||'').toLowerCase().replace(/\s+/g,' ').trim(); }
  function _chiavi(nome){
    // Genera tutte le varianti: diretta + invertita (2 tokens)
    var k = _nNorm(nome);
    var parti = k.split(' ');
    var keys = [k];
    if(parti.length >= 2) keys.push(parti.slice(1).join(' ')+' '+parti[0]);
    return keys;
  }

  _Pall.forEach(function(p){
    var k = _nNorm(p.nome);
    if(!k) return;
    var kv = _chiavi(p.nome);
    // Cerca se già presente con una delle varianti del nome
    var existingKey = null;
    for(var _ki=0; _ki<kv.length; _ki++){
      if(_seenMap[kv[_ki]]){ existingKey = kv[_ki]; break; }
    }
    if(existingKey){
      var existing = _seenMap[existingKey];
      // Trasferisci campi mancanti al record tenuto
      if(p.uid && !existing.uid) existing.uid = p.uid;
      if(p.licenzePool && p.licenzePool.length && (!existing.licenzePool || !existing.licenzePool.length))
        existing.licenzePool = p.licenzePool;
      if(p.ferieRes !== undefined && existing.ferieRes === undefined) existing.ferieRes = p.ferieRes;
      if(p.ava && !existing.ava) existing.ava = p.ava;
      if(p.grado && !existing.grado) existing.grado = p.grado;
      return; // scarta duplicato
    }
    // Prima occorrenza: registra tutte le varianti del nome
    kv.forEach(function(kk){ _seenMap[kk] = p; });
    _PallDedup.push(p);
  });
  lsS("ct_p", ctDedupPersone(_PallDedup));
  // Aggiungi uid utente corrente ai turni prima di salvare (richiesto dalle Security Rules)
  var _sess = lsG('ct_session', null);
  var _myUid = _sess && _sess.userId ? _sess.userId : null;
  if(_myUid) {
    var _T = lsG('ct_t', []);
    var _myPid = localStorage.getItem('ct_my_pid');
    _T = _T.map(function(t) {
      if(!t.uid && _myPid && String(t.pid) === String(_myPid)) {
        t.uid = _myUid;
      }
      return t;
    });
    lsS('ct_t', _T);
  }
  // Salva turni e personale su Firebase dopo import
  // Imposta lock temporaneo: l'onSnapshot persone non sovrascriverà ct_p per 8 secondi
  window._importPersoneLock = Date.now() + 8000;
  if(window.FirebaseModule) {
    window.FirebaseModule.saveTurni(lsG("ct_t",[])).catch(function(e){ console.warn('saveTurni post-import:', e.message); });
    window.FirebaseModule.savePersona().catch(function(e){ console.warn('savePersona post-import:', e.message); });
  }
  renderTurni();renderOggi();renderPers();stats();aggSel();aggiornaWidget();
  var _me3=lsG('ct_me',null);
  if(_me3&&typeof renderWidgetProssimo==='function') renderWidgetProssimo(_me3);
  var modo=modoSost?"sostituiti":"aggiunti";
  var _msgImp="✅ "+tot+" turni "+modo+" da "+selezionati.length+" foglio/i";
  if(_xlsNuovePersone>0) _msgImp += " · "+_xlsNuovePersone+" nuov"+( _xlsNuovePersone===1?"a persona":"e persone");
  toast(_msgImp,"ok");
  // Reschedula notifiche con i nuovi turni
  setTimeout(function(){
    lsS("ct_push_scheduled",[]);
    if(typeof schedulaPreTurniFirebase === 'function') schedulaPreTurniFirebase();
  }, 2000);
  // Notifica import turni
  if(tot > 0) {
    aggiungiNotifica("turni","Turni importati","📥 "+tot+" turni "+modo+" da Excel ("+selezionati.length+" foglio/i)","📥","var(--teal)");
  }
}
// --- Supporto lettura Excel: date, mese/anno, matching persone ---
// Converte una cella (serial Excel / data / testo gg-mm) nel giorno del mese (0 se non è un giorno)
function _xlsDayFromCell(v){
  if(v===null||v===undefined||v==="")return 0;
  var n;
  if(v instanceof Date){n=v.getDate();return (n>=1&&n<=31)?n:0;}
  if(typeof v==="number"){n=v;}
  else{
    n=parseFloat(String(v).replace(',','.'));
    if(isNaN(n)||String(v).length>6)return 0;
  }
  if(n>=1&&n<=31)return Math.floor(n);              // già giorno del mese
  if(n>=20000&&n<80000){                             // serial Excel (1899-12-30)
    var d=new Date(Date.UTC(1899,11,30)+(Math.floor(n))*86400000);
    return d.getUTCDate();
  }
  return 0;
}
// Ricava mese (0-11) e anno dal nome del foglio e/o dalle prime righe
function _xlsRilevaMeseAnno(sn,rows){
  var mM={gen:0,gennaio:0,jan:0,january:0,feb:1,febbraio:1,february:1,mar:2,marzo:2,march:2,
    apr:3,aprile:3,april:3,mag:4,maggio:4,may:4,giu:5,giugno:5,jun:5,june:5,lug:6,luglio:6,jul:6,july:6,
    ago:7,agosto:7,aug:7,august:7,set:8,settembre:8,sep:8,september:8,ott:9,ottobre:9,oct:9,october:9,
    nov:10,novembre:10,november:10,dic:11,dicembre:11,dec:11,december:11,
    '01':0,'02':1,'03':2,'04':3,'05':4,'06':5,'07':6,'08':7,'09':8,'10':9,'11':10,'12':11};
  var mese=null,anno=null;
  var nomeF=String(sn||'').toLowerCase().replace(/[-_/\.]/g,' ').trim();
  var tk=nomeF.split(/\s+/);
  for(var k in mM){
    for(var i=0;i<tk.length;i++){
      if(tk[i]===k || tk[i].indexOf(k)===0){mese=mM[k];break;}
    }
    if(mese!==null)break;
  }
  var lim=Math.min(rows.length,12);
  for(var ri=0;ri<lim&&(anno===null||mese===null);ri++){
    var r=rows[ri]||[];
    for(var ci=0;ci<Math.min(r.length,6);ci++){
      var v=r[ci];
      if(v===""||v===null||v===undefined)continue;
      var s=String(v);
      var ym=/(20\d{2})/.exec(s);
      if(ym&&anno===null)anno=parseInt(ym[1],10);
      var n=parseFloat(s.replace(',','.'));
      if(!isNaN(n)&&String(s).length<=6){
        if(mese===null&&n>=1&&n<=12&&ci<=2)mese=n-1;
        if(n>2000&&n<2100&&anno===null)anno=n;
      }
      if(anno!==null&&mese!==null)break;
    }
  }
  if(anno===null)anno=new Date().getFullYear();
  return {mese:mese,anno:anno};
}
// Trova l'indice della Persona (per pid) al momento dell'importazione
function _xlsMatchPersona(persone,grado,nome){
  var g=String(grado||'').toLowerCase().trim();
  var n=String(nome||'').toLowerCase().trim();
  if(!n)return null;
  var f=function(p){
    var pn=String(p.nome||'').toLowerCase().trim();
    var pg=String(p.grado||'').toLowerCase().trim();
    if(pn!==n)return false;
    if(g&&pg&&pg!==g)return false;
    return true;
  };
  var hit=persone.filter(f);
  if(hit.length)return hit[0];
  hit=persone.filter(function(p){
    var pn=String(p.nome||'').toLowerCase().trim();
    if(!pn)return false;
    if(pn!==n)return false;
    return true;
  });
  if(hit.length)return hit[0];
  // fallback: confronto sui token (cognome+nome in ordine diverso)
  var nt=n.split(/\s+/).filter(function(x){return x.length>1;}).sort().join(' ');
  hit=persone.filter(function(p){
    var pt=String(p.nome||'').toLowerCase().split(/\s+/).filter(function(x){return x.length>1;}).sort().join(' ');
    return pt&&pt===nt;
  });
  return hit.length?hit[0]:null;
}
function parseSheet(rows, sn) {

  // -- Rilevamento anno e mese ----------------------------------

  var anno = new Date().getFullYear(), mese = null;

  var mM = {"gen":0,"gennaio":0,"jan":0,"january":0,

    "feb":1,"febbraio":1,"february":1,"mar":2,"marzo":2,"march":2,

    "apr":3,"aprile":3,"april":3,"mag":4,"maggio":4,"may":4,

    "giu":5,"giugno":5,"jun":5,"june":5,"lug":6,"luglio":6,"jul":6,"july":6,

    "ago":7,"agosto":7,"aug":7,"august":7,"set":8,"settembre":8,"sep":8,"september":8,

    "ott":9,"ottobre":9,"oct":9,"october":9,"nov":10,"novembre":10,"november":10,

    "dic":11,"dicembre":11,"dec":11,"december":11,

    "01":0,"02":1,"03":2,"04":3,"05":4,"06":5,"07":6,"08":7,"09":8,"10":9,"11":10,"12":11};

  (function(){

    var _tok = sn.toLowerCase().replace(/[-_/\\.,]/g," ").split(/\s+/);

    Object.keys(mM).forEach(function(k){

      if(mese!==null)return;

      _tok.forEach(function(t){if(t===k||t.indexOf(k)===0)mese=mM[k];});

    });

    if(mese===null)Object.keys(mM).forEach(function(k){if(sn.toLowerCase().indexOf(k)!==-1)mese=mM[k];});

  })();

  // Cerca anno nelle prime 8 righe

  for(var i=0;i<Math.min(8,rows.length);i++){

    rows[i].forEach(function(v){

      var n=parseInt(v);

      if(!isNaN(n)&&n>2000&&n<2100)anno=n;

      if(!isNaN(n)&&n>=1&&n<=12&&mese===null)mese=n-1;

    });

  }

  var _ma = _xlsRilevaMeseAnno(sn, rows);
  if(mese === null && _ma.mese !== null) mese = _ma.mese;
  if(mese === null) mese = new Date().getMonth();
  anno = _ma.anno || anno;

  // -- STEP 1: Trova riga ancora "Grado" / "Cognome e Nome" ----

  var anchorIdx = -1, gradoCol = -1, nomeCol = -1;

  for(var i=0;i<rows.length;i++){

    var _rH = rows[i] || []; var _gG = -1, _gN = -1; for(var _cH = 0; _cH < _rH.length; _cH++){ var _vH = String(_rH[_cH]||'').trim().toLowerCase(); if(!_vH) continue; if(_gG < 0 && (_vH === 'grado' || _vH.indexOf('grado') === 0)) _gG = _cH; if(_gN < 0 && _vH.indexOf('cognome') !== -1 && _vH.indexOf('nome') !== -1) _gN = _cH; } var colA = _gG >= 0 ? String(_rH[_gG]||'').trim().toLowerCase() : '';

    var colB = _gN >= 0 ? String(_rH[_gN]||'').trim().toLowerCase() : '';

    if(_gG >= 0 && _gN > _gG){

      anchorIdx = i; gradoCol = _gG; nomeCol = _gN; break;

    }

  }

  // Fallback: cerca solo "grado" in colA

  if(anchorIdx < 0){

    for(var i=0;i<rows.length;i++){

      var _rF = rows[i] || []; for(var _cF = 0; _cF < _rF.length; _cF++){ var _vF = String(_rF[_cF]||'').trim().toLowerCase(); if(_vF === 'grado' || _vF.indexOf('grado ') === 0){ anchorIdx = i; gradoCol = _cF; nomeCol = _cF + 1; break; } }

    }

  }

  if(anchorIdx < 0){ console.warn('parseSheet: riga ancora non trovata'); return 0; }
  if(gradoCol < 0) gradoCol = 0;
  if(nomeCol <= gradoCol) nomeCol = gradoCol + 1;



  // -- STEP 2: Offset esatto ------------------------------------

  // ancora+1 = lettere giorni (L,M,M,G,V,S,D)

  // ancora+2 = numeri giorni (1,2,3,...31)

  // ancora+3 = prima riga dati personale

  var giorniRow = anchorIdx + 2;

  var dataStart = anchorIdx + 3;



  if(giorniRow >= rows.length){ console.warn('parseSheet: riga giorni fuori range'); return 0; }



  // Mappa colonna -> numero giorno

  var colD = {};

  var giorniR = rows[giorniRow] || [];

  // Rileva la riga dei giorni: celle con data/serial dopo la colonna del nominativo
  var _bestCnt = 0, _bestRow = -1, _bestMap = null;
  for(var _rg = anchorIdx + 1; _rg <= Math.min(rows.length - 1, anchorIdx + 5); _rg++){
    var _rowG = rows[_rg] || [], _mapG = {}, _cntG = 0;
    for(var _cg = nomeCol + 1; _cg < _rowG.length; _cg++){
      var _dg = _xlsDayFromCell(_rowG[_cg]);
      if(_dg){ _mapG[_cg] = _dg; _cntG++; }
    }
    if(_cntG > _bestCnt){ _bestCnt = _cntG; _bestRow = _rg; _bestMap = _mapG; }
  }
  if(_bestCnt >= 20){
    giorniRow = _bestRow; colD = _bestMap; giorniR = rows[giorniRow] || []; dataStart = giorniRow + 1;
  } else {
    // Fallback: numeri 1..31 nella riga giorni (se presenti)
    for(var c=nomeCol+1; c<giorniR.length; c++){
      var n = parseInt(giorniR[c]);
      if(!isNaN(n) && n>=1 && n<=31) colD[c] = n;
    }
    if(Object.keys(colD).length < 5) colD = {};
    // La prima riga dati è la prima riga con un nominativo dopo l'intestazione
    dataStart = anchorIdx + 1;
    for(var _ds = anchorIdx + 1; _ds < Math.min(rows.length, anchorIdx + 6); _ds++){
      var _rr = rows[_ds] || [];
      if(String(_rr[nomeCol]||'').trim() || String(_rr[gradoCol]||'').trim()){ dataStart = _ds; break; }
    }
  }



  // -- STEP 3: Codici turno -------------------------------------

  // -- STEP 3: Codici turno ----------------------------------------------
  var cM2 = {"M":"mattina","ML":"ml","1515":"mattina","P":"pomeriggio","PL":"pl",
    "N":"notte","NL":"notte","S":"sera","R":"riposo","RR":"recupero","L":"ferie","LICSTU":"licenza","LIC":"licenza","PSTUDIO":"studio",
    "104":"104","937":"937","FEST":"fest","CORSO":"corso","LS":"ls","ESAME":"esame","2":"recupero","PERM":"permesso",
    /* §42 — turni consorziati */
    "CM":"cm","CML":"cml","CP":"cp","CPL":"cpl",
    "OBBM":"obbm","OBBP":"obbp","MOBB":"obbm","POBB":"obbp"};

  // Usa preset configurabili dall'utente
  var _op = (typeof getOrariPreset === 'function') ? getOrariPreset() : {};
  function _orario(tipo){
    var k = tipo;
    var v = _op[k];
    if(v) return v.in+"-"+v.out;
    if(tipo==="mattina") return "06:00-14:00";
    if(tipo==="pomeriggio") return "14:00-22:00";
    if(tipo==="notte") return "22:00-06:00";
    if(tipo==="sera") return "20:00-02:00";
    if(tipo==="ml") return "06:00-16:00";
    if(tipo==="pl") return "12:00-22:00";
    if(tipo==="obbm") return "07:00-13:00";
    if(tipo==="obbp") return "13:00-19:00";
    /* §42 — orari ufficiali delle consorziate */
    if(tipo==="cm")  return "07:00-13:00";
    if(tipo==="cml") return "08:00-14:00";
    if(tipo==="cp")  return "13:00-19:00";
    if(tipo==="cpl") return "14:00-20:00";
    return tipo.charAt(0).toUpperCase()+tipo.slice(1);
  }
  var oM = {
    "mattina":    _orario("mattina"),
    "ml":         _orario("ml"),
    "pomeriggio": _orario("pomeriggio"),
    "pl":         _orario("pl"),
    "notte":      _orario("notte"),
    "sera":       _orario("sera"),
    "obbm":       _orario("obbm"),
    "obbp":       _orario("obbp"),
    "cm":         _orario("cm"),
    "cml":        _orario("cml"),
    "cp":         _orario("cp"),
    "cpl":        _orario("cpl"),
    "riposo":"Riposo","recupero":"Recupero","ferie":"Ferie","licenza":"Lic. Studio","studio":"Permesso studio","permesso":"Permesso","corso":"Corso"
  };



  // -- STEP 4: Matching utente loggato -------------------------

  var session = null;

  try { session = JSON.parse(localStorage.getItem('ct_session')||'null'); } catch(e){}

  var loggedFullName = session ? ((session.cognome||'')+' '+(session.nome||'')).trim().toLowerCase() : '';

  var loggedUid = session ? (session.userId||'') : '';



  var tot = 0;

  var P = lsG("ct_p",[]);

  var T = lsG("ct_t",[]);



  // -- STEP 5: Ciclo righe dati ---------------------------------

  for(var i=dataStart; i<rows.length; i++){

    var r = rows[i] || [];

    var colA = String(r[gradoCol]||'').trim();

    var colB = String(r[nomeCol]||'').trim();



    // Stop condition: legenda

    if(colA.toLowerCase().indexOf('legenda') === 0 || colB.toLowerCase().indexOf('legenda') === 0) break;



    // Salta righe vuote o "Persona"

    if(!colA && !colB) continue;

    if(!colB || colB.toLowerCase().indexOf('persona') !== -1) continue;



    var gR = colA;

    var nR = colB;



    // Pulizia nome tramite parseGradoNome

    var _pg = (typeof parseGradoNome === 'function') ? parseGradoNome(gR, nR) : {grado: gR, nome: nR};

    nR = _pg.nome;

    if(!nR || nR.length < 2) continue;

    // Salta voci legenda (es. "M = Mattina", "P = Pomeriggio")
    if(/^[A-Z]{1,3}\s*=/.test(nR) || /^[A-Z]{1,3}\s*=/.test(colB)) continue;

    // Salta se il nome contiene "legenda"
    if(nR.toLowerCase().indexOf('legenda') !== -1 || colA.toLowerCase().indexOf('legenda') !== -1) break;



    // Trova persona — match robusto per evitare doppioni
    var nRnorm = nR.toLowerCase().replace(/\s+/g,' ').trim();
    var persona = P.find(function(x){
      return (x.nome||'').toLowerCase().replace(/\s+/g,' ').trim() === nRnorm;
    }) || null;
    if(!persona){
      // Controlla anche per uid (utente Firebase già collegato)
      var fbU = lsG('ct_users',[]);
      var fbMatch = fbU.find(function(u){
        if(!u.nome) return false;
        var un = ((u.cognome||'')+' '+(u.nome||'')).toLowerCase().replace(/\s+/g,' ').trim();
        var un2 = ((u.nome||'')+' '+(u.cognome||'')).toLowerCase().replace(/\s+/g,' ').trim();
        return un === nRnorm || un2 === nRnorm;
      });
      if(fbMatch){
        // Usa la persona Firebase esistente invece di creare un placeholder
        // Cerca prima per uid, poi per nome (incluse varianti cognome+nome / nome+cognome)
        persona = P.find(function(x){ return x.uid === fbMatch.uid; });
        if(!persona){
          var fbNomeCompleto = ((fbMatch.cognome||'')+' '+(fbMatch.nome||'')).toLowerCase().replace(/\s+/g,' ').trim();
          var fbNomeInv = ((fbMatch.nome||'')+' '+(fbMatch.cognome||'')).toLowerCase().replace(/\s+/g,' ').trim();
          persona = P.find(function(x){
            var pn = (x.nome||'').toLowerCase().replace(/\s+/g,' ').trim();
            return pn === fbNomeCompleto || pn === fbNomeInv;
          });
          // Se trovata per nome, aggiorna uid
          if(persona && !persona.uid && fbMatch.uid) persona.uid = fbMatch.uid;
        }
      }
      if(!persona){
        persona = {id: Date.now()+Math.floor(Math.random()*9999), nome: nR, grado: _pg.grado, reparto: '', ferieRes: 30, uid: fbMatch?fbMatch.uid:null, placeholder: true};
        P.push(persona);
        _xlsNuovePersone++;
      }
    } else {
      // Aggiorna grado se mancante
      if(!persona.grado && _pg.grado) persona.grado = _pg.grado;
    }



    // -- Matching utente loggato ------------------------------

    if(loggedFullName && loggedUid){
      var excelName = nR.toLowerCase().replace(/\s+/g,' ').trim();
      // Costruisci tutte le varianti del nome loggato per match robusto
      var _sess2 = null; try { _sess2 = JSON.parse(localStorage.getItem('ct_session')||'null'); } catch(e){}
      var _me2 = null; try { _me2 = JSON.parse(localStorage.getItem('ct_me')||'null'); } catch(e){}
      var _n2 = ((_sess2&&_sess2.nome)||(_me2&&_me2.nome)||'').toLowerCase().trim();
      var _c2 = ((_sess2&&_sess2.cognome)||(_me2&&_me2.cognome)||'').toLowerCase().trim();
      // ANTI-OMONIMIA: "sono io" richiede NOME E COGNOME completi e UGUAGLIANZA
      // ESATTA (nei due ordini). Prima si accettavano anche le varianti col solo
      // nome e il match parziale (`indexOf`): con un collega che ha lo stesso
      // nome e cognome diverso ("Mario Bianchi" vs "Mario Rossi") la riga Excel
      // veniva riconosciuta come "me", assegnando il SUO pid a ct_my_pid e
      // collegando a me la sua persona (linkPersonaToUser): da lì i suoi turni
      // comparivano su dashboard e notifiche, mentre il calendario restava giusto.
      var matched = false;
      if(_n2 && _c2){
        var _p1 = (_n2+' '+_c2).replace(/\s+/g,' ').trim();
        var _p2 = (_c2+' '+_n2).replace(/\s+/g,' ').trim();
        matched = (excelName === _p1 || excelName === _p2);
      } else {
        // senza cognome si può confrontare solo il nome COMPLETO dichiarato
        matched = !!loggedFullName && excelName === loggedFullName.replace(/\s+/g,' ').trim();
      }
      // Non "rubare" l'identità di una persona già collegata a un altro utente
      if(matched && persona && persona.uid && String(persona.uid) !== String(loggedUid)) matched = false;
      if(matched){
        localStorage.setItem('ct_my_pid', String(persona.id));
        localStorage.setItem('ct_my_uid', loggedUid);
        if(window.FirebaseModule) window.FirebaseModule.linkPersonaToUser(loggedUid, persona.id, nR);
      }
    }



    // -- Estrai turni ----------------------------------------

    Object.keys(colD).forEach(function(col){

      var raw = String(r[parseInt(col)]||'').trim().toUpperCase();

      if(!raw) return;

      /* §42 — sigla normalizzata (niente prefisso custom_) + fallback sulla mappa globale */
      var _rawP = _nfCodPulito(raw).toUpperCase();
      var tipo = cM2[_rawP] || ((typeof _CODICE_TO_TIPO !== 'undefined') ? _CODICE_TO_TIPO[_rawP] : null);
      var _tcImp = null;
      if(!tipo){
        var _tcDef = (typeof _tcFindByCodice === 'function') ? _tcFindByCodice(_rawP) : null;
        if(_tcDef && String(_tcDef.codice||'').trim()){ tipo = 'custom'; _tcImp = _tcDef; }
      }
      if(!tipo) return;

      var ds = anno+'-'+pad(mese+1)+'-'+pad(colD[col]);

      var dup = T.some(function(t){ return t.pid===persona.id && t.data===ds; });

      if(!dup){

        var _orcImp = oM[tipo] || (_tcImp && _tcImp.oraIn && _tcImp.oraFi ? _tcImp.oraIn+'-'+_tcImp.oraFi : tipo);
        var _importTurno={id:Date.now()+Math.floor(Math.random()*99999),pid:persona.id,pnome:persona.nome,data:ds,tipo:tipo,orario:_orcImp,note:'',codice:raw,categoria_evento:_TIPI_PERSONALE.indexOf(tipo)!==-1?'personale':'servizio'};
        var _meImp=lsG('ct_me',null),_isMeImp=_meImp&&(_studioIsMyPid(persona.id,_meImp)||(_meImp.uid&&persona.uid===_meImp.uid));
        if(_isMeImp&&tipo==='studio'){
          var _saldoImpStudio=getPermessoStudioSummary(parseInt(ds.slice(0,4),10),T.concat([_importTurno]));
          if(!_saldoImpStudio.monte||_saldoImpStudio.eccedenza>0){console.warn('PSTUDIO non importato per saldo insufficiente:',ds);return;}
        }
        if(_isMeImp){if(_meImp.uid)_importTurno.ownerUid=_meImp.uid;applicaMovimentiTurno(_importTurno);}
        T.push(_importTurno);if(_isMeImp)checkFestivoTurno(_importTurno);tot++;

      }

    });

  }



  lsS("ct_p",P); lsS("ct_t",T); return tot;

}
function normG(t){
  t=(t||"").toUpperCase().trim();
  // Varianti estese — ordinate dal più lungo al più corto per evitare match parziali
  var m=[
    // Ufficiali generali
    ["GENERALE","Gen."],["GEN.","Gen."],
    // Ufficiali superiori
    ["TENENTE COLONNELLO","Ten.Col."],["TEN.COL.","Ten.Col."],["T.COL.","Ten.Col."],["TEN COL","Ten.Col."],["TEN. COL.","Ten.Col."],
    ["COLONNELLO","Col."],["COL.","Col."],
    ["MAGGIORE","Magg."],["MAGG.","Magg."],["MAG.","Magg."],
    // Ufficiali inferiori
    ["SOTTOTENENTE","S.Ten."],["S.TEN.","S.Ten."],["S TEN","S.Ten."],["S. TEN.","S.Ten."],
    ["CAPITANO","Cap."],["CAP.","Cap."],
    ["TENENTE","Ten."],["TEN.","Ten."],
    // Sottufficiali
    ["LUOGOTENENTE","Luog."],["LUOG.","Luog."],["LGT.","Luog."],["LUOG. TEN.","Luog."],
    ["MARESCIALLO MAGGIORE","Mar.Magg."],["MAR.MAGG.","Mar.Magg."],["M.MAG.","Mar.Magg."],["MAR MAGG","Mar.Magg."],["MAR. MAGG.","Mar.Magg."],["M. MAG.","Mar.Magg."],
    ["MARESCIALLO CAPO","Mar.Cap."],["MAR.CAP.","Mar.Cap."],["M.CAP.","Mar.Cap."],["MAR CAP","Mar.Cap."],["MAR. CA.","Mar.Cap."],["MAR.CA.","Mar.Cap."],["M. CAP.","Mar.Cap."],["MAR. CAP.","Mar.Cap."],
    ["MARESCIALLO ORDINARIO","Mar.Ord."],["MAR.ORD.","Mar.Ord."],["M.ORD.","Mar.Ord."],["MAR ORD","Mar.Ord."],["MAR. ORD.","Mar.Ord."],["M. ORD.","Mar.Ord."],
    ["MARESCIALLO","Mar."],["MAR.","Mar."],
    // Graduati
    ["BRIGADIERE CAPO","Brig.Ca."],["BRIG.CA.","Brig.Ca."],["B.CA.","Brig.Ca."],["BRIG CA","Brig.Ca."],["BRIG. CA.","Brig.Ca."],["B. CA.","Brig.Ca."],
    ["VICE BRIGADIERE","V.Brig."],["V.BRIG.","V.Brig."],["V BRIG","V.Brig."],["VB.","V.Brig."],["V. BRIG.","V.Brig."],
    ["BRIGADIERE","Brig."],["BRIG.","Brig."],
    // Appuntati
    ["APPUNTATO SCELTO","App.Sc."],["APP.SC.","App.Sc."],["A.SC.","App.Sc."],["APP SC","App.Sc."],["APP. SC.","App.Sc."],["A. SC.","App.Sc."],
    ["APPUNTATO","App."],["APP.","App."],
    // Carabinieri
    ["CARABINIERE SCELTO","Car.Sc."],["CAR.SC.","Car.Sc."],["C.SC.","Car.Sc."],["CAR SC","Car.Sc."],["CAR. SC.","Car.Sc."],["C. SC.","Car.Sc."],
    ["CARABINIERE","Car."],["CAR.","Car."],["CC.","Car."],["C.C.","Car."]
  ];
  // Usa startsWith per evitare match parziali (es. "TENENTE" in "LUOGOTENENTE")
  for(var i=0;i<m.length;i++){
    if(t === m[i][0] || t.indexOf(m[i][0]+' ')===0 || t.indexOf(m[i][0]+'.')===0 || t===m[i][0].replace(/\.$/,'')) return m[i][1];
  }
  // Fallback: indexOf per compatibilità con formati non standard
  for(var i=0;i<m.length;i++){if(t.indexOf(m[i][0])===0)return m[i][1];}
  return "";
}
// Estrae grado e nome pulito da una stringa che potrebbe contenerli entrambi
function parseGradoNome(gCol, nCol){
  var grado=normG(gCol);
  var nome=nCol.trim();
  if(!grado){
    // Prova a estrarlo dal campo nome (es. "Mar.Cap. ROSSI MARIO")
    grado=normG(nome);
    if(grado){
      // Rimuovi il prefisso del grado dal nome
      var nU=nome.toUpperCase();
      var grMap=[
        "MARESCIALLO MAGGIORE","MARESCIALLO CAPO","MARESCIALLO ORDINARIO","MARESCIALLO",
        "BRIGADIERE CAPO","BRIGADIERE","VICE BRIGADIERE",
        "APPUNTATO SCELTO","APPUNTATO","CARABINIERE SCELTO","CARABINIERE",
        "LUOGOTENENTE","SOTTOTENENTE","TENENTE COLONNELLO","TENENTE","CAPITANO","MAGGIORE","COLONNELLO","GENERALE",
        "MAR.MAGG.","MAR. MAGG.","M. MAG.","MAR.CAP.","MAR. CA.","M. CAP.","MAR. CAP.","MAR.ORD.","MAR. ORD.","M. ORD.","MAR.",
        "BRIG.CA.","BRIG. CA.","B. CA.","BRIG.","V.BRIG.","V. BRIG.",
        "APP.SC.","APP. SC.","A. SC.","APP.","CAR. SC.","CAR.SC.","C. SC.","CAR.",
        "LGT.","LUOG. TEN.","TEN.COL.","TEN. COL.","T. COL.","S.TEN.","S. TEN.","TEN.","CAP.","MAGG.","MAG.","COL.","GEN.",
        "M.MAG.","M.CAP.","M.ORD.","B.CA.","VB.","A.SC.","C.SC.","CC."
      ];
      for(var j=0;j<grMap.length;j++){
        var gk=grMap[j];
        if(nU.indexOf(gk)===0){nome=nome.substring(gk.length).trim();break;}
        // Con spazio dopo
        if(nU.indexOf(gk+" ")===0){nome=nome.substring(gk.length+1).trim();break;}
      }
    }
  }
  return {grado:grado||"Car.",nome:nome};
}
function doExport(){
  var T=lsG("ct_t",[]);if(!T.length){toast("Nessun turno da esportare","warn");return;}
  var P=lsG("ct_p",[]);
  var d=T.map(function(t){
    var p=P.find(function(x){return x.id===t.pid;});
    return{Nome:t.pnome,Grado:p?p.grado:"",Reparto:p?p.reparto:"",
      Data:fmtD(t.data),Codice:t.codice||"",Tipo:cap(t.tipo),Orario:t.orario};
  });
  var ws=XLSX.utils.json_to_sheet(d);var wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,"Turni");
  XLSX.writeFile(wb,"cturni_"+new Date().toISOString().slice(0,10)+".xlsx");
  toast("Excel scaricato","ok");
}

// ---- NAVIGAZIONE ----
// ---- GESTIONE NUCLEO (pagina dedicata Comandante) ----

// Carica utenti da Firebase Firestore
async function _caricaMembriFirebase(wrap, me) {
  // ct_users è già aggiornato in tempo reale dal listener onSnapshot
  // Usiamo direttamente quello come fonte principale
  var users = lsG('ct_users', []);
  if(users.length > 0) {
    _renderMembriWrap(wrap, me, users);
    return;
  }
  // Fallback: prova a caricare da Firestore direttamente
  try {
    var rep = (me && me.reparto) ? me.reparto : null;
    if(!rep) throw new Error('reparto non disponibile');
    var { getFirestore, collection, getDocs } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
    var db = getFirestore();
    var snapshot = await getDocs(collection(db, 'reparti', rep, 'utenti'));
    users = [];
    snapshot.forEach(function(doc) { users.push(doc.data()); });
    lsS('ct_users', users);
    _renderMembriWrap(wrap, me, users);
  } catch(e) {
    console.warn('_caricaMembriFirebase fallback ct_u:', e.message);
    users = lsG('ct_u', []);
    _renderMembriWrap(wrap, me, users);
  }
}

function renderGestioneNucleo() {

  var wrap = document.getElementById('pg-membri-wrap');

  if (!wrap) return;

  var me = lsG('ct_me', null);

  var isCom = me && ((me.ruolo === 'comandante' || me.ruolo === 'vice') || (me.id === 1));

  if (!isCom) { wrap.innerHTML = '<p style="color:var(--txt2)">Accesso riservato al Comandante o Vice.</p>'; return; }

  // Usa sempre _caricaMembriFirebase (legge ct_users già aggiornato dal listener)
  wrap.innerHTML = '<div style="text-align:center;padding:40px;color:var(--txt2)">🔄 Caricamento...</div>';
  _caricaMembriFirebase(wrap, me);
}

function _renderMembriWrap(wrap, me, U) {
  // Popola card admin info
  var adminCard = document.getElementById('admin-info-card');
  if (adminCard && me) {
    adminCard.style.display = 'block';
    var nEl = document.getElementById('admin-info-nome');
    var sEl = document.getElementById('admin-info-sub');
    if (nEl) nEl.textContent = ((me.nome||'') + ' ' + (me.cognome||'')).trim() || '';
    if (sEl) { var gn=(typeof GR!=='undefined'&&GR[me.grado])?GR[me.grado].nome:(me.grado||''); sEl.textContent=gn+(me.reparto?'  '+me.reparto:''); }
  }
  var pending  = U.filter(function(u){ return u.stato === 'pending'; });

  var approved = U.filter(function(u){ return u.stato === 'approved' && u.id !== 1; });

  var sospesi  = U.filter(function(u){ return u.stato === 'sospeso'; });



  function gradoNome(g){ return (typeof GR !== 'undefined' && GR[g]) ? GR[g].nome : (g || ''); }



  function cardMembro(u, azioni) {

    var gn = gradoNome(u.grado);

    var rep = u.reparto || '';

    var html = '<div style="background:var(--card);border:1px solid var(--border);border-radius:14px;padding:14px 16px;margin-bottom:10px">';

    html += '<div style="display:flex;align-items:center;gap:12px;margin-bottom:10px">';

    html += '<div style="width:42px;height:42px;border-radius:10px;background:var(--bg2);display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0">';

    html += u.ava ? '<img src="'+u.ava+'" style="width:42px;height:42px;border-radius:10px;object-fit:cover">' : '👤';

    html += '</div>';

    html += '<div style="flex:1;min-width:0">';

    html += '<div style="font-weight:700;font-size:14px;color:var(--txt)">'+(u.nome||'')+(u.cognome?' '+u.cognome:'')+'</div>';

    html += '<div style="font-size:12px;color:var(--txt2);margin-top:2px">'+gn+' &middot; '+rep+'</div>';

    html += '</div>';

    // Badge stato

    var badgeCol = u.stato==='pending'?'#f59e0b':u.stato==='approved'?'#22c55e':u.stato==='sospeso'?'#ef4444':'#8faac8';

    var badgeTxt = u.stato==='pending'?'In attesa':u.stato==='approved'?'Approvato':u.stato==='sospeso'?'Sospeso':'';

    html += '<div style="background:'+badgeCol+'22;color:'+badgeCol+';border:1px solid '+badgeCol+'44;border-radius:20px;padding:3px 10px;font-size:11px;font-weight:700;flex-shrink:0">'+badgeTxt+'</div>';

    html += '</div>';

    // Azioni

    html += '<div style="display:flex;gap:8px;flex-wrap:wrap">';

    html += azioni;

    html += '</div></div>';

    return html;

  }



  var html = '';



  // -- Richieste in attesa --

  html += '<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.8px;color:var(--txt2);margin-bottom:8px">Richieste in attesa <span style="background:var(--blue);color:#fff;border-radius:20px;padding:1px 8px;font-size:10px">'+pending.length+'</span></div>';

  if (pending.length === 0) {

    html += '<div style="background:var(--card);border:1px solid var(--border);border-radius:14px;padding:16px;text-align:center;color:var(--txt2);font-size:13px;margin-bottom:18px">Nessuna richiesta in attesa ✓</div>';

  } else {

    pending.forEach(function(u) {

      var uid = u.uid || u.id;
      var az = '<button class="btn btn-p btn-sm" onclick="nucleoApprova(\'+uid+\')">&amp;#10003; Approva</button>'
             + '<button class="btn btn-d btn-sm" onclick="nucleoNega(\'+uid+\')">&amp;#10005; Nega</button>';

      html += cardMembro(u, az);

    });

  }



  // -- Membri approvati --

  html += '<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.8px;color:var(--txt2);margin:18px 0 8px">Membri attivi <span style="background:var(--green,#22c55e);color:#fff;border-radius:20px;padding:1px 8px;font-size:10px">'+approved.length+'</span></div>';

  if (approved.length === 0) {

    html += '<div style="background:var(--card);border:1px solid var(--border);border-radius:14px;padding:16px;text-align:center;color:var(--txt2);font-size:13px;margin-bottom:18px">Nessun membro attivo</div>';

  } else {

    approved.forEach(function(u) {

      var uid = u.uid || u.id;
      var az = '<button class="btn btn-sm" style="background:rgba(41,121,255,.12);color:var(--blue);border:1px solid rgba(41,121,255,.3)" onclick="apriCambioGradoMembro(\''+uid+'\',\''+( u.grado||'')+'\')">🎖 Grado</button>'
             + '<button class="btn btn-sm" style="background:rgba(239,68,68,.12);color:#ef4444;border:1px solid rgba(239,68,68,.3)" onclick="nucleoSospendi(\''+uid+'\')">⏸ Sospendi</button>'
             + '<button class="btn btn-d btn-sm" onclick="nucleoRimuovi(\''+uid+'\')">🗑 Rimuovi</button>';

      html += cardMembro(u, az);

    });

  }



  // -- Sospesi --

  if (sospesi.length > 0) {

    html += '<div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.8px;color:var(--txt2);margin:18px 0 8px">Sospesi <span style="background:#ef4444;color:#fff;border-radius:20px;padding:1px 8px;font-size:10px">'+sospesi.length+'</span></div>';

    sospesi.forEach(function(u) {

      var uid = u.uid || u.id;
      var az = '<button class="btn btn-p btn-sm" onclick="nucleoApprova(\''+uid+'\')">▶ Riattiva</button>'

             + '<button class="btn btn-d btn-sm" onclick="nucleoRimuovi(\''+uid+'\')">🗑 Rimuovi</button>';

      html += cardMembro(u, az);

    });

  }



  wrap.innerHTML = html;

}



function _nucleoSalva(uid, stato) {
  // Aggiorna ct_users locale
  var U = lsG('ct_users', []);
  for(var i = 0; i < U.length; i++) {
    if(U[i].uid === uid || String(U[i].id) === String(uid)) {
      U[i].stato = stato;
      break;
    }
  }
  lsS('ct_users', U);
  // Aggiorna su Firestore tramite FirebaseModule
  if(typeof window.FirebaseModule !== 'undefined') {
    window.FirebaseModule.aggiornaStatoUtente(uid, stato).catch(function(e){
      console.warn('nucleoSalva Firebase:', e.message);
    });
  }
  renderGestioneNucleo();
}

function nucleoApprova(uid)  { _nucleoSalva(uid,'approved'); toast('Membro approvato','ok'); }

function nucleoNega(uid)     { _nucleoSalva(uid,'rejected'); toast('Richiesta negata','err'); }

function nucleoSospendi(uid) { _nucleoSalva(uid,'sospeso');  toast('Membro sospeso','ok'); }

function nucleoRimuovi(uid)  {
  ctConfirm('Rimuovere questo membro dal reparto?', {title:'Rimuovi Membro', ico:'⚠️', ok:'Rimuovi', danger:true}).then(function(ok){
    if(!ok) return;
    var U = lsG('ct_users', []);
    U = U.filter(function(u){ return u.uid !== uid && String(u.id) !== String(uid); });
    lsS('ct_users', U);
    if(typeof window.FirebaseModule !== 'undefined') {
      window.FirebaseModule.aggiornaStatoUtente(uid, 'rejected').catch(function(e){
        console.warn('nucleoRimuovi Firebase:', e.message);
      });
    }
    renderGestioneNucleo();
    toast('Membro rimosso','ok');
  });
}

/** Apre il grado picker per modificare il grado di un membro (solo comandante/vice) */
function apriCambioGradoMembro(uid, gradoAttuale) {
  var me = lsG('ct_me', null);
  if (!me || (me.ruolo !== 'comandante' && me.ruolo !== 'vice')) {
    toast('Solo il Comandante o il Vice possono modificare i gradi', 'err');
    return;
  }
  // Usa il grado picker esistente con un target hidden
  window._gradoCambioUid = uid;
  window._gradoTarget = '_grado_membro_hidden';
  // Crea input hidden temporaneo se non esiste
  var hidden = document.getElementById('_grado_membro_hidden');
  if (!hidden) {
    hidden = document.createElement('input');
    hidden.type = 'hidden';
    hidden.id = '_grado_membro_hidden';
    document.body.appendChild(hidden);
  }
  hidden.value = gradoAttuale || '';
  // Override selezionaGrado per intercettare la selezione
  window._gradoCambioCallback = function(val) {
    salvaCambioGradoMembro(uid, val);
  };
  renderGradoGrid();
  openM('m-grado-picker');
}

/** Salva il nuovo grado del membro su Firebase e localmente */
function salvaCambioGradoMembro(uid, nuovoGrado) {
  if (!nuovoGrado) return;
  var gradoNome = (typeof GR !== 'undefined' && GR[nuovoGrado]) ? GR[nuovoGrado].nome : nuovoGrado;
  ctConfirm('Cambiare il grado in <strong>' + gradoNome + '</strong>?', {
    title: 'Modifica Grado', ico: '🎖️', ok: 'Conferma'
  }).then(function(ok) {
    if (!ok) return;
    // Aggiorna ct_users
    var CU = lsG('ct_users', []);
    var found = false;
    CU.forEach(function(u) {
      if (u.uid === uid || String(u.id) === String(uid)) {
        u.grado = nuovoGrado; found = true;
      }
    });
    if (found) lsS('ct_users', CU);
    // Aggiorna ct_p
    var P = lsG('ct_p', []);
    P.forEach(function(p) {
      if (p.uid === uid || String(p.id) === String(uid)) p.grado = nuovoGrado;
    });
    lsS('ct_p', P);
    // Aggiorna ct_me se è l'utente corrente
    var me = lsG('ct_me', null);
    if (me && (me.uid === uid || String(me.id) === String(uid))) {
      me.grado = nuovoGrado; lsS('ct_me', me);
    }
    // Salva su Firebase
    if (window.FirebaseModule) {
      window.FirebaseModule.saveUserProfile(uid, {grado: nuovoGrado}, null).catch(function(){});
    }
    renderGestioneNucleo();
    toast('Grado aggiornato: ' + gradoNome, 'ok');
  });
}


// Ordine pagine per determinare direzione animazione
var _pgOrder = ['dash','pers','cal','rep','straord','imp','membri','comando'];
var _pgCurrent = 'dash';

function vai(pg, btn) {
  var oldIdx = _pgOrder.indexOf(_pgCurrent);
  var newIdx = _pgOrder.indexOf(pg);
  var dir = newIdx >= oldIdx ? 'pg-enter-right' : 'pg-enter-left';
  _pgCurrent = pg;
  lsS('ct_pg', pg);

  document.querySelectorAll(".nv").forEach(function(n){ n.classList.remove("on"); });
  if(btn) btn.classList.add("on");
  document.querySelectorAll(".pag").forEach(function(p){ p.classList.remove("on","pg-enter-right","pg-enter-left","pg-enter-up"); });
  var el = document.getElementById("pag-"+pg);
  if(el){ el.classList.add("on", dir); }
  chiMenu();
  // FAB: visibile SOLO sulla dashboard — gestito qui per coprire tutti i percorsi di navigazione
  _aggFabVisibility(pg);
  if(pg==="pers"){ renderPers(); if(typeof _renderStatoComando==='function') _renderStatoComando(); }
  if(pg==="cal") { renderCal(); renderTodoAg(_tdFiltroAg); renderAgendaPg(); }
  if(pg==="ag")  { renderAgendaPg(); }
  if(pg==="rep") { renderRep(); renderStraord(); }
  if(pg==="straord") { renderStraord(); }
  if(pg==="dash") { _nfRenderOreUI(); }   /* §36 — widget ore sempre allineati in Dashboard */
  if(pg==="imp"){ aggUI(); caricaSaldoFerie(); aggNotifStatus(); aggTemaUI(lsG("ct_tema","")||""); aggLastBackupDate(); caricaFontSize(); if(typeof GSync!=='undefined'&&GSync.ui) GSync.ui.renderPanel(); }
  if(pg==="todo"){ renderTodoAg(_tdFiltroAg); }
  if(pg==="agenda") { renderAgendaPg(); }
  if(pg==="membri") renderGestioneNucleo();
}

// -- Genera reparto_id dai 3 campi registrazione + suggerimento reparti esistenti --
var _aggRepartoTimer = null;
function aggiornaRepartoId() {
  var tipo = (document.getElementById('reg-tipo-struttura')||{}).value || '';
  var spec = (document.getElementById('reg-specialita')||{}).value || '';
  var sede = ((document.getElementById('reg-sede')||{}).value || '').trim().toLowerCase().replace(/\s+/g,'_');
  var id = [tipo, spec, sede].filter(Boolean).join('_');
  var prev = document.getElementById('reg-reparto-preview');
  var inp = document.getElementById('reg-reparto');
  if(prev) prev.textContent = id || '—';
  if(inp) inp.value = id;

  // Suggerimento: cerca reparti esistenti su Firebase quando l'ID è completo (tutti e 3 i campi)
  var hint = document.getElementById('reg-reparto-hint');
  if(!hint) return;
  if(!tipo || !spec || !sede) { hint.style.display = 'none'; return; }

  clearTimeout(_aggRepartoTimer);
  _aggRepartoTimer = setTimeout(async function() {
    hint.style.display = 'none';
    if(!window.FirebaseModule) return;
    try {
      var existing = await window.FirebaseModule.getUsersByReparto(id);
      if(existing.length > 0) {
        // Reparto già esistente ? mostra info rassicurante
        var cmd = existing.find(function(u){ return (u.ruolo === 'comandante' || u.ruolo === 'vice') && u.stato === 'approved'; });
        hint.innerHTML = '✅ Reparto già registrato. Potrai unirti dopo l\'approvazione del Comandante' + (cmd ? ' (<strong>' + (cmd.grado||'') + ' ' + cmd.nome + ' ' + cmd.cognome + '</strong>)' : '') + '.';
        hint.style.background = 'rgba(6,214,160,.08)';
        hint.style.borderColor = 'rgba(6,214,160,.3)';
        hint.style.color = 'var(--green)';
      } else {
        // Reparto nuovo ? avvisa che diventerà comandante
        hint.innerHTML = '🚀 Nuovo reparto: sarai il primo iscritto e diventerai automaticamente <strong>Comandante</strong>.';
        hint.style.background = 'rgba(41,121,255,.07)';
        hint.style.borderColor = 'rgba(41,121,255,.2)';
        hint.style.color = 'var(--blue)';
      }
      hint.style.display = 'block';
    } catch(e) { hint.style.display = 'none'; }
  }, 600);
}

// -- Genera reparto_id per trasferimento --
function aggiornaTrasferimentoId() {
  var tipo = (document.getElementById('trasf-tipo-struttura')||{}).value || '';
  var spec = (document.getElementById('trasf-specialita')||{}).value || '';
  var sede = ((document.getElementById('trasf-sede')||{}).value || '').trim().toLowerCase().replace(/\s+/g,'_');
  var id = [tipo, spec, sede].filter(Boolean).join('_');
  var prev = document.getElementById('trasf-reparto-preview');
  if(prev) prev.textContent = id || '—';
}

// -- Mostra schermata pending --
function _showPendingScreen(profile) {
  var ov = document.getElementById('overlay-pending');
  if(!ov) return;
  var info = document.getElementById('pending-reparto-info');
  if(info) {
    var rep = (profile.reparto || '').replace(/_/g,' ');
    info.innerHTML = '📍 Reparto: <strong>' + rep + '</strong><br>👤 ' + (profile.nome||'') + ' ' + (profile.cognome||'') + ' &middot; ' + (profile.grado||'') + '<br>🕐 Registrato il ' + (profile.registratoIl ? new Date(profile.registratoIl).toLocaleDateString('it-IT') : '—');
  }
  ov.style.display = 'flex';
  var pgApp = document.getElementById('pg-app');
  if(pgApp) { pgApp.classList.remove('on'); pgApp.style.display='none'; }
}

// -- Richiesta trasferimento reparto --
async function richiestaTrasfRep() {
  var tipo = (document.getElementById('trasf-tipo-struttura')||{}).value || '';
  var spec = (document.getElementById('trasf-specialita')||{}).value || '';
  var sede = ((document.getElementById('trasf-sede')||{}).value || '').trim().toLowerCase().replace(/\s+/g,'_');
  if(!tipo || !spec || !sede) { toast('Compila tutti i campi del trasferimento', 'err'); return; }
  var nuovoReparto = [tipo, spec, sede].join('_');
  var session = lsG('ct_session', null);
  if(!session || !session.userId) { toast('Sessione non trovata, rieffettua il login','err'); return; }
  if(!await ctConfirm('Confermi il trasferimento a "' + nuovoReparto.replace(/_/g,' ') + '"?<br><small>Perderai immediatamente l\'accesso al reparto attuale.</small>', {title:'Trasferimento', ico:'⚠️', ok:'Conferma', danger:false})) return;
  try {
    ctSpinner(true, 'Trasferimento in corso...');
    var me = lsG('ct_me', null);
    if(!me) { ctSpinner(false); toast('Profilo non trovato', 'err'); return; }

    // -- Legge del pioniere: se il reparto non esiste o non ha un Comandante ? diventa Comandante --
    var isPioniere = false;
    if(window.FirebaseModule) {
      try {
        var esistenti = await window.FirebaseModule.getUsersByReparto(nuovoReparto);
        var haCmd = esistenti.some(function(u){
          return u.ruolo === 'comandante' && (u.stato === 'approved' || u.stato === 'approvato');
        });
        isPioniere = (esistenti.length === 0 || !haCmd);
      } catch(e) {
        isPioniere = true;
      }
    } else {
      isPioniere = true;
    }

    me.reparto = nuovoReparto;
    if(isPioniere) {
      me.stato = 'approved';
      me.ruolo = 'comandante';
    } else {
      me.stato = 'pending';
      me.ruolo = 'addetto';
    }

    if(window.FirebaseModule) {
      await window.FirebaseModule.saveUserProfile(me.uid || session.userId, me, nuovoReparto);
    }
    // Aggiorna sessione — PRESERVA userId e altri campi critici
    session.reparto = nuovoReparto;
    session.ruolo = me.ruolo;
    session.stato = me.stato;
    lsS('ct_session', session);
    lsS('ct_me', me);

    // Pulisci lista colleghi e turni del vecchio reparto
    lsS('ct_p', []);
    lsS('ct_t', []);
    localStorage.removeItem('ct_my_pid');

    if(isPioniere) {
      ctSpinner(false);
      toast('Sei il primo del reparto "' + nuovoReparto.replace(/_/g,' ') + '". Sei il Comandante!', 'ok');
      // Ricarica dati Firebase del nuovo reparto
      if(window.FirebaseModule) {
        try {
          await window.FirebaseModule.loadReparto(nuovoReparto);
        } catch(e) { /* non bloccante */ }
      }
      if(typeof aggUI === 'function') aggUI();
      if(typeof renderDash === 'function') renderDash();
      if(typeof vaiBN === 'function') vaiBN('dash', 0);
    } else {
      ctSpinner(false);
      toast('Trasferimento richiesto. Attendi approvazione.', 'ok');
      _showPendingScreen(me);
    }
  } catch(e) {
    ctSpinner(false);
    toast('Errore trasferimento: ' + e.message, 'err');
  }
}

// Bottom Nav handler
var _bnOrder = ['dash','ag','cal','imp'];
function vaiBN(pg, idx) {
  console.log('[Nav] vaiBN chiamata:', pg);
  /* §49 — cambiando pagina si chiude l'eventuale sotto-pagina di Impostazioni */
  if(pg !== 'imp' && typeof chiudiSubpag === 'function'){
    try { chiudiSubpag(); } catch(e){}
  }
  _playUiSound('nav');
  haptic('light');
  document.querySelectorAll(".bn-item").forEach(function(b){ b.classList.remove("on"); });
  var bnEl = document.getElementById("bn-"+pg);
  if(bnEl) bnEl.classList.add("on");

  document.querySelectorAll(".pag").forEach(function(p){ p.classList.remove("on"); });
  var target = document.getElementById("pag-"+pg);
  if(target){
    target.classList.add("on");
    target.scrollTop = 0;
    console.log('[Nav] Pagina mostrata: pag-'+pg);
  } else {
    console.warn('[Nav] Pagina non trovata: pag-'+pg);
  }

  _pgCurrent = pg;
  lsS('ct_pg', pg);
  chiMenu();
  _aggFabVisibility(pg);
  if(typeof window._updateDinoVisibility === 'function') window._updateDinoVisibility();
  // Ferma orologio Focus quando si lascia la dashboard
  if(pg !== 'dash' && window._focusClockTimer){
    clearInterval(window._focusClockTimer);
    window._focusClockTimer = null;
  }

  if(pg==='dash'){
    renderDash();
    if(typeof aggiornaFocus === 'function') aggiornaFocus();
    if(typeof renderBachecaDash === 'function') renderBachecaDash();
  }  if(pg==='imp'){
    aggUI();
    caricaSaldoFerie();
    aggNotifStatus();
    aggTemaUI(lsG("ct_tema","")||"");
    if(typeof renderOrariPreset === 'function') renderOrariPreset();
    if(typeof renderTurniCustomImp === 'function') renderTurniCustomImp();
    /* §54 — la riga Console Superadmin deve esserci sempre (solo per l'UID) */
    try { if(typeof _saBindOpenRow === 'function') _saBindOpenRow(); } catch(e){}
    try { if(typeof _saInjectSettingsRow === 'function') _saInjectSettingsRow(); } catch(e){}
    /* §61 — sincronizza lo switch "Effetti Festivi" */
    try { if(window.ctFestivita && typeof setEffettiFestiviUI === 'function') setEffettiFestiviUI(window.ctFestivita.isEnabled()); } catch(e){}
  }
  if(pg==="pers"){ renderPers(); if(typeof _renderStatoComando==='function') _renderStatoComando(); }
  if(pg==="cal") { renderCal(); renderTodoAg(_tdFiltroAg); renderAgendaPg(); }
  if(pg==="ag")  { renderAgendaPg(); }
  if(pg==="rep") { renderRep(); renderStraord(); }
  if(pg==="comando") { if(typeof renderComando==='function') renderComando(); }
  if(pg==="todo"){ renderTodoAg(_tdFiltroAg); }
  if(pg==="agenda") { renderAgendaPg(); }
  closeFab();
}

function togMenu(){ /* sidebar rimossa */ }
function chiMenu(){
  var o=document.getElementById("ovl");
  if(o) o.classList.remove("on");
}
/* togTheme rimossa (duplicata) */


function filtra(id,q){
  q=q.toLowerCase();
  document.querySelectorAll("#"+id+" tr").forEach(function(r){
    r.style.display=r.textContent.toLowerCase().indexOf(q)!==-1?"":"none";
  });
}
function tbdg(tipo,cod){
  var t=tipo||"altro";
  var _c = _nfCodPulito(cod).toUpperCase();
  if(_c===_RECUPERO_ORE_COD) return "<span class=\"tb "+t+"\">🔄 Recupero ore</span>";
  return "<span class=\"tb "+t+"\">"+(_c||cap(tipo||""))+"</span>";
}
function fmtD(ds){try{return _parseDate(ds).toLocaleDateString("it-IT");}catch(e){return ds;}}
function cap(s){return s?s.charAt(0).toUpperCase()+s.slice(1):"";}
function pad(n){return n<10?"0"+n:""+n;}
// -- Vibrazione aptica sicura ----------------------------------
window.haptic = function(type) {
  if (!navigator.vibrate) return;
  var prefs = (typeof lsG === 'function') ? lsG('ct_prefs', {}) : {};
  if (prefs.vibra === false) return; // rispetta preferenza utente
  try {
    if (type === 'light')        navigator.vibrate(12);
    else if (type === 'medium')  navigator.vibrate(25);
    else if (type === 'success') navigator.vibrate([10, 40, 15]);
    else if (type === 'error')   navigator.vibrate([60, 40, 60]);
    else if (type === 'warning') navigator.vibrate([30, 20, 30]);
    else if (type === 'double')  navigator.vibrate([15, 60, 15]);
    else if (type === 'heavy')   navigator.vibrate(50);
    else                         navigator.vibrate(12);
  } catch(e) {}
};

// -- Snackbar M3 (alias showToast) ----------------------------
window.showToast = function(msg, isError) {
  var x = document.getElementById('ct-snackbar');
  if (!x) {
    x = document.createElement('div');
    x.id = 'ct-snackbar';
    document.body.appendChild(x);
  }
  x.textContent = msg;
  x.style.borderLeftColor = isError ? 'var(--red)' : 'var(--green)';
  // reset animazione
  x.className = '';
  void x.offsetWidth;
  x.className = 'show';
  window.haptic(isError ? 'error' : 'success');
  clearTimeout(x._hideTimer);
  x._hideTimer = setTimeout(function(){ x.className = x.className.replace('show','').trim(); }, 3000);
};

function toast(msg,tipo){
  var d=document.createElement("div");
  var tc=tipo==="ok"?" ok":tipo==="err"?" err":tipo==="warn"?" warn":"";
  d.className="noti"+tc;
  var ico=tipo==="ok"?"✓":tipo==="err"?"✗":tipo==="warn"?"⚠":"ℹ";
  d.innerHTML="<span>"+ico+"</span><span>"+msg+"</span>";
  document.getElementById("noti").appendChild(d);
  setTimeout(function(){d.style.opacity="0";},3000);
  setTimeout(function(){d.remove();},3300);
  // Feedback aptico
  window.haptic(tipo === 'err' ? 'error' : tipo === 'ok' ? 'success' : 'light');
  // Suono UI
  if(typeof _playUiSound === 'function') {
    if(tipo === 'ok')   _playUiSound('save');
    if(tipo === 'err')  _playUiSound('error');
  }
}






// ── ANAGRAFICA PROTETTA (Nome / Cognome) ──────────────────────
// Nome e Cognome di registrazione sono immutabili e SEPARATI dal nickname.
// Recupera l'anagrafica autorevole dai record di iscrizione (ct_users /
// ct_u / ct_p) invece di fidarsi di un ct_me eventualmente corrotto.
function _nomeAnagrafico(me){
  me = me || lsG('ct_me', null) || {};
  var out = { nome: (me.nome || ''), cognome: (me.cognome || '') };
  var uid = String(me.uid || me.id || '');
  if(!uid) return out;
  function _match(x){ return x && (String(x.uid || '') === uid || String(x.id || '') === uid); }
  var cands = [].concat(lsG('ct_users', []) || [], lsG('ct_u', []) || [], lsG('ct_p', []) || []);
  for(var i = 0; i < cands.length; i++){
    var c = cands[i];
    if(!_match(c)) continue;
    var n = String(c.nome || '').trim();
    // Ignora record in cui il nome coincide col nickname (dato corrotto)
    var _nick = String(c.nickname || '').trim().toLowerCase();
    if(n && (!_nick || n.toLowerCase() !== _nick)){
      out.nome = n;
      out.cognome = String(c.cognome || '').trim();
      break;
    }
  }
  return out;
}

// ── ANAGRAFICA MODIFICABILE (Nome / Cognome) ──────────────────
// Nome e Cognome sono l'anagrafica reale (turni, tesserino, colleghi) e
// restano SEPARATI dal nickname. Vengono modificati dalle Impostazioni
// Profilo (pop-up "Il mio profilo" e sezione Profilo in Impostazioni) e
// sincronizzati in locale (ct_me / ct_u / ct_p) e su Firebase
// (/utenti/{uid} + reparti/{rep}/utenti/{uid}).

// Ripulisce un campo anagrafico: niente markup, spazi normalizzati.
function _anagNorm(v){
  return String(v == null ? '' : v).replace(/[<>]/g,'').replace(/\s+/g,' ').trim();
}

// Applica Nome/Cognome a ct_me (+ cache ct_u / ct_p) con validazione.
// Ritorna { ok, err, nome, cognome, cambiato, me }.
function _applicaAnagrafica(nome, cognome){
  var me = lsG('ct_me', null);
  if(!me) return { ok:false, err:'Profilo non caricato' };
  var n = _anagNorm(nome), c = _anagNorm(cognome);
  if(n.length < 2) return { ok:false, err:'Inserisci un nome valido (min 2 lettere)' };
  if(c.length > 0 && c.length < 2) return { ok:false, err:'Cognome troppo corto (min 2 lettere)' };
  if(n.length > 40 || c.length > 40) return { ok:false, err:'Nome o cognome troppo lungo (max 40)' };

  var cambiato = (n !== String(me.nome || '')) || (c !== String(me.cognome || ''));
  me.nome = n;
  me.cognome = c;
  if(cambiato){ try{ me.anagraficaMod = new Date().toISOString(); }catch(e){} }
  lsS('ct_me', me);

  var _mia = function(x){
    if(!x) return false;
    if(me.uid && x.uid && x.uid === me.uid) return true;
    if(me.id !== undefined && String(x.id) === String(me.id)) return true;
    return false;
  };
  var U = lsG('ct_u', []);
  for(var i=0;i<U.length;i++){ if(_mia(U[i])){ U[i].nome = n; U[i].cognome = c; break; } }
  lsS('ct_u', U);

  var P = lsG('ct_p', []);
  var _pid = null; try{ _pid = localStorage.getItem('ct_my_pid'); }catch(e){}
  for(var j=0;j<P.length;j++){
    if(_mia(P[j]) || (_pid && String(P[j].id) === String(_pid))){ P[j].nome = n; P[j].cognome = c; break; }
  }
  lsS('ct_p', P);

  return { ok:true, nome:n, cognome:c, cambiato:cambiato, me:me };
}

// Scrive l'anagrafica su Firestore: /utenti/{uid} e reparti/{rep}/utenti/{uid}.
// { allowAnagraficaUpdate:true } dice a saveUserProfile di NON ripristinare
// l'anagrafica precedente (protezione anti-corruzione del nickname).
function _salvaAnagraficaCloud(me){
  try{
    var sess = lsG('ct_session', null) || {};
    var uid  = sess.userId || me.uid || me.id;
    if(!uid || !window.FirebaseModule || !window.FirebaseModule.saveUserProfile) return Promise.resolve(null);
    return Promise.resolve(window.FirebaseModule.saveUserProfile(uid, me, me.reparto, { allowAnagraficaUpdate:true }));
  }catch(e){ console.warn('_salvaAnagraficaCloud:', e && e.message); return Promise.resolve(null); }
}

function apriProfilo(){
  var me=lsG('ct_me',null);if(!me)return;

  // Anagrafica (Nome / Cognome) — modificabile, separata dal nickname.
  // Se ct_me è corrotto (nome = nickname) si usa il record autorevole.
  var _anagApri=_nomeAnagrafico(me);
  var pNome=document.getElementById('mpf-nome');
  var pCogn=document.getElementById('mpf-cognome');
  if(pNome)pNome.value=_anagApri.nome||me.nome||'';
  if(pCogn)pCogn.value=_anagApri.cognome||me.cognome||'';

  // Riferimento ai dati di registrazione (sola lettura)
  var pNomeReale=document.getElementById('mpf-nome-reale');
  if(pNomeReale){
    var _nomeReale=(((_anagApri.nome||'')+' '+(_anagApri.cognome||'')).trim())||me.nome||'\u2014';
    pNomeReale.textContent=_nomeReale;
  }

  // Nickname — campo separato, solo locale (non sovrascrive mai l'anagrafica)
  var pNick=document.getElementById('mpf-nickname');
  if(pNick)pNick.value=me.nickname||'';

  // Grado — picker in-app
  var pGrado=document.getElementById('mpf-grado');
  if(pGrado)pGrado.value=me.grado||'';
  var gradoLbl=document.getElementById('lbl-mpf-grado');
  if(gradoLbl){
    var gNome = me.grado && GR[me.grado] ? GR[me.grado].nome : (me.grado||'');
    gradoLbl.textContent = gNome || 'Tocca per scegliere...';
    gradoLbl.style.color = me.grado ? 'var(--txt)' : 'var(--txt2)';
  }

  // Preview grado
  if(me.grado && typeof prevGradoMpf === 'function') prevGradoMpf(me.grado);

  // Avatar
  setTimeout(function(){
    if(typeof renderAvatarPickerNew === 'function') renderAvatarPickerNew('mpf', 'mpf-ava-prev', 'mpf-ava');
    var mpfAvaPrev = document.getElementById('mpf-ava-prev');
    if(mpfAvaPrev && me.ava) {
      mpfAvaPrev.innerHTML = '<img src="'+me.ava+'" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">';
    }
  }, 50);

  var errEl=document.getElementById('mpf-err');
  if(errEl)errEl.classList.remove('on');
  openM('m-profilo');
}

function salvaProfilo(){
  var me=lsG('ct_me',null);if(!me)return;
  var errEl=document.getElementById('mpf-err');
  if(errEl)errEl.classList.remove('on');

  // ── Anagrafica (Nome / Cognome) — campo dedicato, separato dal nickname
  // Aggiorna ct_me + cache locali (ct_u / ct_p); la scrittura cloud avviene
  // qui sotto con { allowAnagraficaUpdate:true } per non essere ripristinata.
  var elNome=document.getElementById('mpf-nome');
  var elCogn=document.getElementById('mpf-cognome');
  var esitoAnag=_applicaAnagrafica(elNome?elNome.value:'', elCogn?elCogn.value:'');
  if(!esitoAnag.ok){
    if(errEl){ errEl.textContent=esitoAnag.err; errEl.classList.add('on'); }
    if(typeof haptic==='function') haptic('error');
    return;
  }
  me=esitoAnag.me;

  // Nickname — campo dedicato: NON tocca nome/cognome anagrafici.
  // Il nickname è mostrato solo all'utente (saluto, profilo), mai ai colleghi.
  var nickEl=document.getElementById('mpf-nickname');
  var nickname=nickEl?nickEl.value.trim():'';
  if(nickname) me.nickname=nickname; else delete me.nickname;

  // Grado — salvato anche su Firebase
  var gradoEl=document.getElementById('mpf-grado');
  var grado=gradoEl?gradoEl.value:'';
  if(grado) me.grado=grado;

  // Avatar: leggi dal campo hidden (selezionato dalla griglia)
  var avaHidden = document.getElementById('mpf-ava');
  var nuovoAva = avaHidden && avaHidden.value ? avaHidden.value : null;
  if(nuovoAva) me.ava = nuovoAva;

  lsS('ct_me', me);

  // Salva direttamente senza upload foto
  var _salvaConFoto = function(dataUrl){
    var session=lsG('ct_session',null);
    var uid=session&&session.userId?session.userId:null;
    if(dataUrl) me.ava = dataUrl;
    if(!uid || !window.FirebaseModule){
      _completaSalvataggio(me);
      return;
    }
    ctSpinner(true, 'Salvataggio profilo...');
    window.FirebaseModule.saveUserProfile(uid, me, me.reparto, { allowAnagraficaUpdate:true })
      .then(function(){ return window.FirebaseModule.savePersonale(); })
      .then(function(){
        // Anagrafica modificata: propaga a "persone" (colleghi) se presente
        if(esitoAnag.cambiato && window.FirebaseModule.savePersona) return window.FirebaseModule.savePersona();
      })
      .then(function(){ _completaSalvataggio(me); })
      .catch(function(e){
        ctSpinner(false);
        console.warn('salvaProfilo Firebase:', e.message);
        toast('Errore salvataggio: '+e.message,'err');
      });
  };

  // Aggiorna localStorage, ct_u, ct_p, DOM e mostra toast
  function _completaSalvataggio(profilo){
    ctSpinner(false);
    lsS('ct_me', profilo);
    // Aggiorna ct_session con il nuovo URL foto (persiste al refresh)
    var sess = lsG('ct_session', null);
    if(sess){
      if(profilo.ava) { sess.ava = profilo.ava; sess.fotoURL = profilo.ava; }
      lsS('ct_session', sess);
    }
    var U=lsG('ct_u',[]);
    for(var i=0;i<U.length;i++){if(U[i].id===profilo.id||U[i].uid===profilo.uid){U[i]=Object.assign({},U[i],profilo);break;}}
    lsS('ct_u',U);
    // Aggiorna ct_p — usa uid, id E nome per trovare il profilo
    var P=lsG('ct_p',[]);
    var aggiornato = false;
    for(var j=0;j<P.length;j++){
      if(P[j].uid===profilo.uid || P[j].id===profilo.id){
        if(profilo.ava) P[j].ava = profilo.ava;
        P[j].grado = profilo.grado;
        aggiornato = true;
        break;
      }
    }
    // Se non trovato per uid/id, cerca per nome
    if(!aggiornato && profilo.nome){
      var nomeNorm = ((profilo.cognome||'')+' '+(profilo.nome||'')).trim().toLowerCase();
      for(var k=0;k<P.length;k++){
        if((P[k].nome||'').toLowerCase() === nomeNorm || (P[k].nome||'').toLowerCase() === (profilo.nome||'').toLowerCase()){
          if(profilo.ava) P[k].ava = profilo.ava;
          P[k].uid = profilo.uid || P[k].uid;
          break;
        }
      }
    }
    lsS('ct_p',P);
    if(typeof _syncAvaAllSections === 'function') _syncAvaAllSections(profilo.ava||null);
    aggUI();
    // Anagrafica/Grado: aggiorna saluto Hero e widget della Dashboard
    if(typeof aggiornaHeroCard === 'function') aggiornaHeroCard();
    if(typeof aggiornaWidget === 'function') aggiornaWidget();
    closeM('m-profilo');
    toast('Profilo aggiornato \u2713','ok');
  }

  // Avvia il salvataggio — avatar già impostato da selezionaAvatar o dal campo hidden
  _salvaConFoto(nuovoAva || null);
}

// Aggiorna foto in tutte le sezioni immediatamente
function _syncAvaAllSections(avaUrl){
  // Helper: imposta avatar su un elemento con <img> tag (più affidabile di backgroundImage)
  function _setAva(el, url) {
    if (!el) return;
    if (!url) {
      el.style.backgroundImage = '';
      el.innerHTML = '👤';
      return;
    }
    el.innerHTML = '<img src="'+url+'" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block">';
    el.style.backgroundImage = '';
  }
  // Header avatar
  _setAva(document.getElementById('h-ava'), avaUrl);
  // Hero dashboard avatar — applica direttamente senza doppio caricamento
  var heroAva = document.getElementById('hero-user-ava');
  if(heroAva){
    heroAva.classList.remove('ava-loading');
    _setAva(heroAva, avaUrl);
  }
  // Impostazioni avatar
  _setAva(document.getElementById('imp-ava'), avaUrl);
  // Profilo preview
  _setAva(document.getElementById('pf-ava-prev'), avaUrl);
  // Tesserino
  var tessAva = document.getElementById('tess-ava');
  var tessPlaceholder = document.getElementById('tess-ava-placeholder');
  if(tessAva && avaUrl){ tessAva.src=avaUrl; tessAva.style.display='block'; if(tessPlaceholder)tessPlaceholder.style.display='none'; }
  else if(tessAva){ tessAva.style.display='none'; if(tessPlaceholder)tessPlaceholder.style.display=''; }
  // Widget oggi avatar
  _setAva(document.getElementById('w-ava'), avaUrl);
}
/* ============================================================
   MEGA-PATCH JS  c_turni_v3.1.0
   ============================================================ */

/* ---------- LS HELPERS (alias sicuri) — definiti all'inizio del file ---------- */

/* ---------- MAPPA CITT ? COORDINATE (meteo) ---------- */
var METEO_CITTA = {
  'roma': [41.9028, 12.4964], 'milano': [45.4654, 9.1859], 'napoli': [40.8518, 14.2681],
  'torino': [45.0703, 7.6869], 'firenze': [43.7696, 11.2558], 'bologna': [44.4949, 11.3426],
  'venezia': [45.4408, 12.3155], 'genova': [44.4056, 8.9463], 'palermo': [38.1157, 13.3615],
  'bari': [41.1171, 16.8719], 'catania': [37.5079, 15.0830], 'verona': [45.4386, 10.9928],
  'messina': [38.1938, 15.5540], 'padova': [45.4064, 11.8768], 'trieste': [45.6496, 13.7768],
  'brescia': [45.5416, 10.2118], 'taranto': [40.4644, 17.2470], 'prato': [43.8777, 11.1023],
  'reggio calabria': [38.1096, 15.6474], 'modena': [44.6471, 10.9252],
  'reggio emilia': [44.6989, 10.6297], 'perugia': [43.1107, 12.3908],
  'livorno': [43.5485, 10.3106], 'ravenna': [44.4184, 12.2035], 'cagliari': [39.2238, 9.1217],
  'foggia': [41.4621, 15.5446], 'rimini': [44.0678, 12.5695], 'salerno': [40.6824, 14.7681],
  'ferrara': [44.8381, 11.6198], 'sassari': [40.7259, 8.5557], 'quaregna': [45.5800, 8.2400],
  'caserta': [41.0742, 14.3328], 'giugliano': [40.9303, 14.1951], 'avellino': [40.9146, 14.7908],
  'benevento': [41.1297, 14.7829], 'cosenza': [39.3086, 16.2519], 'catanzaro': [38.9100, 16.5874]
};

// Icone meteo animate con SVG (Task 1)
var _SVG_SOLE = '<svg width="40" height="40" viewBox="0 0 100 100"><circle cx="50" cy="50" r="20" fill="#FFD166"/><g class="meteo-sun-rays" stroke="#FFD166" stroke-width="6" stroke-linecap="round"><line x1="50" y1="10" x2="50" y2="20"/><line x1="50" y1="80" x2="50" y2="90"/><line x1="10" y1="50" x2="20" y2="50"/><line x1="80" y1="50" x2="90" y2="50"/><line x1="22" y1="22" x2="29" y2="29"/><line x1="78" y1="78" x2="71" y2="71"/><line x1="22" y1="78" x2="29" y2="71"/><line x1="78" y1="22" x2="71" y2="29"/></g></svg>';
var _SVG_PIOGGIA = '<svg width="40" height="40" viewBox="0 0 100 100"><path class="meteo-cloud" d="M30,60 a15,15 0 0,1 10,-28 a20,20 0 0,1 35,10 a15,15 0 0,1 -5,28 z" fill="#8faac8"/><g stroke="#5b9fff" stroke-width="4" stroke-linecap="round"><line class="meteo-rain-drop" x1="40" y1="65" x2="35" y2="80"/><line class="meteo-rain-drop" x1="55" y1="65" x2="50" y2="80"/><line class="meteo-rain-drop" x1="70" y1="65" x2="65" y2="80"/></g></svg>';
var _SVG_NUVOLOSO = '<svg width="40" height="40" viewBox="0 0 100 100"><path class="meteo-cloud" d="M20,65 a18,18 0 0,1 12,-32 a22,22 0 0,1 40,8 a18,18 0 0,1 -4,24 z" fill="#8faac8"/></svg>';
var _SVG_NEVE = '<svg width="40" height="40" viewBox="0 0 100 100"><path class="meteo-cloud" d="M25,55 a15,15 0 0,1 10,-28 a20,20 0 0,1 35,10 a15,15 0 0,1 -5,28 z" fill="#c8d8e8"/><g fill="#fff" stroke="#a0b8d0" stroke-width="1"><circle class="meteo-rain-drop" cx="38" cy="72" r="3"/><circle class="meteo-rain-drop" cx="52" cy="72" r="3"/><circle class="meteo-rain-drop" cx="66" cy="72" r="3"/></g></svg>';
var _SVG_TEMPORALE = '<svg width="40" height="40" viewBox="0 0 100 100"><path class="meteo-cloud" d="M20,55 a18,18 0 0,1 12,-32 a22,22 0 0,1 40,8 a18,18 0 0,1 -4,24 z" fill="#546e7a"/><polygon class="meteo-rain-drop" points="52,58 44,75 50,75 46,90 60,68 53,68 58,58" fill="#FFD166"/></svg>';
var _SVG_NEBBIA = '<svg width="40" height="40" viewBox="0 0 100 100"><g class="meteo-cloud" stroke="#8faac8" stroke-width="5" stroke-linecap="round"><line x1="15" y1="40" x2="85" y2="40"/><line x1="20" y1="55" x2="80" y2="55"/><line x1="25" y1="70" x2="75" y2="70"/></g></svg>';
var _SVG_PARZIALE = '<svg width="40" height="40" viewBox="0 0 100 100"><circle cx="35" cy="42" r="14" fill="#FFD166"/><g stroke="#FFD166" stroke-width="4" stroke-linecap="round"><line x1="35" y1="20" x2="35" y2="26"/><line x1="35" y1="58" x2="35" y2="64"/><line x1="13" y1="42" x2="19" y2="42"/><line x1="51" y1="42" x2="57" y2="42"/></g><path class="meteo-cloud" d="M38,62 a12,12 0 0,1 8,-22 a16,16 0 0,1 28,8 a12,12 0 0,1 -4,20 z" fill="#8faac8"/></svg>';

var METEO_WMO = {
  0:  _SVG_SOLE,
  1:  _SVG_PARZIALE,
  2:  _SVG_NUVOLOSO,
  3:  _SVG_NUVOLOSO,
  45: _SVG_NEBBIA,
  48: _SVG_NEBBIA,
  51: _SVG_PIOGGIA,
  53: _SVG_PIOGGIA,
  55: _SVG_PIOGGIA,
  61: _SVG_PIOGGIA,
  63: _SVG_PIOGGIA,
  65: _SVG_PIOGGIA,
  71: _SVG_NEVE,
  73: _SVG_NEVE,
  75: _SVG_NEVE,
  77: _SVG_NEVE,
  80: _SVG_PIOGGIA,
  81: _SVG_PIOGGIA,
  82: _SVG_TEMPORALE,
  85: _SVG_NEVE,
  86: _SVG_NEVE,
  95: _SVG_TEMPORALE,
  96: _SVG_TEMPORALE,
  99: _SVG_TEMPORALE
};
var METEO_DESC = {
  0:'Sereno', 1:'Quasi sereno', 2:'Parzialmente nuvoloso', 3:'Coperto',
  45:'Nebbia', 48:'Nebbia gelata', 51:'Pioggerella', 53:'Pioggerella', 55:'Pioggerella intensa',
  61:'Pioggia', 63:'Pioggia moderata', 65:'Pioggia intensa', 71:'Neve leggera',
  73:'Neve', 75:'Neve intensa', 77:'Nevischio', 80:'Rovesci', 81:'Rovesci moderati',
  82:'Rovesci violenti', 85:'Neve', 86:'Neve intensa', 95:'Temporale', 96:'Temporale', 99:'Temporale forte'
};

// Emoji compatte per il calendario (non SVG — leggere e inline)
var METEO_CAL_EMOJI = {
  0:'☀️', 1:'🌤️', 2:'⛅', 3:'☁️',
  45:'🌫️', 48:'🌫️',
  51:'🌦️', 53:'🌦️', 55:'🌧️',
  61:'🌧️', 63:'🌧️', 65:'🌧️',
  71:'🌨️', 73:'❄️', 75:'❄️', 77:'🌨️',
  80:'🌦️', 81:'🌧️', 82:'⛈️',
  85:'❄️', 86:'❄️',
  95:'⛈️', 96:'⛈️', 99:'⛈️'
};

// Cache previsioni giornaliere: { 'YYYY-MM-DD': { wc, tMin, tMax } }
var _meteoPrevCache = {};

/* ---------- WIDGET CONF ---------- */
var WIDGET_DEF = {
  'squadra-turni': { label: "👥 Squadra &amp; Turni",  default: true },
  settimana:       { label: "📅 Turni Settimana",       default: true },
  prossimo:        { label: "⏳ Straordinari oggi",     default: true },
  alert:           { label: "🚨 Alert",                 default: true },
  scadenze:        { label: "📅 Scadenze",              default: true },
  agenda:          { label: "🗓 Agenda oggi",           default: true },
  todo:            { label: "✅ To-Do",                   default: true },
  dino:            { label: "👮 Carabiniere Runner",    default: false }
};

function getWidgetCfg() {
  var saved = lsG('ct_dash_widgets', null);
  if (!saved) {
    var def = {};
    Object.keys(WIDGET_DEF).forEach(function(k){ def[k] = WIDGET_DEF[k].default; });
    return def;
  }
  // Rimuovi chiavi non più presenti in WIDGET_DEF (widget eliminati)
  Object.keys(saved).forEach(function(k){ if(!(k in WIDGET_DEF)) delete saved[k]; });
  // Aggiungi chiavi nuove con valore default
  Object.keys(WIDGET_DEF).forEach(function(k){ if (!(k in saved)) saved[k] = WIDGET_DEF[k].default; });
  return saved;
}

var WIDGET_ID_MAP = {
  'squadra-turni': 'widget-squadra-turni',
  settimana:       'widget-settimana',
  prossimo:        'widget-prossimo',
  alert:           'widget-alert',
  scadenze:        'widget-scadenze',
  agenda:          'widget-agenda',
  todo:            'widget-todo',
  dino:            'widget-dino-dash'
};

function getWidgetOrder() {
  var saved = lsG('ct_dash_order', null);
  var allKeys = Object.keys(WIDGET_DEF);
  if (!saved) return allKeys;
  // Aggiungi chiavi nuove non ancora presenti nell'ordine salvato
  allKeys.forEach(function(k) { if (saved.indexOf(k) < 0) saved.push(k); });
  return saved;
}

function saveWidgetOrder(order) {
  lsS('ct_dash_order', order);
}

// ── BLOCCO LAYOUT WIDGET (Lock / Unlock) ──────────────────────
// Quando il layout è bloccato (default) i widget non si spostano e non si
// ridimensionano: handle, frecce e pannello "Ordine widget" restano nascosti,
// evitando spostamenti accidentali durante lo scroll.
function getWidgetLocked() { return lsG('ct_dash_locked', true) !== false; }

function applyWidgetLock() {
  var locked = getWidgetLocked();
  var app = document.getElementById('pg-app') || document.body;
  if (app) app.classList.toggle('wdg-locked', locked);
  var btn = document.getElementById('btn-dash-lock');
  if (btn) {
    btn.classList.toggle('open', !locked);
    btn.innerHTML = locked ? '🔒 Layout bloccato' : '🔓 Personalizza';
    btn.setAttribute('aria-pressed', String(locked));
    btn.title = locked ? 'Tocca per modificare la disposizione dei widget' : 'Tocca per bloccare la disposizione';
  }
  if (locked) {
    var panel = document.getElementById('dash-organizza-panel');
    if (panel) panel.classList.remove('open');
  }
}

function toggleWidgetLock() {
  var locked = !getWidgetLocked();
  lsS('ct_dash_locked', locked);
  applyWidgetLock();
  var panel = document.getElementById('dash-organizza-panel');
  if (panel) panel.classList.toggle('open', !locked);
  if (!locked && typeof renderDopList === 'function') renderDopList();
  if (navigator.vibrate) navigator.vibrate(locked ? 12 : [12, 40, 12]);
  toast(locked ? '\uD83D\uDD12 Disposizione bloccata' : '\uD83D\uDD13 Disposizione modificabile', 'ok');
}

// --------------------------------------------------------------
// WIDGET CUSTOMIZATION — Dimensione, Forma, Colonne, Righe
// --------------------------------------------------------------

function getWidgetSizes()  { return lsG('ct_dash_sizes',  {}); }
function getWidgetShapes() { return lsG('ct_dash_shapes', {}); }
function getWidgetSpans()  { return lsG('ct_dash_spans',  {}); }

function saveWidgetSize(k, v)  { var d=getWidgetSizes();  d[k]=v; lsS('ct_dash_sizes',  d); }
function saveWidgetShape(k, v) { var d=getWidgetShapes(); d[k]=v; lsS('ct_dash_shapes', d); }
function saveWidgetSpan(k, v)  { var d=getWidgetSpans();  d[k]=v; lsS('ct_dash_spans',  d); }

// Numero di colonne della griglia (max 2)
function getGridCols() { return Math.min(2, lsG('ct_dash_cols', 2)); }
function setGridCols(n) {
  n = Math.min(2, Math.max(1, n)); // clamp 1-2
  lsS('ct_dash_cols', n);
  var c = document.getElementById('wdg-container');
  if(c) c.style.gridTemplateColumns = 'repeat(' + n + ', 1fr)';
  applyWidgetSizes();
}

function applyWidgetSizes() {
  var sizes  = getWidgetSizes();
  var shapes = getWidgetShapes();
  var spans  = getWidgetSpans();
  var cols   = getGridCols();
  // Aggiorna griglia
  var c = document.getElementById('wdg-container');
  if(c) c.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)';

  Object.keys(WIDGET_ID_MAP).forEach(function(k) {
    var el = document.getElementById(WIDGET_ID_MAP[k]);
    if(!el) return;
    // Dimensione
    el.classList.remove('wdg-size-s', 'wdg-size-m', 'wdg-size-l');
    el.classList.add('wdg-size-' + (sizes[k] || 'm'));
    // Forma
    el.classList.remove('wdg-shape-round', 'wdg-shape-default', 'wdg-shape-sharp');
    el.classList.add('wdg-shape-' + (shapes[k] || 'default'));
    // Span — clamp al numero di colonne disponibili
    var sp = spans[k] || {col:1, row:1};
    var colSpan = Math.min(sp.col || 1, cols);
    el.style.gridColumn = 'span ' + colSpan;
    el.style.gridRow    = 'span ' + (sp.row || 1);
  });

  // Dino: sempre full-width × 2 righe, size L — non ridimensionabile
  var dinoEl = document.getElementById('widget-dino-dash');
  if (dinoEl) {
    dinoEl.classList.remove('wdg-size-s', 'wdg-size-m', 'wdg-size-l');
    dinoEl.classList.add('wdg-size-l');
    dinoEl.style.gridColumn = '1 / -1';
    dinoEl.style.gridRow    = 'span 2';
  }
}

function cycleWidgetSize(key) {
  var cur = getWidgetSizes()[key] || 'm';
  saveWidgetSize(key, cur==='s'?'m':cur==='m'?'l':'s');
  applyWidgetSizes(); renderDopList();
  if(navigator.vibrate) navigator.vibrate(10);
}
function cycleWidgetShape(key) {
  var cur = getWidgetShapes()[key] || 'default';
  saveWidgetShape(key, cur==='round'?'default':cur==='default'?'sharp':'round');
  applyWidgetSizes(); renderDopList();
  if(navigator.vibrate) navigator.vibrate(10);
}
function cycleWidgetCol(key) {
  var sp = getWidgetSpans()[key] || {col:1,row:1};
  var cols = getGridCols();
  // Cicla: 1 ? 2 ? (3 se griglia a 3) ? 1
  var maxCol = cols;
  sp.col = (sp.col || 1) >= maxCol ? 1 : (sp.col || 1) + 1;
  saveWidgetSpan(key, sp);
  applyWidgetSizes(); renderDopList();
  if(navigator.vibrate) navigator.vibrate(10);
}
function cycleWidgetRow(key) {
  var sp = getWidgetSpans()[key] || {col:1,row:1};
  sp.row = (sp.row || 1) >= 2 ? 1 : 2;
  saveWidgetSpan(key, sp);
  applyWidgetSizes(); renderDopList();
  if(navigator.vibrate) navigator.vibrate(10);
}

// ─────────────────────────────────────────────────────────────
// WIDGET RESIZE HANDLE — drag diretto sull'angolo del widget
// Snap ai 4 preset: compact 1x1 · normal 1x1 · wide 2x1 · full 2x2
// ─────────────────────────────────────────────────────────────
function initWidgetResize() {
  var container = document.getElementById('wdg-container');
  if (!container) return;
  var tooltip = document.getElementById('wdg-resize-tooltip');
  if (!tooltip) return;   /* §38 — maniglie di resize rimosse dalla Dashboard */

  // Inietta handle in ogni widget che non ce l'ha gia
  container.querySelectorAll('.wdg-wrap[data-wid]').forEach(function(wrap) {
    if (wrap.querySelector('.wdg-resize-handle')) return;
    var handle = document.createElement('div');
    handle.className = 'wdg-resize-handle';
    handle.setAttribute('title', 'Trascina per ridimensionare · Doppio tap per ciclo preset');
    wrap.style.position = 'relative';
    wrap.appendChild(handle);
  });

  var PRESETS = [
    { col:1, row:1, size:'s', label:'Compatto 1x1' },
    { col:1, row:1, size:'m', label:'Normale 1x1'  },
    { col:2, row:1, size:'m', label:'Largo 2x1'    },
    { col:2, row:2, size:'l', label:'Grande 2x2'   }
  ];

  function _presetIndex(sp, sz) {
    var c = sp.col || 1, r = sp.row || 1;
    if (sz === 's') return 0;
    if (c >= 2 && r >= 2) return 3;
    if (c >= 2) return 2;
    return 1;
  }

  function _showTooltip(label, x, y, presetIdx) {
    if (!tooltip) return;
    // Icone visive dei 4 preset come mini-SVG
    var icons = [
      // Compatto 1x1 S
      '<svg width="20" height="20" viewBox="0 0 20 20"><rect x="2" y="2" width="16" height="16" rx="3" fill="currentColor" opacity=".9"/></svg>',
      // Normale 1x1 M
      '<svg width="20" height="20" viewBox="0 0 20 20"><rect x="1" y="1" width="18" height="18" rx="3" fill="currentColor" opacity=".9"/></svg>',
      // Largo 2x1
      '<svg width="36" height="20" viewBox="0 0 36 20"><rect x="1" y="1" width="34" height="18" rx="3" fill="currentColor" opacity=".9"/></svg>',
      // Grande 2x2
      '<svg width="36" height="36" viewBox="0 0 36 36"><rect x="1" y="1" width="34" height="34" rx="3" fill="currentColor" opacity=".9"/></svg>'
    ];
    var idx = presetIdx !== undefined ? presetIdx : -1;
    var iconsHtml = icons.map(function(svg, i) {
      return '<span style="opacity:' + (i === idx ? '1' : '.25') + ';color:' + (i === idx ? '#5b9fff' : 'var(--txt2)') + ';display:inline-flex;align-items:center">' + svg + '</span>';
    }).join('');
    tooltip.innerHTML = '<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">' + iconsHtml + '</div>'
      + '<div style="font-size:11px;font-weight:700;color:#fff;text-align:center">' + label + '</div>';
    // Posiziona sopra il cursore, centrato, senza uscire dallo schermo
    var tw = 170; // larghezza stimata tooltip
    var left = Math.max(8, Math.min(x - tw / 2, window.innerWidth - tw - 8));
    var top  = Math.max(8, y - 90);
    tooltip.style.left = left + 'px';
    tooltip.style.top  = top  + 'px';
    tooltip.classList.add('visible');
  }

  function _hideTooltip() {
    if (tooltip) tooltip.classList.remove('visible');
  }

  function _calcPreset(deltaX, deltaY, startIdx, cols) {
    var STEP = 45; // step ridotto per touch (era 60)
    var combined = Math.round(deltaX / STEP) + Math.round(deltaY / STEP);
    var idx = Math.max(0, Math.min(PRESETS.length - 1, startIdx + combined));
    var p = { col: Math.min(PRESETS[idx].col, cols), row: PRESETS[idx].row, size: PRESETS[idx].size, label: PRESETS[idx].label };
    return { idx: idx, preset: p };
  }

  function _applyPreset(key, preset, skipSave) {
    if (!skipSave) {
      saveWidgetSpan(key, { col: preset.col, row: preset.row });
      saveWidgetSize(key, preset.size);
    }
    applyWidgetSizes();
    if (!skipSave) renderDopList();
    var el = document.getElementById(WIDGET_ID_MAP[key]);
    if (el) {
      el.classList.remove('snap-anim');
      void el.offsetWidth;
      el.classList.add('snap-anim');
      setTimeout(function() { el.classList.remove('snap-anim'); }, 300);
    }
    if (!skipSave && navigator.vibrate) navigator.vibrate([10, 30, 10]);
  }

  // Applica anteprima live senza salvare — aggiorna solo gridColumn/gridRow/size class
  function _previewPreset(key, preset) {
    var el = document.getElementById(WIDGET_ID_MAP[key]);
    if (!el) return;
    var cols = getGridCols();
    var colSpan = Math.min(preset.col, cols);
    el.style.gridColumn = 'span ' + colSpan;
    el.style.gridRow    = 'span ' + (preset.row || 1);
    el.classList.remove('wdg-size-s', 'wdg-size-m', 'wdg-size-l');
    el.classList.add('wdg-size-' + preset.size);
  }

  container.querySelectorAll('.wdg-resize-handle').forEach(function(handle) {
    var wrap = handle.closest('.wdg-wrap');
    var key  = wrap ? wrap.dataset.wid : null;
    if (!key) return;

    var startX, startY, startIdx, lastIdx, isDragging = false;

    function onStart(cx, cy) {
      if (getWidgetLocked()) return; // layout bloccato: nessun ridimensionamento
      var sp = getWidgetSpans()[key] || { col:1, row:1 };
      var sz = getWidgetSizes()[key] || 'm';
      startX = cx; startY = cy;
      startIdx = _presetIndex(sp, sz);
      lastIdx = startIdx;
      isDragging = true;
      wrap.classList.add('resizing');
      _showTooltip(PRESETS[startIdx].label, cx, cy, startIdx);
    }

    function onMove(cx, cy) {
      if (!isDragging) return;
      var r = _calcPreset(cx - startX, cy - startY, startIdx, getGridCols());
      _showTooltip(r.preset.label, cx, cy, r.idx);
      // Anteprima live: applica dimensione senza salvare, solo se cambiata
      if (r.idx !== lastIdx) {
        lastIdx = r.idx;
        _previewPreset(key, r.preset);
        if (navigator.vibrate) navigator.vibrate(8); // micro-haptic per ogni snap
      }
    }

    function onEnd(cx, cy) {
      if (!isDragging) return;
      isDragging = false;
      wrap.classList.remove('resizing');
      _hideTooltip();
      var r = _calcPreset(cx - startX, cy - startY, startIdx, getGridCols());
      if (r.idx !== startIdx) {
        // Conferma: salva e applica definitivamente
        _applyPreset(key, r.preset);
      } else {
        // Annullato: ripristina lo stato originale
        _previewPreset(key, PRESETS[startIdx]);
      }
    }

    // Mouse
    handle.addEventListener('mousedown', function(e) {
      e.preventDefault(); e.stopPropagation();
      onStart(e.clientX, e.clientY);
      function mm(e) { onMove(e.clientX, e.clientY); }
      function mu(e) { onEnd(e.clientX, e.clientY); document.removeEventListener('mousemove', mm); document.removeEventListener('mouseup', mu); }
      document.addEventListener('mousemove', mm);
      document.addEventListener('mouseup', mu);
    });

    // Touch
    handle.addEventListener('touchstart', function(e) {
      e.stopPropagation();
      var t = e.touches[0];
      onStart(t.clientX, t.clientY);
    }, { passive: true });

    handle.addEventListener('touchmove', function(e) {
      e.preventDefault();
      var t = e.touches[0];
      onMove(t.clientX, t.clientY);
    }, { passive: false });

    handle.addEventListener('touchend', function(e) {
      var t = e.changedTouches[0];
      onEnd(t.clientX, t.clientY);
    });

    // Double tap/click: cicla al preset successivo
    var _lastTap = 0;
    handle.addEventListener('click', function(e) {
      e.stopPropagation();
      var now = Date.now();
      if (now - _lastTap < 350) {
        var sp  = getWidgetSpans()[key] || { col:1, row:1 };
        var sz  = getWidgetSizes()[key] || 'm';
        var idx = _presetIndex(sp, sz);
        var next = (idx + 1) % PRESETS.length;
        var cols = getGridCols();
        var p = { col: Math.min(PRESETS[next].col, cols), row: PRESETS[next].row, size: PRESETS[next].size, label: PRESETS[next].label };
        _applyPreset(key, p);
      }
      _lastTap = now;
    });
  });
}

function applyWidgetOrder() {
  var order = getWidgetOrder();
  var container = document.getElementById('wdg-container');
  if (!container) return;
  order.forEach(function(k) {
    var el = document.getElementById(WIDGET_ID_MAP[k]);
    if (el) container.appendChild(el);
  });
  applyWidgetSizes();
  // Inizializza/aggiorna gli handle di resize dopo ogni riordino
  setTimeout(initWidgetResize, 0);
}

function moveWidget(key, dir) {
  if (getWidgetLocked()) { toast('Layout bloccato: sbloccalo per spostare i widget', 'info'); return; }
  var order = getWidgetOrder();
  var idx = order.indexOf(key);
  if (idx < 0) return;
  var newIdx = idx + dir;
  if (newIdx < 0 || newIdx >= order.length) return;
  order.splice(idx, 1);
  order.splice(newIdx, 0, key);
  saveWidgetOrder(order);
  applyWidgetOrder();
  renderDopList();
}

function toggleDashOrganizza(btn) {
  if (getWidgetLocked()) { toggleWidgetLock(); return; }
  var panel = document.getElementById('dash-organizza-panel');
  var isOpen = panel.classList.toggle('open');
  btn.classList.toggle('open', isOpen);
  if (isOpen) {
    renderDopList();
    // Rianima i widget su richiesta esplicita dell'utente (evita reveal continui)
    if(typeof _frostReveal === 'function') _frostReveal();
  }
}

function renderDopList() {
  var el = document.getElementById('dop-list');
  if (!el) return;
  var order  = getWidgetOrder();
  var cfg    = getWidgetCfg();
  var sizes  = getWidgetSizes();
  var spans  = getWidgetSpans();
  var cols   = getGridCols();

  // Selettore colonne griglia — solo 1 e 2 colonne (3 rimossa)
  var gridHtml = '<div class="dop-grid-sel">'
    + '<span class="dop-grid-lbl">☷ Colonne griglia</span>'
    + [1,2].map(function(n){
        var rects = Array(n).fill(0).map(function(_,i){
          var w = Math.floor(26/n)-2;
          var x = 1 + i*(w+2);
          return '<rect x="'+x+'" y="2" width="'+w+'" height="12" rx="2" fill="currentColor"/>';
        }).join('');
        return '<button class="dop-grid-btn' + (cols===n?' active':'') + '" onclick="setGridCols('+n+')" title="'+n+' colonne">'
          + '<svg width="30" height="16" viewBox="0 0 30 16">'+rects+'</svg>'
          + '<span>'+n+'</span>'
          + '</button>';
      }).join('')
    + '</div>';

  // Lista widget — ogni riga ha 4 preset visivi
  var listHtml = order.map(function(k) {
    var on    = cfg[k];
    var label = WIDGET_DEF[k] ? WIDGET_DEF[k].label : k;
    var sp    = spans[k] || {col:1, row:1};
    var sz    = sizes[k] || 'm';

    // Preset: compatto / normale / largo / grande
    // Ogni preset è un mini-rettangolo SVG che mostra visivamente la forma
    var presets = [
      { id:'compact', col:1, row:1, size:'s',
        svg:'<rect x="1" y="4" width="12" height="8" rx="2" fill="currentColor"/>' },
      { id:'normal',  col:1, row:1, size:'m',
        svg:'<rect x="1" y="2" width="12" height="12" rx="2" fill="currentColor"/>' },
      { id:'wide',    col:Math.min(2,cols), row:1, size:'m',
        svg:'<rect x="1" y="4" width="22" height="8" rx="2" fill="currentColor"/>' },
      { id:'full',    col:cols, row:2, size:'l',
        svg:'<rect x="1" y="1" width="22" height="14" rx="2" fill="currentColor"/>' }
    ];

    var activePre = 'normal';
    if(sz==='s') activePre = 'compact';
    else if(sz==='l' && sp.row>=2) activePre = 'full';
    else if((sp.col||1)>=2) activePre = 'wide';

    var titles = { compact:'Compatto', normal:'Normale', wide:'Largo', full:'Grande' };

    return '<div class="dop-item" draggable="true" data-wid="' + k + '">'
      + '<span class="dop-handle">≡</span>'
      + '<span class="dop-label">' + label + '</span>'
      + '<div class="dop-presets">'
      + presets.map(function(p){
          return '<button class="dop-preset-btn' + (activePre===p.id?' active':'') + '" '
            + 'title="' + titles[p.id] + '" '
            + 'onclick="applyWidgetPreset(\'' + k + '\',\'' + p.id + '\',' + p.col + ',' + p.row + ',\'' + p.size + '\')">'
            + '<svg width="26" height="16" viewBox="0 0 26 16">' + p.svg + '</svg>'
            + '</button>';
        }).join('')
      + '</div>'
      + '<button class="dop-toggle' + (on ? ' on' : '') + '" onclick="toggleWidgetDash(\'' + k + '\',this)"></button>'
      + '</div>';
  }).join('');

  el.innerHTML = gridHtml + listHtml;
  initDopDrag();
}

// Applica preset combinato (span + size) in un click
function applyWidgetPreset(key, presetId, col, row, size) {
  var cols = getGridCols();
  saveWidgetSpan(key, { col: Math.min(col, cols), row: row });
  saveWidgetSize(key, size);
  applyWidgetSizes();
  renderDopList();
  if(navigator.vibrate) navigator.vibrate(12);
}

function initDopDrag() {
  var items = document.querySelectorAll('#dop-list .dop-item');
  var dragSrc = null;
  items.forEach(function(item) {
    item.addEventListener('dragstart', function(e) {
      dragSrc = this; this.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    item.addEventListener('dragend', function() {
      this.classList.remove('dragging');
      document.querySelectorAll('#dop-list .dop-item').forEach(function(i){ i.classList.remove('drag-over'); });
    });
    item.addEventListener('dragover', function(e) {
      e.preventDefault();
      if (this !== dragSrc) {
        document.querySelectorAll('#dop-list .dop-item').forEach(function(i){ i.classList.remove('drag-over'); });
        this.classList.add('drag-over');
      }
    });
    item.addEventListener('drop', function(e) {
      e.preventDefault();
      if (!dragSrc || dragSrc === this) return;
      var srcKey = dragSrc.dataset.wid, dstKey = this.dataset.wid;
      var order = getWidgetOrder();
      var si = order.indexOf(srcKey), di = order.indexOf(dstKey);
      if (si < 0 || di < 0) return;
      order.splice(si, 1); order.splice(di, 0, srcKey);
      saveWidgetOrder(order); applyWidgetOrder(); renderDopList();
    });
    item.addEventListener('touchstart', function(e) {
      dragSrc = this; this.classList.add('dragging');
    }, {passive:true});
    item.addEventListener('touchmove', function(e) {
      e.preventDefault();
      var y = e.touches[0].clientY;
      var els = Array.from(document.querySelectorAll('#dop-list .dop-item'));
      els.forEach(function(i){ i.classList.remove('drag-over'); });
      var target = els.find(function(i) {
        if (i === dragSrc) return false;
        var r = i.getBoundingClientRect();
        return y >= r.top && y <= r.bottom;
      });
      if (target) target.classList.add('drag-over');
    }, {passive:false});
    item.addEventListener('touchend', function() {
      this.classList.remove('dragging');
      var target = document.querySelector('#dop-list .dop-item.drag-over');
      if (target && dragSrc && target !== dragSrc) {
        var srcKey = dragSrc.dataset.wid, dstKey = target.dataset.wid;
        var order = getWidgetOrder();
        var si = order.indexOf(srcKey), di = order.indexOf(dstKey);
        if (si >= 0 && di >= 0) {
          order.splice(si, 1); order.splice(di, 0, srcKey);
          saveWidgetOrder(order); applyWidgetOrder(); renderDopList();
        }
      }
      document.querySelectorAll('#dop-list .dop-item').forEach(function(i){ i.classList.remove('drag-over'); });
      dragSrc = null;
    });
  });
}


/* ---------- RENDER DASHBOARD CENTRALE ---------- */
function renderDash() {
  var me = lsG("ct_me", null);
  if (!me) return;
  _syncMyPid();
  // Skeleton durante sync Firebase
  if(window._widgetSyncPending) skeletonDash();
  var cfg = getWidgetCfg();
  aggiornaWidget();
  aggiornaHeroCard();
  aggiornaSquadra();
  renderWidgetMeteo(me); // meteo sempre — popola la Hero Card
  // Widget settimana: renderizzato subito (senza meteo se cache vuota),
  // poi ri-renderizzato da _aggiornaPrevisioniCal con le icone meteo
  if (cfg.settimana)       renderWidgetSettimana(me);
  if (cfg.prossimo)        renderWidgetProssimo(me);
  if (cfg.alert)           renderWidgetAlert();
  if (cfg.scadenze)        renderWidgetScadenze();
  if (cfg.agenda)          renderWidgetAgenda();
  if (cfg.todo)            renderWidgetTodo();
  if(window._heroRingTimer) clearInterval(window._heroRingTimer);
  window._heroRingTimer = setInterval(aggiornaHeroCard, 60000);
  var map = {
    'squadra-turni':'widget-squadra-turni', settimana:'widget-settimana',
    prossimo:'widget-prossimo', alert:'widget-alert', scadenze:'widget-scadenze',
    agenda:'widget-agenda', todo:'widget-todo', dino:'widget-dino-dash'
  };
  Object.keys(map).forEach(function(k) {
    var el = document.getElementById(map[k]);
    if (!el) return;
    if (!cfg[k]) { el.style.display = "none"; return; }
    if (k !== "turno") el.style.display = "block";
  });
  // Dino: mostra solo se abilitato E sulla home
  var dinoCfg = cfg['dino'];
  var dinoEl = document.getElementById('widget-dino-dash');
  if(dinoEl) dinoEl.style.display = dinoCfg ? '' : 'none';
  applyWidgetOrder();
  applyWidgetLock();
  renderDashWidgetToggles();
  var panel = document.getElementById('dash-organizza-panel');
  if (panel && panel.classList.contains('open')) renderDopList();
  // Effetti premium — avvia dopo che il DOM è aggiornato
  setTimeout(initPremiumEffects, 50);
  // Resize handle — ri-inietta dopo ogni render
  setTimeout(initWidgetResize, 60);
}

/* ---------- WIDGET STRAORDINARI OGGI ---------- */
function renderWidgetProssimo(me) {
  /* §49 — non uscire se manca il wrapper: gli #wstr-* possono vivere altrove
     (es. dopo un refactor della Dashboard). Si aggiorna ciò che esiste. */
  var el = document.getElementById('widget-prossimo');

  var oggi = _oggi();
  /* Normalizza SEMPRE le date: voci legacy in DD/MM/YYYY non venivano contate */
  var tutti = _salvVociLavoro(lsG('ct_straord', [])).map(function(v){
    var c = {}; for(var k in v) c[k] = v[k];
    c.data = (_nfNormDataISO(v.data) || '').slice(0, 10);
    return c;
  }).filter(function(v){ return /^\d{4}-\d{2}-\d{2}$/.test(v.data); });

  // Ore oggi
  var oggiVoci = tutti.filter(function(v){ return v.data === oggi; });
  var oggiMin = oggiVoci.reduce(function(acc,v){ return acc + (v.ore||0)*60 + (v.min||0); }, 0);
  var oggiH = Math.floor(oggiMin/60), oggiM = oggiMin%60;

  // Totale mese corrente
  var mesePfx = oggi.slice(0,7);
  var meseMin = tutti.filter(function(v){ return v.data && v.data.startsWith(mesePfx); })
    .reduce(function(acc,v){ return acc + (v.ore||0)*60 + (v.min||0); }, 0);
  var meseH = Math.floor(meseMin/60);

  // Soglia mensile (default 20h, configurabile)
  var soglia = (lsG('ct_straord_soglia', null) || 20) * 60;
  var pct = Math.min(100, Math.round(meseMin / soglia * 100));

  var oreEl  = document.getElementById('wstr-ore-oggi');
  var meseEl = document.getElementById('wstr-mese-val');
  var barEl  = document.getElementById('wstr-bar-fill');
  var barLbl = document.getElementById('wstr-bar-lbl');
  var turnoLbl = document.getElementById('wstr-turno-lbl');

  if (oreEl)  oreEl.textContent  = oggiH + 'h ' + ('0'+oggiM).slice(-2) + 'm';
  if (meseEl) meseEl.textContent = meseH + 'h';
  if (barEl)  { barEl.style.width = pct + '%'; barEl.style.background = pct >= 100 ? 'var(--green)' : 'var(--blue)'; }
  if (barLbl) barLbl.textContent = meseH + 'h / ' + Math.floor(soglia/60) + 'h mensili';

  // Salvadanaio ore disponibili per il recupero
  var salvEl = document.getElementById('wstr-salv-val');
  if (salvEl && typeof salvadanaioOre === 'function') salvEl.textContent = _minLabel(salvadanaioOre().minDisponibili);

  // Turno di oggi
  if (turnoLbl && me) {
    var T = lsG('ct_t', []);
    var turnoOggi = T.find(function(t){ return _isMioTurnoStrict(t, me) && t.data === oggi; });
    turnoLbl.textContent = turnoOggi ? (turnoOggi.orario || turnoOggi.tipo || '') : '';
  }
}


/* ---------- WIDGET SETTIMANA ---------- */
function renderWidgetSettimana(me) {
  var el = document.getElementById('w-settimana-list');
  if(!el) return;
  if(!me) { el.innerHTML = ''; return; }

  var now = new Date();
  // Lunedì della settimana corrente
  var lun = new Date(now);
  lun.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  lun.setHours(0,0,0,0);

  var T = lsG('ct_t', []);
  var giorniNomi = ['Lun','Mar','Mer','Gio','Ven','Sab','Dom'];
  var colori = {
    mattina:'#FF8C00', ml:'#FF8C00',
    pomeriggio:'#E91E63', pl:'#E91E63',
    notte:'#1565C0', sera:'#1565C0',
    riposo:'#37474F', recupero:'#37474F',
    ferie:'#00897B', licenza:'#00897B',
    permesso:'#7B1FA2', '937':'#7B1FA2', '104':'#7B1FA2',
    ls:'#C62828', fest:'#F57F17', corso:'#1976D2', esame:'#1976D2'
  };

  var html = '<div class="wdg-settimana-grid">';
  for(var i = 0; i < 7; i++) {
    var giorno = new Date(lun);
    giorno.setDate(lun.getDate() + i);
    var ds = giorno.getFullYear()+'-'+('0'+(giorno.getMonth()+1)).slice(-2)+'-'+('0'+giorno.getDate()).slice(-2);
    var isOggi = ds === (now.getFullYear()+'-'+('0'+(now.getMonth()+1)).slice(-2)+'-'+('0'+now.getDate()).slice(-2));
    var mioT = _mioTurnoDelGiorno(T, me, ds);
    var tipo = mioT ? (_codiceToTipo[mioT.codice] || mioT.tipo || 'riposo') : 'riposo';
    var sigla = mioT ? (mioT.codice || (_TURNO_SIGLA[tipo] || tipo.slice(0,2).toUpperCase())) : 'R';
    var col = colori[tipo] || '#37474F';
    var orario = mioT && mioT.orario ? mioT.orario.replace('-','\n') : '';

    html += '<div class="wdg-sett-day' + (isOggi ? ' wdg-sett-oggi' : '') + '">';
    html += '<div class="wdg-sett-nome">' + giorniNomi[i] + '</div>';
    html += '<div class="wdg-sett-num' + (isOggi ? ' wdg-sett-num-oggi' : '') + '">' + giorno.getDate() + '</div>';
    html += '<div class="wdg-sett-chip" style="background:' + col + '22;color:' + col + ';border:1px solid ' + col + '55">' + sigla + '</div>';
    if(orario) html += '<div class="wdg-sett-ora">' + orario + '</div>';

    // Icona meteo predittiva — solo giorni presenti e futuri con dati disponibili
    var oggiStr = now.getFullYear()+'-'+('0'+(now.getMonth()+1)).slice(-2)+'-'+('0'+now.getDate()).slice(-2);
    var isFutureOrToday = ds >= oggiStr;
    var meteoCache = (typeof _meteoPrevCache !== 'undefined') ? _meteoPrevCache : {};
    var prevDs = meteoCache[ds];
    if (isFutureOrToday && prevDs && prevDs.wc !== undefined) {
      var wEmoji = (typeof METEO_CAL_EMOJI !== 'undefined') ? (METEO_CAL_EMOJI[prevDs.wc] || '') : '';
      var wTemp  = (prevDs.tMax !== null && prevDs.tMax !== undefined) ? prevDs.tMax + '°' : '';
      var wDesc  = (typeof METEO_DESC !== 'undefined') ? (METEO_DESC[prevDs.wc] || '') : '';
      if (wEmoji) {
        html += '<div class="wdg-sett-meteo" title="' + wDesc + (wTemp ? ' · ' + wTemp : '') + '">'
          + '<span>' + wEmoji + '</span>'
          + (wTemp ? '<span class="wdg-sett-meteo-temp">' + wTemp + '</span>' : '')
          + '</div>';
      }
    }

    html += '</div>';
  }
  html += '</div>';
  el.innerHTML = html;
}

/* ---------- WIDGET METEO ---------- */
var _meteoCache = null;
function renderWidgetMeteo(me){
  // Usa città configurata dall'utente, altrimenti deriva dal reparto
  var cittaCustom = lsG('ct_meteo_citta', null);
  var query;
  if(cittaCustom && cittaCustom.trim()) {
    query = cittaCustom.trim().toLowerCase();
  } else {
    var reparto=(me.reparto||'').toLowerCase().trim();
    var SKIP=['stazione','compagnia','reparto','nucleo','distaccamento','comando','gruppo','sezione','centro','di','della','del','dei'];
    var parole=reparto.split(/[\s,]+/).filter(function(p){return p.length>2&&SKIP.indexOf(p)<0;});
    query=parole[0]||reparto.split(' ')[0]||'roma';
  }

  var cacheKey='ct_meteo_'+query;
  var cached=lsG(cacheKey,null);
  if(cached&&cached.ts&&(Date.now()-cached.ts<1800000)){
    _aggiornaUIMeteo(cached.data);
    _aggiornaPrevisioniCal(cached.data); // ripristina cache previsioni da LS
    var cEl=document.getElementById('wm-citta');
    if(cEl)cEl.textContent=cached.citta;
    var heroCitta=document.getElementById('hero-meteo-citta');
    if(heroCitta)heroCitta.textContent=cached.citta||'';
    return;
  }

  var geoUrl='https://geocoding-api.open-meteo.com/v1/search?name='
    +encodeURIComponent(query)+'&count=1&language=it&countryCode=IT';

  fetch(geoUrl).then(function(r){return r.json();}).then(function(geo){
    if(!geo.results||!geo.results.length)throw new Error('citta non trovata');
    var loc=geo.results[0];
    var lat=loc.latitude,lon=loc.longitude,nomeCitta=loc.name;
    // Aggiorna città nel widget e nella Hero Card
    var cEl=document.getElementById('wm-citta');
    if(cEl)cEl.textContent=nomeCitta;
    var heroCitta=document.getElementById('hero-meteo-citta');
    if(heroCitta)heroCitta.textContent=nomeCitta;
    var meteoUrl='https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon
      +'&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code'
      +'&daily=weather_code,temperature_2m_max,temperature_2m_min'
      +'&wind_speed_unit=kmh&timezone=Europe%2FRome&forecast_days=16';
    return fetch(meteoUrl).then(function(r){return r.json();}).then(function(data){
      lsS(cacheKey,{ts:Date.now(),data:data,citta:nomeCitta});
      _aggiornaUIMeteo(data);
      _aggiornaPrevisioniCal(data); // popola _meteoPrevCache e aggiorna il calendario
    });
  }).catch(function(){
    var el=document.getElementById('wm-desc');
    if(el)el.textContent='Meteo non disponibile';
    var heroDesc=document.getElementById('hero-meteo-desc');
    if(heroDesc)heroDesc.textContent='—';
  });
}

function _aggiornaUIMeteo(data) {
  var c = data.current;
  var wc = c.weather_code;
  var icoHtml = METEO_WMO[wc] || '<span class="meteo-cloud">🌤️</span>';
  var temp = Math.round(c.temperature_2m) + '°C';
  var desc = METEO_DESC[wc] || '';
  var umi  = c.relative_humidity_2m;
  var vento = Math.round(c.wind_speed_10m);

  // Widget meteo separato (se visibile)
  var icoEl = document.getElementById('wm-ico');
  if(icoEl) icoEl.innerHTML = icoHtml;
  var tempEl = document.getElementById('wm-temp'); if(tempEl) tempEl.textContent = temp;
  var descEl = document.getElementById('wm-desc'); if(descEl) descEl.textContent = desc;
  var umiEl  = document.getElementById('wm-umi');  if(umiEl)  umiEl.textContent  = umi;
  var ventoEl= document.getElementById('wm-vento');if(ventoEl)ventoEl.textContent= vento;

  // Hero Card — meteo compatto
  var heroIco  = document.getElementById('hero-meteo-ico');
  var heroTemp = document.getElementById('hero-meteo-temp');
  var heroDesc = document.getElementById('hero-meteo-desc');
  var heroUmi  = document.getElementById('hero-meteo-umi');
  var heroVento= document.getElementById('hero-meteo-vento');
  // Usa innerHTML per l'icona SVG (non textContent che striperebbe i tag)
  if(heroIco) heroIco.innerHTML = icoHtml;
  if(heroTemp)  heroTemp.textContent = temp;
  if(heroDesc)  heroDesc.textContent = desc;
  if(heroUmi)   heroUmi.textContent  = umi;
  if(heroVento) heroVento.textContent= vento;
}

/**
 * Popola _meteoPrevCache con le previsioni giornaliere (daily) da Open-Meteo.
 * Poi aggiorna il calendario se è visibile.
 * @param {object} data — risposta JSON di Open-Meteo (con .daily)
 */
function _aggiornaPrevisioniCal(data) {
  if (!data || !data.daily) return;
  var d = data.daily;
  var dates   = d.time            || [];
  var codes   = d.weather_code    || [];
  var tMax    = d.temperature_2m_max || [];
  var tMin    = d.temperature_2m_min || [];

  // Ricostruisce la cache giornaliera
  _meteoPrevCache = {};
  for (var i = 0; i < dates.length; i++) {
    _meteoPrevCache[dates[i]] = {
      wc:   codes[i],
      tMax: tMax[i] !== undefined ? Math.round(tMax[i]) : null,
      tMin: tMin[i] !== undefined ? Math.round(tMin[i]) : null
    };
  }

  // Aggiorna il calendario se è aperto
  var calPag = document.getElementById('pag-cal');
  if (calPag && calPag.classList.contains('on')) {
    renderCal();
  }

  // Aggiorna il widget settimana (sempre — è sulla dashboard)
  // Usa setTimeout(0) per non sovrascrivere il render di renderDash che potrebbe
  // chiamare renderWidgetSettimana subito dopo con _meteoPrevCache già popolato
  var me = lsG('ct_me', null);
  if (me && typeof renderWidgetSettimana === 'function') {
    setTimeout(function() { renderWidgetSettimana(me); }, 0);
  }
}

function salvaMeteoCity() {
  var el = document.getElementById('imp-meteo-citta');
  if(!el) return;
  var citta = el.value.trim();
  lsS('ct_meteo_citta', citta);
  // Salva su Firebase nel profilo utente
  var me = lsG('ct_me', null);
  if(me) {
    me.meteoCitta = citta;
    lsS('ct_me', me);
    if(window.FirebaseModule) {
      var session = lsG('ct_session', null);
      var uid = session && session.userId ? session.userId : null;
      if(uid) {
        window.FirebaseModule.saveUserProfile(uid, me, me.reparto).catch(function(e){ console.warn('salvaMeteoCity:', e.message); });
        window.FirebaseModule.savePersonale().catch(function(e){});
      }
    }
  }
  // Invalida cache e ricarica meteo
  localStorage.removeItem('ct_meteo_' + citta.toLowerCase());
  var me2 = lsG('ct_me', null);
  if(me2) renderWidgetMeteo(me2);
  toast('Città meteo salvata: ' + (citta || 'automatica'), 'ok');
}

function aggiornaPreviewMeteo(val) {
  var el = document.getElementById('imp-meteo-preview');
  if(el) el.textContent = val ? 'Meteo per: ' + val : 'Lascia vuoto per usare il reparto';
}

function caricaImpostazioniMeteo() {
  var citta = lsG('ct_meteo_citta', null);
  // Prova anche da profilo Firebase
  var me = lsG('ct_me', null);
  if(!citta && me && me.meteoCitta) citta = me.meteoCitta;
  var el = document.getElementById('imp-meteo-citta');
  if(el && citta) { el.value = citta; aggiornaPreviewMeteo(citta); }
}

/* ---------- WIDGET ALERT ---------- */
function renderWidgetAlert() {
  var me = lsG('ct_me', null); if (!me) return;
  var ALERTS = lsG('ct_alerts', []);
  var oggi = new Date().toISOString().slice(0,10);
  // Filtra: solo attivi (nessuna data fine, o data fine >= oggi)
  var attivi = ALERTS.filter(function(a){ return !a.fine || a.fine >= oggi; });
  var el = document.getElementById('widget-alert');
  var list = document.getElementById('wale-list');
  if (!attivi.length) { if (el) el.style.display = 'none'; return; }
  if (el) el.style.display = 'block';
  var tipoIco = { info:"ℹ", warn:"⚠", danger:"🚨" };
  if (list) list.innerHTML = attivi.slice(0,3).map(function(a){
    return '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">'
      + '<span style="font-size:16px">' + (tipoIco[a.tipo]||'📅') + '</span>'
      + '<span style="font-size:12px;color:var(--txt);flex:1">' + a.msg + '</span>'
      + '<button onclick="delAlert(' + a.id + ')" style="background:none;border:none;color:var(--txt3);font-size:14px;cursor:pointer;padding:0;appearance:none;-webkit-appearance:none">🗑</button></div>';
  }).join('');
  // Aggiorna lista nel modale
  var alLista = document.getElementById('al-lista');
  if (alLista) alLista.innerHTML = attivi.length
    ? attivi.map(function(a){
        return '<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--border)">'
          + '<span>' + (tipoIco[a.tipo]||'📅') + '</span>'
          + '<span style="flex:1;font-size:12px">' + a.msg + (a.fine ? ' <span style="color:var(--txt2);font-size:10px">fino ' + a.fine + '</span>' : '') + '</span>'
          + '<button onclick="delAlert(' + a.id + ');renderWidgetAlert()" style="background:none;border:none;color:var(--red);font-size:13px;cursor:pointer;appearance:none;-webkit-appearance:none">🗑</button></div>';
      }).join('')
    : '<div style="font-size:12px;color:var(--txt2)">Nessuno</div>';
}

function salvaAlert() {
  var msg = document.getElementById('al-msg').value.trim();
  var err = document.getElementById('alert-err');
  err.classList.remove('on');
  if (!msg) { err.classList.add('on'); return; }
  var ALERTS = lsG('ct_alerts', []);
  ALERTS.push({ id: Date.now(), msg: msg, tipo: document.getElementById('al-tipo').value,
    fine: document.getElementById('al-fine').value || null, ts: Date.now() });
  lsS('ct_alerts', ALERTS);
  document.getElementById('al-msg').value = '';
  document.getElementById('al-fine').value = '';
  // Reset label data fine
  var fineLbl = document.getElementById('al-fine-lbl');
  if (fineLbl) { fineLbl.textContent = 'Nessuna scadenza'; fineLbl.style.color = 'var(--txt2)'; }
  // Reset tipo a info
  alertSetTipo('info', document.querySelector('.straord-tipo-pill[data-tipo="info"]'));
  renderWidgetAlert();
  toast('Alert aggiunto', 'ok');
}

function delAlert(id) {
  lsS('ct_alerts', lsG('ct_alerts', []).filter(function(a){ return a.id !== id; }));
  renderWidgetAlert();
}

/* ---------- WIDGET SCADENZE ---------- */
function renderWidgetScadenze() {
  var el = document.getElementById('wsc-list');
  if (!el) return;
  var oggi = new Date().toISOString().slice(0,10);
  var SC = lsG('ct_scadenze', []).filter(function(s){ return s.data >= oggi; });
  SC.sort(function(a,b){ return a.data > b.data ? 1 : -1; });
  if (!SC.length) { el.innerHTML = emptyState('scadenze'); return; }
  var now = new Date(); now.setHours(0,0,0,0);
  el.innerHTML = SC.slice(0,4).map(function(s){
    var d = new Date(s.data + 'T00:00:00');
    var diff = Math.round((d - now) / 86400000);
    var col = diff <= 7 ? 'var(--red)' : diff <= 30 ? 'var(--gold)' : 'var(--txt2)';
    var badge = diff <= 7 ? '<span style="background:var(--red);color:#fff;font-size:9px;font-weight:700;padding:1px 6px;border-radius:20px;margin-left:6px">⚠ ' + diff + 'gg</span>' : '';
    return '<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border)">'
      +'<div style="flex:1;min-width:0"><div style="font-size:12px;font-weight:700;color:var(--txt)">' + s.tit + badge + '</div>'
      + '<div style="font-size:10px;color:' + col + ';margin-top:2px">📅 ' + s.data + (diff === 0 ? ' oggi!' : diff === 1 ? ' domani!' : ' tra ' + diff + ' gg') + '</div></div>'
      + '<button onclick="delScadenza(' + s.id + ')" style="background:none;border:none;color:var(--txt3);font-size:14px;cursor:pointer;padding:0;appearance:none;-webkit-appearance:none;flex-shrink:0">🗑</button></div>';
  }).join('');
}

function salvaScadenza() {
  var tit = document.getElementById('sc-tit').value.trim();
  var data = document.getElementById('sc-data').value;
  var err = document.getElementById('scad-err');
  err.classList.remove('on');
  if (!tit || !data) { err.classList.add('on'); return; }
  var ora = document.getElementById('sc-ora').value;
  var item = { id: Date.now(), tit: tit, data: data, ora: ora, note: document.getElementById('sc-note').value.trim() };
  var SC = lsG('ct_scadenze', []);
  SC.push(item);
  lsS('ct_scadenze', SC);
  // Schedula notifica browser precisa
  if (ora) _schedulaNotifPrecisa('⏰ Scadenza: ' + tit, data, ora);
  ['sc-tit','sc-data','sc-ora','sc-note'].forEach(function(id){ var e = document.getElementById(id); if(e) e.value = ''; });
  // Reset label picker
  var scDataLbl = document.getElementById('sc-data-lbl'); if(scDataLbl){ scDataLbl.textContent='Seleziona...'; scDataLbl.style.color='var(--txt2)'; }
  var scOraLbl  = document.getElementById('sc-ora-lbl');  if(scOraLbl) { scOraLbl.textContent='—'; scOraLbl.style.color='var(--txt2)'; }
  closeM('m-scadenza');
  renderWidgetScadenze();
  toast('Scadenza salvata', 'ok');
}

function delScadenza(id) {
  lsS('ct_scadenze', lsG('ct_scadenze', []).filter(function(s){ return s.id !== id; }));
  renderWidgetScadenze();
}

/* ---------- WIDGET AGENDA OGGI ---------- */
function renderWidgetAgenda() {
  var el = document.getElementById('wag-list');
  if (!el) return;
  var oggi = new Date().toISOString().slice(0,10);
  var AG = lsG('ct_ag', []).filter(function(a){ return a.data === oggi; });
  if (!AG.length) { el.innerHTML = emptyState('agenda'); return; }
  el.innerHTML = AG.map(function(a){
    var mapsLink = a.luogo
      ? ' <a href="https://www.google.com/maps/search/' + encodeURIComponent(a.luogo) + '" target="_blank" style="font-size:10px;color:var(--blue);text-decoration:none">📍 Maps</a>'
      : '';
    return '<div style="padding:6px 0;border-bottom:1px solid var(--border)">'
      + '<div style="font-size:12px;font-weight:700;color:var(--txt)">' + ctEsc(a.tit) + (a.ora ? ' <span style="color:var(--blue);font-size:11px">⏱ ' + ctEsc(a.ora) + '</span>' : '') + '</div>'
      + (a.luogo ? '<div style="font-size:11px;color:var(--txt2);margin-top:2px">📍 ' + ctEsc(a.luogo) + mapsLink + '</div>' : '') + '</div>';
  }).join('');
}

function vaiAgenda() { closeM('m-agenda'); vaiBN('ag', 3); }
function vaiAgendaPage() {
  vaiBN('ag', 3);
}
function vaiTodo() {
  vaiBN('cal', 2);
  setTimeout(function(){ calTab('todo'); }, 50);
}

/* ---------- WIDGET TODO ---------- */
function renderWidgetTodo() {
  var el = document.getElementById('wtd-list');
  if (!el) return;
  var TD = lsG('ct_td', []).filter(function(t){ return !t.done; });
  TD.sort(function(a,b){ var p={alta:0,media:1,bassa:2}; return (p[a.prio]||1)-(p[b.prio]||1); });
  if (!TD.length) { el.innerHTML = emptyState('todo'); return; }
  var pLbl = {alta:'🔴 Alta',media:'🟡 Media',bassa:'🟢 Bassa'};
  el.innerHTML = TD.slice(0,3).map(function(t){
    return '<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border)">'
      + '<button onclick="toggleTodo(' + t.id + ');renderWidgetTodo()" style="width:22px;height:22px;border-radius:50%;border:2px solid var(--border);background:none;cursor:pointer;appearance:none;-webkit-appearance:none;flex-shrink:0"></button>'
      +'<div style="flex:1;min-width:0"><div style="font-size:12px;font-weight:700;color:var(--txt)">' + ctEsc(t.tit) + '</div>'
      + '<span style="font-size:9px;color:var(--txt2)">' + (pLbl[t.prio]||'') + (t.data ? ' 📅 ' + t.data + (t.ora ? ' ⏱ ' + t.ora : '') : '') + '</span></div></div>';
  }).join('');
}

/* ---------- WIDGET STATISTICHE ---------- */
function renderWidgetStats(me) {
  var T = lsG('ct_t', []).filter(function(t){ return t.pid === me.id; });
  var now = new Date(); now.setHours(0,0,0,0);
  var OPERATIVI = ['mattina','pomeriggio','notte'];
  var ORE = { mattina:8, pomeriggio:8, notte:8 };

  // % presenze settimana (lun-dom corrente)
  var dow = now.getDay() || 7; // 1=lun..7=dom
  var lunedi = new Date(now); lunedi.setDate(now.getDate() - dow + 1);
  var giorni7 = [];
  for (var i=0;i<7;i++){ var d=new Date(lunedi); d.setDate(lunedi.getDate()+i); giorni7.push(d.toISOString().slice(0,10)); }
  var presSettimana = T.filter(function(t){ return giorni7.indexOf(t.data)>=0 && OPERATIVI.indexOf(t.tipo)>=0; }).length;
  var percSett = Math.round(presSettimana / 7 * 100);

  // % presenze mese corrente
  var anno = now.getFullYear(), mese = now.getMonth();
  var giorniMese = new Date(anno, mese+1, 0).getDate();
  var presMese = T.filter(function(t){
    var d = new Date(t.data+'T00:00:00');
    return d.getFullYear()===anno && d.getMonth()===mese && OPERATIVI.indexOf(t.tipo)>=0;
  }).length;
  var percMese = Math.round(presMese / giorniMese * 100);

  // Ore medie turno
  var operT = T.filter(function(t){ return OPERATIVI.indexOf(t.tipo)>=0; });
  var mediaOre = operT.length ? (operT.reduce(function(s,t){ return s + (ORE[t.tipo]||8); },0) / operT.length).toFixed(1) : '';

  var wss = document.getElementById('wst-sett');
  var wsm = document.getElementById('wst-mese');
  var wso = document.getElementById('wst-ore');
  if (wss) wss.textContent = percSett + '%';
  if (wsm) wsm.textContent = percMese + '%';
  if (wso) wso.textContent = mediaOre;
}

/* ---------- TOGGLES WIDGET IN IMPOSTAZIONI ---------- */
function renderDashWidgetToggles() {
  var el = document.getElementById('dash-widget-toggles');
  if (!el) return;
  var cfg = getWidgetCfg();
  el.innerHTML = Object.keys(WIDGET_DEF).map(function(k, i) {
    var on = cfg[k];
    return '<div class="imp-row"' + (i>0?' style="border-top:1px solid var(--border)"':'') + '>'
      + '<div class="imp-row-ico" style="background:rgba(41,121,255,.1)">' + WIDGET_DEF[k].label.split(' ')[0] + '</div>'
      + '<div class="imp-row-body"><div class="imp-row-title">' + WIDGET_DEF[k].label + '</div></div>'
      + '<button class="imp-toggle' + (on?' on':'') + '" onclick="toggleWidgetDash(\'' + k + '\',this)"></button></div>';
  }).join('');
}

function toggleWidgetDash(k, btn) {
  var cfg = getWidgetCfg();
  cfg[k] = !cfg[k];
  lsS('ct_dash_widgets', cfg);
  btn.classList.toggle('on', cfg[k]);
  // Sincronizza dino con ct_prefs
  if(k === 'dino') {
    var prefs = lsG('ct_prefs', {});
    prefs.dino = cfg[k];
    lsS('ct_prefs', prefs);
    var tog = document.getElementById('tog-dino');
    if(tog) tog.checked = cfg[k];
    if(cfg[k]) {
      if(typeof window._updateDinoVisibility === 'function') window._updateDinoVisibility();
      if(typeof window.initDinoGame === 'function') setTimeout(window.initDinoGame, 200);
    } else {
      var w = document.getElementById('widget-dino-dash');
      if(w) w.style.display = 'none';
    }
  }
  renderDash();
}

/* ---------- NOTIFICA BROWSER PRECISA (sveglia) ---------- */
function _schedulaNotifPrecisa(titolo, data, ora) {
  var dt = new Date(data + 'T' + ora + ':00');
  var ms = dt - Date.now();
  if (ms <= 0) return;
  // Schedula push FCM subito con orario preciso (§46 — tag deterministico)
  var sess=lsG("ct_session",null);
  var _tgRem = 'ct-rem-' + dt.toISOString().slice(0,13);
  if(sess&&sess.userId&&window.FirebaseModule)
    window.FirebaseModule.schedulePush(sess.userId,titolo,'\u23F0 Promemoria C-Turni',dt.toISOString(),_tgRem).catch(function(){});
  // Notifica locale se app aperta
  if('Notification' in window && Notification.permission==='granted'){
    setTimeout(function(){
      _nfShow(titolo, { body: '\u23F0 Promemoria C-Turni', tag: _tgRem, url: './index.html#ag' });
    }, Math.min(ms, 2147483647));
  }
}

/* ---------- MODIFICA ORARIO TURNO ---------- */
function apriModTurno(id) {
  var T = lsG('ct_t', []);
  var t = T.find(function(x){ return x.id === id; });
  if (!t) return;
  document.getElementById('mmt-id').value = id;
  // §43 — griglia categorizzata condivisa + preselezione del turno corrente
  var tipo = t.tipo || 'mattina';
  var cod  = _nfCodPulito(t.codice) || '';
  try { _renderGrigliaTipi('mmt-griglia-tipi', 'mod'); } catch(e){}
  document.getElementById('mmt-tipo').value = tipo;
  var codiceEl=document.getElementById('mmt-codice'); if(codiceEl) codiceEl.value = cod;
  try { _nfSelTipoBottone('mmt-griglia-tipi', cod, tipo); } catch(e){}
  // §43 — Caserma / Collega se il turno è già consorziato
  var consBox = document.getElementById('mmt-consorziata-box');
  var consCas = document.getElementById('mmt-cons-caserma');
  var consCol = document.getElementById('mmt-cons-collega');
  if(consCas) consCas.value = t.consorziataCaserma || '';
  if(consCol) consCol.value = t.consorziataCollega || '';
  try { _nfMostraConsorziataFor('mmt', _nfConsorziata(t) ? (cod || tipo) : ''); } catch(e){}
  // Imposta orario
  var orario = t.orario || '';
  var parts = orario.split('-');
  var oraIn = parts[0] ? parts[0].trim() : '';
  var oraFi = parts[1] ? parts[1].trim() : '';
  // Se vuoto, usa preset
  if(!oraIn || !oraFi) {
    var preset = getOrariPreset()[tipo === 'ml' ? 'ml' : tipo === 'pl' ? 'pl' : tipo];
    if(preset) { oraIn = preset.in; oraFi = preset.out; }
  }
  var inHid = document.getElementById('mmt-ora-in');
  var fiHid = document.getElementById('mmt-ora-fi');
  var inLbl = document.getElementById('mmt-ora-in-btn-lbl');
  var fiLbl = document.getElementById('mmt-ora-fi-btn-lbl');
  if(inHid) inHid.value = oraIn;
  if(fiHid) fiHid.value = oraFi;
  if(inLbl) { inLbl.textContent = oraIn || 'Inizio'; inLbl.style.color = oraIn ? 'var(--txt)' : 'var(--txt2)'; }
  if(fiLbl) { fiLbl.textContent = oraFi || 'Fine'; fiLbl.style.color = oraFi ? 'var(--txt)' : 'var(--txt2)'; }
  document.getElementById('mmt-note').value = t.note || '';
  openM('m-mod-turno');
}

// Seleziona tipo turno nel modal modifica (§43 — consorziati, custom e lavorativo)
function setModTurnoTipo(tipo, codice, btn) {
  codice = _nfCodPulito(codice);
  document.getElementById('mmt-tipo').value = tipo;
  var codiceEl=document.getElementById('mmt-codice');if(codiceEl)codiceEl.value=codice||'';
  document.querySelectorAll('#m-mod-turno .btn-turno-r').forEach(function(b){ b.classList.remove('sel'); });
  if(btn) btn.classList.add('sel');
  /* §43 — caserma/collega solo per i consorziati */
  try { _nfMostraConsorziataFor('mmt', codice); } catch(e){}
  // Aggiorna SEMPRE l'orario: preset, consorziate o definizione del personalizzato
  var inHid = document.getElementById('mmt-ora-in');
  var fiHid = document.getElementById('mmt-ora-fi');
  var inLbl = document.getElementById('mmt-ora-in-btn-lbl');
  var fiLbl = document.getElementById('mmt-ora-fi-btn-lbl');
  var pre = _PRESET_ORA[codice];
  if(tipo === 'custom' && codice){
    var _tcM = _tcFindByCodice(codice);
    if(_tcM) pre = [_tcM.oraIn || '', _tcM.oraFi || ''];
  }
  if(!pre){
    var pz = getOrariPreset()[tipo === 'ml' ? 'ml' : tipo === 'pl' ? 'pl' : tipo];
    if(pz) pre = [pz.in, pz.out];
  }
  if(pre && pre[0] && pre[1]) {
    if(inHid) inHid.value = pre[0];
    if(fiHid) fiHid.value = pre[1];
    if(inLbl) { inLbl.textContent = pre[0]; inLbl.style.color = 'var(--txt)'; }
    if(fiLbl) { fiLbl.textContent = pre[1]; fiLbl.style.color = 'var(--txt)'; }
  }
}

function salvaModTurno() {
  var id = parseInt(document.getElementById('mmt-id').value);
  var T = lsG('ct_t', []);
  var oraIn = (document.getElementById('mmt-ora-in')||{}).value || '';
  var oraFi = (document.getElementById('mmt-ora-fi')||{}).value || '';
  var orario = (oraIn && oraFi) ? oraIn + '-' + oraFi : '';
  var nuovoTipo = document.getElementById('mmt-tipo').value;
  var _turnoOriginale = T.find(function(x){return x.id===id;});
  if(!_turnoOriginale){toast('Turno non trovato','err');return;}
  var tipoToCod = {mattina:'M',ml:'ML',pomeriggio:'P',pl:'PL',notte:'N',sera:'S',
    riposo:'R',recupero:'RR',ferie:'L','104':'104','937':'937',licenza:'LICSTU',studio:'PSTUDIO',
    esame:'ESAME',ls:'LS',fest:'FEST',permesso:'PERM',corso:'CORSO',obbm:'OBBM',obbp:'OBBP',
    cm:'CM',cml:'CML',cp:'CP',cpl:'CPL'};
  var aggiornato=Object.assign({},_turnoOriginale,{tipo:nuovoTipo,orario:orario,note:document.getElementById('mmt-note').value.trim(),categoria_evento:_TIPI_PERSONALE.indexOf(nuovoTipo)!==-1?'personale':'servizio'});
  /* §42/§43 — sigla pulita + flag lavorativo + dati consorziati */
  var _codModSave = _nfCodPulito((document.getElementById('mmt-codice')||{}).value) || tipoToCod[nuovoTipo] || _nfCodPulito(aggiornato.codice);
  aggiornato.codice = _codModSave || null;
  var _tcMod = (nuovoTipo === 'custom') ? _tcFindByCodice(_codModSave) : null;
  if(nuovoTipo === 'custom') aggiornato.lavorativo = (_tcMod && _tcMod.lavorativo === false) ? false : true;
  else aggiornato.lavorativo = _turnoLavorativo({ tipo: nuovoTipo, codice: aggiornato.codice });
  if(_nfConsorziata(aggiornato)){
    var _casM = String((document.getElementById('mmt-cons-caserma')||{}).value || '').trim();
    var _colM = String((document.getElementById('mmt-cons-collega')||{}).value || '').trim();
    if(_casM) aggiornato.consorziataCaserma = _casM; else delete aggiornato.consorziataCaserma;
    if(_colM) aggiornato.consorziataCollega = _colM; else delete aggiornato.consorziataCollega;
  } else {
    delete aggiornato.consorziataCaserma;
    delete aggiornato.consorziataCollega;
  }
  if(nuovoTipo==='studio' && _turnoOriginale && _studioIsMyPid(_turnoOriginale.pid,lsG('ct_me',null))){
    var _sim=T.map(function(x){return x.id===id?aggiornato:x;});
    var _annoStudio=parseInt((_turnoOriginale.data||'').slice(0,4),10), _saldoStudio=getPermessoStudioSummary(_annoStudio,_sim);
    if(!_saldoStudio.monte){toast('Prima attiva le 150 ore di permesso studio nelle Impostazioni','err');return;}
    if(_saldoStudio.eccedenza>0){toast('Ore permesso studio insufficienti','err');return;}
  }
  restituisciMovimentiTurno(_turnoOriginale);rimuoviRecuperoMaturatoTurno(_turnoOriginale);
  if(!applicaMovimentiTurno(aggiornato)){applicaMovimentiTurno(_turnoOriginale);checkFestivoTurno(_turnoOriginale);return;}
  T=T.map(function(x){return x.id===id?aggiornato:x;});
  lsS('ct_t', T);
  if(window.FirebaseModule) window.FirebaseModule.saveTurni(T);
  closeM('m-mod-turno');
  renderTurni(); aggiornaWidget(); renderDash(); renderOggi(); renderPermessiStudio();
  if(typeof aggiornaHeroCard === 'function') aggiornaHeroCard();      // §43 subito in Dashboard
  if(typeof renderCal === 'function') renderCal();
  checkFestivoTurno(aggiornato);
  // Aggiorna anche il sheet del giorno se aperto
  var sgData = document.getElementById('sg-data');
  if(sgData && sgData.value && typeof mostraGiorno === 'function') mostraGiorno(sgData.value);
  _playUiSound('save');
  haptic('success');
  toast('Turno aggiornato', 'ok');
  /* Â§37 â€” ore permessi studio sempre allineate dopo il salvataggio */
  try { if(typeof renderPermessiStudio==="function") renderPermessiStudio(); } catch(e){}
}

// Aggiorna hint orario nel modal modifica turno
function aggOraMod(tipo) {
  var o = getOrariPreset();
  var k = tipo === 'ml' ? 'ml' : tipo === 'pl' ? 'pl' : tipo;
  var preset = o[k];
  var hint = document.getElementById('mmt-orario-hint');
  if(hint) hint.textContent = preset ? '(preset: ' + preset.in + '–' + preset.out + ')' : '';
  // Se l'orario è vuoto, precompila con il preset
  var orEl = document.getElementById('mmt-orario');
  if(orEl && !orEl.value && preset) orEl.value = preset.in + '-' + preset.out;
}

function eliminaTurnoMod() {
  var id = parseInt(document.getElementById('mmt-id').value);
  if(!id) return;
  ctConfirm('Eliminare questo turno?', {title:'Elimina Turno', ico:'⚠️', ok:'Elimina', danger:true}).then(function(ok){
    if(!ok) return;
    var tutti=lsG('ct_t',[]),eliminato=tutti.find(function(x){return String(x.id)===String(id);});
    if(eliminato){restituisciMovimentiTurno(eliminato);rimuoviRecuperoMaturatoTurno(eliminato);}
    var T = tutti.filter(function(x){ return String(x.id) !== String(id); });
    lsS('ct_t', T);
    if(window.FirebaseModule) window.FirebaseModule.deleteTurno(id);
    closeM('m-mod-turno');
    renderTurni(); aggiornaWidget(); renderDash(); renderOggi(); stats(); renderPermessiStudio();
    toast('Turno eliminato', 'ok');
  });
  /* Â§37 â€” ore permessi studio sempre allineate dopo il salvataggio */
  try { if(typeof renderPermessiStudio==="function") renderPermessiStudio(); } catch(e){}
}

/* ---------- FESTIVIT SOPPRESSE ---------- */
function renderFestSopp() {
  var el = document.getElementById('fest-sopp-list');
  var nEl = document.getElementById('fest-sopp-n');
  if (!el) return;
  var me = lsG('ct_me', null); if (!me) return;
  var anno = new Date().getFullYear();
  var owner=String(me.uid||me.id),FS = lsG('ct_fest_sopp', []).filter(function(f){ return (String(f.uid)===owner||String(f.uid)===String(me.id)) && Number(f.anno)===anno; });
  var usate = FS.filter(function(f){ return f.usato; }).length;
  var rimaste = 4 - usate;
  if (nEl) { nEl.textContent = rimaste; nEl.style.color = rimaste <= 0 ? 'var(--red)' : 'var(--teal)'; }
  if (!FS.length) { el.innerHTML = '<div style="font-size:11px;color:var(--txt2)">Nessuna fruizione registrata (' + anno + ')</div>'; return; }
  el.innerHTML = FS.map(function(f){
    return '<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border)">'
      + '<button onclick="toggleFestSopp(' + f.id + ')" style="width:20px;height:20px;border-radius:50%;border:2px solid var(--' + (f.usato?'green':'border') + ');background:' + (f.usato?'var(--green)':'none') + ';cursor:pointer;appearance:none;-webkit-appearance:none;flex-shrink:0"></button>'
      + '<div style="flex:1;font-size:12px;color:var(--txt)">' + f.data + (f.nota ? '  ' + f.nota : '') + '</div>'
      + '<button onclick="delFestSopp(' + f.id + ')" style="background:none;border:none;color:var(--txt3);font-size:13px;cursor:pointer;appearance:none;-webkit-appearance:none">🗑</button></div>';
  }).join('');
}

function aggFestSopp() {
  var me = lsG('ct_me', null); if (!me) return;
  var anno = new Date().getFullYear();
  var FS = lsG('ct_fest_sopp', []);
  var owner=String(me.uid||me.id),usate = FS.filter(function(f){ return (String(f.uid)===owner||String(f.uid)===String(me.id)) && Number(f.anno)===anno && f.usato; }).length;
  if (usate >= 4) { toast('Hai gi usato tutte e 4 le festivit soppresse per il ' + anno, 'err'); return; }
  var oggi = new Date().toISOString().slice(0,10);
  FS.push({ id: Date.now(), uid: me.id, anno: anno, data: oggi, nota: '', usato: false });
  lsS('ct_fest_sopp', FS);
  renderFestSopp();_syncEntitlements();
  toast('Festivit soppressa aggiunta', 'ok');
}

function toggleFestSopp(id) {
  var FS = lsG('ct_fest_sopp', []);
  var linked=FS.find(function(f){return String(f.id)===String(id)&&f.turnoId;});if(linked){toast('Questa festività soppressa è collegata a un turno 937','warn');return;}
  for (var i=0;i<FS.length;i++){ if(FS[i].id===id){ FS[i].usato=!FS[i].usato; break; } }
  lsS('ct_fest_sopp', FS);
  renderFestSopp();_syncEntitlements();
}

function delFestSopp(id) {
  var linked=lsG('ct_fest_sopp',[]).find(function(f){return String(f.id)===String(id)&&f.turnoId;});if(linked){toast('Elimina o modifica il turno 937 collegato','warn');return;}
  lsS('ct_fest_sopp', lsG('ct_fest_sopp', []).filter(function(f){ return f.id !== id; }));
  renderFestSopp();_syncEntitlements();
}

/* ---------- GERARCHIA: APPROVAZIONE PERSONALE ---------- */
// Estendi renderPers per mostrare i pending e il tasto approva/rifiuta
var _origRenderPers = renderPers;
renderPers = function() {
  _origRenderPers();
  var me = lsG('ct_me', null); if (!me) return;
  var isCom = (me.ruolo === 'comandante' || me.ruolo === 'vice') && (me.stato === 'approved' || me.stato === 'approvato');
  if (!isCom) return;
  var U = lsG('ct_u', []);
  var pending = U.filter(function(u){ return u.reparto && u.reparto.toLowerCase() === (me.reparto||'').toLowerCase() && (u.stato === 'pending' || u.stato === 'pending_com'); });
  if (!pending.length) return;
  var cont = document.getElementById('tb-pers');
  if (!cont) return;
  var header = '<tr style="background:rgba(255,180,0,.08)"><td colspan="8" style="font-size:11px;font-weight:700;color:var(--gold);padding:8px 10px">⏳ In attesa di approvazione (' + pending.length + ')</td></tr>';
  var rows = pending.map(function(u){
    return '<tr style="opacity:.75">'
      + '<td>' + u.nome + '</td><td>' + u.grado + '</td><td></td><td>' + (u.reparto||'') + '</td>'
      + '<td><span style="background:rgba(255,180,0,.15);color:var(--gold);padding:2px 8px;border-radius:20px;font-size:10px;font-weight:700">' + (u.stato==='pending_com'?'⏳ Com. richiesto':'⏳ Pending') + '</span></td>'
      + '<td colspan="3" style="text-align:right">'
      + '<button onclick="approvaUtente(' + u.id + ')" style="background:rgba(0,200,83,.15);color:var(--green);border:1px solid rgba(0,200,83,.3);border-radius:8px;padding:4px 10px;font-size:11px;cursor:pointer;appearance:none;-webkit-appearance:none;margin-right:4px">✓ Approva</button>'
      + '<button onclick="rifiutaUtente(' + u.id + ')" style="background:rgba(200,16,46,.1);color:var(--red);border:1px solid rgba(200,16,46,.3);border-radius:8px;padding:4px 10px;font-size:11px;cursor:pointer;appearance:none;-webkit-appearance:none">✕ Rifiuta</button>'
      + '</td></tr>';
  }).join('');
  cont.innerHTML = header + rows + cont.innerHTML;
};

function approvaUtente(id) {
  // Aggiorna ct_u (locale legacy)
  var U = lsG('ct_u', []);
  var approvatoUid = null;
  for (var i=0;i<U.length;i++){
    if (U[i].id === id) {
      var wasComReq = U[i].stato === 'pending_com';
      U[i].stato = 'approved';
      approvatoUid = U[i].uid || null;
      if (wasComReq) {
        U[i].ruolo = 'comandante';
        var me = lsG('ct_me', null);
        if (me) { for(var j=0;j<U.length;j++){ if(U[j].id===me.id){ U[j].ruolo='addetto'; break; } } }
      }
      break;
    }
  }
  lsS('ct_u', U);
  // Aggiorna anche ct_users (Firebase cache)
  var CU = lsG('ct_users', []);
  for (var k=0;k<CU.length;k++){
    if (CU[k].id === id || (approvatoUid && CU[k].uid === approvatoUid)) {
      CU[k].stato = 'approved';
      break;
    }
  }
  lsS('ct_users', CU);
  // Aggiorna su Firebase
  if(window.FirebaseModule && approvatoUid) {
    window.FirebaseModule.aggiornaStatoUtente(approvatoUid, 'approved').catch(function(e){ console.warn('approvaUtente Firebase:', e.message); });
  }
  var NOTS = lsG('ct_notif_app', []);
  NOTS.push({ id: Date.now(), ts: Date.now(), letta: false, msg: 'Utente approvato', tipo: 'info', targetId: id });
  lsS('ct_notif_app', NOTS);
  aggiornaBadgeNotif();
  renderPers();
  toast('Utente approvato', 'ok');
}

function rifiutaUtente(id) {
  lsS('ct_u', lsG('ct_u', []).filter(function(u){ return u.id !== id; }));
  var CU = lsG('ct_users', []);
  lsS('ct_users', CU.filter(function(u){ return u.id !== id; }));
  renderPers();
  toast('Utente rifiutato e rimosso', 'ok');
}

/* ---------- MODIFICA ORARIO (tasto inline in tabella turni) ---------- */
// Aggiunge pulsante modifica nella renderTurni  hook
/* ---------- GOOGLE CALENDAR - Aggiungi turno ---------- */
function aggiungiTurnoCalendar(turnoId) {
  var T = lsG('ct_t', []);
  var t = T.find(function(x) { return x.id === turnoId; });
  if (!t) { toast('Turno non trovato', 'err'); return; }
  var orari = {
    mattina:    { start: '060000', end: '140000' },
    pomeriggio: { start: '140000', end: '220000' },
    notte:      { start: '220000', end: '060000' },
    riposo:     { start: '080000', end: '200000' },
    ferie:      { start: '080000', end: '200000' },
    recupero:   { start: '080000', end: '200000' },
    permesso:   { start: '080000', end: '200000' },
    licenza:    { start: '080000', end: '200000' },
    corso:      { start: '080000', end: '200000' }
  };
  var o = orari[t.tipo] || { start: '080000', end: '200000' };
  // Se orario personalizzato (es. "07:00-15:00"), usalo
  if (t.orario && t.orario.indexOf('-') > 0) {
    var parts = t.orario.split('-');
    o.start = parts[0].replace(':', '') + '00';
    o.end   = parts[1].replace(':', '') + '00';
  }
  var dateParts = t.data.split('-'); // YYYY-MM-DD
  var dateStr = dateParts.join('');  // YYYYMMDD
  var startDt = dateStr + 'T' + o.start;
  var endDate = t.data;
  // Se notte, fine  giorno dopo
  if (t.tipo === 'notte') {
    var d = new Date(t.data + 'T00:00:00');
    d.setDate(d.getDate() + 1);
    endDate = d.toISOString().split('T')[0];
  }
  var endDt = endDate.replace(/-/g,'') + 'T' + o.end;
  var tipoLabel = { mattina:'Mattina', pomeriggio:'Pomeriggio', notte:'Notte',
    riposo:'Riposo', ferie:'Ferie/Licenza', recupero:'Recupero', permesso:'Permesso',
    licenza:'Licenza Studio', corso:'Corso/Esame' };
  var titolo = (tipoLabel[t.tipo] || t.tipo) + (t.codice ? ' (' + t.codice + ')' : '') + '  ' + t.pnome;
  var dettagli = 'Turno C-Turni' + (t.note ? '\nNote: ' + t.note : '');
  var url = 'https://calendar.google.com/calendar/render?action=TEMPLATE'
    + '&text=' + encodeURIComponent(titolo)
    + '&dates=' + encodeURIComponent(startDt) + '%2F' + encodeURIComponent(endDt)
    + '&details=' + encodeURIComponent(dettagli);
  window.open(url, '_blank');
  toast('Apertura Google Calendar...', 'ok');
}

function esportaMeseCalendar() {
  var T = lsG('ct_t', []);
  var now = new Date();
  var anno = now.getFullYear(), mese = now.getMonth();
  var turniMese = T.filter(function(t) {
    var d = new Date(t.data + 'T00:00:00');
    return d.getFullYear() === anno && d.getMonth() === mese;
  });
  if (!turniMese.length) { toast('Nessun turno nel mese corrente', 'err'); return; }
  // Apri i primi 5 turni (limite browser popup)
  var count = Math.min(turniMese.length, 5);
  turniMese.slice(0, count).forEach(function(t) { aggiungiTurnoCalendar(t.id); });
  if (turniMese.length > 5) toast('Aperti i primi 5 turni. Ripeti per gli altri.', 'ok');
  else toast('Apertura ' + count + ' turni su Google Calendar...', 'ok');
}

/* ---------- GOOGLE TASKS EXPORT (Agenda) - mantenuto per compatibilit ---------- */
function esportaAgendaGoogleTasks() {
  var AG = lsG('ct_ag', []);
  if (!AG.length) { toast('Nessun appuntamento da esportare', 'err'); return; }
  AG.slice(0,5).forEach(function(a) {
    var titolo = a.tit + (a.luogo ? ' @ ' + a.luogo : '');
    var dateParts = a.data.split('-');
    var dateStr = dateParts.join('');
    var ora = (a.ora || '08:00').replace(':', '') + '00';
    var d = new Date(a.data + 'T00:00:00');
    d.setHours(parseInt(a.ora ? a.ora.split(':')[0] : 8) + 1);
    var endOra = d.getHours().toString().padStart(2,'0') + (a.ora ? a.ora.split(':')[1] : '00') + '00';
    var url = 'https://calendar.google.com/calendar/render?action=TEMPLATE'
      + '&text=' + encodeURIComponent(titolo)
      + '&dates=' + encodeURIComponent(dateStr + 'T' + ora) + '%2F' + encodeURIComponent(dateStr + 'T' + endOra)
      + '&details=' + encodeURIComponent(a.note || '');
    window.open(url, '_blank');
  });
  toast('Apertura Google Calendar...', 'ok');
}

/* ---------- GITHUB GIST BACKUP ---------- */
// Offuscamento minimale: XOR con chiave fissa (non crittografia forte, ma non plain text)

/* ---------- HOOK su aggUI: sincronizza GSync panel ---------- */
var _origAggUI = aggUI;
aggUI = function() {
  if(typeof GSync!=='undefined'&&GSync.ui&&GSync.ui.renderPanel)GSync.ui.renderPanel();
  _origAggUI();
};



/* ============================================================
   FINE MEGA-PATCH JS
   ============================================================ */



// 6B SINGOLO  Auto-orari turni (spostato in DOMContentLoaded per sicurezza)
var ORARI_TURNO={"mattina":"06:00-14:00","ml":"06:00-16:00","pomeriggio":"14:00-22:00","pl":"12:00-22:00","notte":"22:00-06:00","sera":"20:00-02:00"};
document.addEventListener('DOMContentLoaded', function(){
  document.querySelectorAll("select[id*='tipo']").forEach(function(s){
    s.addEventListener('change', function(){
      var t=this.value;
      var e=document.querySelector("input[id*='orario']");
      if(e&&ORARI_TURNO[t])e.value=ORARI_TURNO[t];
    });
  });
  /* §42 — migrazione una-tantum: sigle pulite (rimozione prefisso `custom_`) */
  try {
    var _n = _nfMigraCodiciCustom();
    if(_n) console.log('[§42] codici turno normalizzati:', _n);
  } catch(e){}
  /* §43 — griglie tipi turno pronte per entrambi i modali */
  try { _renderGrigliaTipi('mt-griglia-tipi', 'nuovo'); } catch(e){}
  try { _renderGrigliaTipi('mmt-griglia-tipi', 'mod'); } catch(e){}
  /* §45 — accesso biometrico RIMOSSO: pulizia delle chiavi residue (solo ct_bio*).
     Nessun dato di sessione, turno, straordinario o impostazione viene toccato. */
  try {
    for (var _bi = localStorage.length - 1; _bi >= 0; _bi--) {
      var _bk = localStorage.key(_bi);
      if (_bk && /^ct_bio/i.test(_bk)) localStorage.removeItem(_bk);
    }
  } catch(e){}
  /* §46 — notifiche ibride: avvio coda, sync registro dal SW e routing da hash */
  try { if(typeof _nfNotifQueueStart === 'function') _nfNotifQueueStart(); } catch(e){}
  try { if(typeof _nfNotifSyncFromIdb === 'function') _nfNotifSyncFromIdb(); } catch(e){}
  try { if(typeof _nfTabDaHash === 'function') setTimeout(_nfTabDaHash, 900); } catch(e){}
  /* §47 — changelog in Impostazioni: solo l'ultima release */
  try { if(typeof renderChangelogImp === 'function') renderChangelogImp(); } catch(e){}
  /* §48 — ferie/licenze: ri-base una-tantum del monte e saldo dinamico */
  try { if(typeof _ferieRebaseV1 === 'function') _ferieRebaseV1(); } catch(e){}
  try { if(typeof renderFeriePool === 'function') renderFeriePool(); } catch(e){}
  try { if(typeof renderWidgetSaldi === 'function') renderWidgetSaldi(); } catch(e){}
});

// ---- GUIDA INTERATTIVA ----
var _GUIDE = {
  turni: {
    titolo: "📅 Turni",
    azione: {label:"➕ Nuovo turno", fn:"openM('m-turno')"},
    passi: [
      {ico:"①", tit:"Apri il form", txt:"Vai su <strong>Dashboard</strong> e premi il pulsante <strong>+ Turno</strong>, oppure tocca un giorno nel Calendario."},
      {ico:"②", tit:"Seleziona la persona", txt:"Scegli il collega dal menu a tendina o usa il pulsante 🔍 per cercare per nome."},
      {ico:"③", tit:"Scegli il tipo", txt:"Usa i <strong>bottoni rapidi</strong> (M, P, N, S, RR) oppure il menu a tendina per tutti i tipi disponibili."},
      {ico:"④", tit:"Imposta data e orario", txt:"La data è precompilata con oggi. L'orario si compila automaticamente in base al tipo scelto, ma puoi modificarlo."},
      {ico:"⑤", tit:"Salva", txt:"Premi <strong>💾 Salva</strong>. Il turno appare subito nel calendario e nel widget della dashboard."},
      {ico:"✎", tit:"Modificare un turno", txt:"Nel Calendario tocca il giorno → tocca il turno → premi ✎ Modifica. Puoi cambiare tipo, orario e note."},
      {ico:"🗑", tit:"Eliminare un turno", txt:"Apri il turno come sopra e premi 🗑 Elimina. L'operazione è irreversibile."}
    ]
  },
  persone: {
    titolo: "👥 Persone",
    azione: {label:"➕ Aggiungi persona", fn:"openM('m-persona')"},
    passi: [
      {ico:"①", tit:"Vai su Personale", txt:"Dal menu laterale seleziona <strong>Personale</strong>."},
      {ico:"②", tit:"Aggiungi un collega", txt:"Premi <strong>+ Aggiungi</strong>. Inserisci nome, cognome, grado e reparto."},
      {ico:"③", tit:"Foto profilo", txt:"Tocca l'avatar per caricare una foto. Puoi ritagliarla direttamente nell'app."},
      {ico:"④", tit:"Salva", txt:"Premi <strong>💾 Salva</strong>. La persona è ora disponibile per l'assegnazione turni."},
      {ico:"✎", tit:"Modificare", txt:"Tocca la card del collega → premi ✎. Puoi aggiornare tutti i dati inclusa la foto."},
      {ico:"🗑", tit:"Rimuovere", txt:"Tocca la card → premi 🗑 Elimina. I turni già assegnati rimangono nello storico."}
    ]
  },
  ferie: {
    titolo: "🏖 Ferie & Licenze",
    azione: null,
    passi: [
      {ico:"ℹ", tit:"Come funziona", txt:"Ogni persona ha un <strong>pool di giorni</strong> per anno. I giorni scalano automaticamente quando assegni un turno di tipo <strong>Ferie/Licenza (L)</strong>."},
      {ico:"①", tit:"Aggiungere giorni", txt:"Vai su <strong>Impostazioni → Ferie &amp; Licenze</strong>. Premi <strong>+ Anno</strong> e inserisci l'anno e i giorni disponibili per ogni persona."},
      {ico:"②", tit:"Ordine di consumo", txt:"I giorni vengono scalati partendo dall'anno più vecchio (<em>FIFO</em>). Se l'anno corrente è esaurito si passa al successivo."},
      {ico:"③", tit:"Saldo residuo", txt:"Il saldo aggiornato è visibile nella card di ogni persona in <strong>Personale</strong> e nel widget statistiche."},
      {ico:"④", tit:"Festività soppresse", txt:"Il codice <strong>937</strong> utilizza una delle 4 festività soppresse annuali, separatamente dal monte ferie."},
      {ico:"②", tit:"Recupero festivo", txt:"Il codice <strong>2</strong> consuma automaticamente il recupero disponibile più vecchio. Eliminando il turno, il recupero viene restituito."},
      {ico:"📚", tit:"Licenza Studio", txt:"Codice <strong>LICSTU</strong>. Non scala dal pool ferie — è un tipo separato."}
    ]
  },
  calendario: {
    titolo: "🗓 Calendario",
    azione: {label:"🗓 Apri calendario", fn:"vai('cal',null)"},
    passi: [
      {ico:"←→", tit:"Navigare i mesi", txt:"Usa le frecce <strong>← →</strong> in alto per spostarti tra i mesi."},
      {ico:"🌈", tit:"Leggere i colori", txt:"Ogni tipo di turno ha un colore diverso. Tocca la legenda in basso per vedere la mappa colori."},
      {ico:"📅", tit:"Toccare un giorno", txt:"Tocca qualsiasi giorno per vedere i dettagli dei turni assegnati in quella data."},
      {ico:"📅", tit:"Aggiungere dal calendario", txt:"Tocca un giorno → premi <strong>+ Aggiungi turno</strong> per aprire il form precompilato con quella data."},
      {ico:"📄", tit:"Esportare in PDF", txt:"Premi il pulsante <strong>📄 PDF</strong> in alto a destra per esportare il mese corrente."},
      {ico:"🗓", tit:"Esportare su Google Calendar", txt:"Premi <strong>🗓 Google</strong> per esportare i turni del mese come eventi Google Calendar."}
    ]
  },
  widget: {
    titolo: "📊 Dashboard & Widget",
    azione: {label:"📊 Vai alla Dashboard", fn:"vai('dash',null)"},
    passi: [
      {ico:"📊", tit:"Cosa sono i widget", txt:"I widget sono i blocchi informativi nella schermata principale: turno oggi, prossimi turni, meteo, statistiche, agenda, scadenze e to-do."},
      {ico:"⚙", tit:"Attivare/disattivare", txt:"Vai su <strong>Impostazioni → Widget Dashboard</strong> e usa i toggle per mostrare o nascondere ogni widget."},
      {ico:"↕", tit:"Riordinare", txt:"Nella Dashboard premi <strong>⚙ Organizza</strong> in alto a destra. Trascina i widget o usa i pulsanti ↕ per cambiare l'ordine."},
      {ico:"✨", tit:"Animazioni turno", txt:"Il widget <em>Il tuo turno oggi</em> si anima in base al tipo di turno: pulse per mattina/pomeriggio, breathe per notte/riposo, shimmer per ferie, e così via."},
      {ico:"👤", tit:"Avatar e colleghi", txt:"Il widget mostra il tuo avatar, il tuo nome e in basso i colleghi che lavorano con te oggi."}
    ]
  },
  notifiche: {
    titolo: "🔔 Notifiche",
    azione: null,
    passi: [
      {ico:"①", tit:"Abilitare le notifiche", txt:"Vai su <strong>Impostazioni → Notifiche</strong> e attiva il toggle principale. Il browser chiederà il permesso &mdash; premi <strong>Consenti</strong>."},
      {ico:"②", tit:"Avviso pre-turno", txt:"Imposta quanti minuti prima dell'inizio turno vuoi ricevere l'avviso (15, 30, 60 minuti o personalizzato)."},
      {ico:"🌅", tit:"Notifica mattutina", txt:"Ogni mattina alle 06:00 ricevi un riepilogo del tuo turno del giorno."},
      {ico:"✅", tit:"Promemoria To-Do", txt:"Attiva il toggle <em>Promemoria To-Do</em> per ricevere una notifica il giorno della scadenza alle 08:00."},
      {ico:"📅", tit:"Appuntamenti agenda", txt:"Attiva <em>Appuntamenti agenda</em> per ricevere avvisi prima di ogni appuntamento (tempo configurabile per ogni evento)."},
      {ico:"🎖", tit:"Turno festivo", txt:"Attiva <em>Turno festivo rilevato</em> per ricevere una notifica quando lavori in un giorno festivo e maturare un recupero."}
    ]
  },
  todo: {
    titolo: "✅ To-Do & Agenda",
    azione: {label:"✅ Vai ai To-Do", fn:"vai('cal',null)"},
    passi: [
      {ico:"①", tit:"Aggiungere un promemoria", txt:"Vai su <strong>To-Do</strong> → premi <strong>+ Aggiungi</strong>. Inserisci il testo, la priorità (alta/media/bassa) e una data opzionale."},
      {ico:"✔", tit:"Completare", txt:"Tocca il cerchio a sinistra del promemoria per segnarlo come fatto. Appare barrato nella lista."},
      {ico:"🔁", tit:"Ricorrenza", txt:"Puoi impostare un promemoria come <em>giornaliero</em> o per un giorno specifico della settimana."},
      {ico:"📅", tit:"Agenda", txt:"Vai su <strong>Agenda</strong> per gli appuntamenti con data, ora e luogo. Puoi esportarli su Google Tasks."},
      {ico:"🔔", tit:"Notifiche", txt:"Se le notifiche sono abilitate, ricevi un avviso alla scadenza del to-do e prima dell'appuntamento in agenda."}
    ]
  },
  tesserino: {
    titolo: "👤 Tesserino digitale",
    azione: {label:"🤺 Apri tesserino", fn:"vai('tess',null)"},
    passi: [
      {ico:"①", tit:"Accedere al tesserino", txt:"Vai su <strong>Impostazioni → Tesserino</strong> oppure cerca il pulsante nella dashboard."},
      {ico:"📷", tit:"Aggiungere la foto", txt:"Premi sull'area foto per caricare un'immagine. Puoi ritagliarla con l'editor integrato: il ritaglio viene applicato esattamente come lo imposti."},
      {ico:"🎖", tit:"Grado e dati", txt:"Il grado, nome, cognome e reparto vengono presi automaticamente dal tuo profilo. Puoi modificarli nelle impostazioni profilo."},
      {ico:"🖨", tit:"Stampare / salvare", txt:"Premi <strong>🖨 Stampa</strong> per aprire la finestra di stampa del browser. Seleziona <em>Salva come PDF</em> per ottenere il file."},
      {ico:"🔏", tit:"Timbro e firma", txt:"Il tesserino include un timbro tondo sovrapposto alla firma dell'autorità rilasciante per un aspetto realistico."}
    ]
  },
  orari: {
    titolo: "⏰ Orari Turni",
    azione: {label:"⚙ Vai a Impostazioni", fn:"vaiBN('imp',3)"},
    passi: [
      {ico:"ℹ", tit:"Cosa sono", txt:"Gli orari preset sono i valori di default usati quando inserisci un turno. Puoi personalizzarli per ogni tipo: Mattina, Pomeriggio, Notte, Sera, ML, PL."},
      {ico:"①", tit:"Aprire la sezione", txt:"Vai su <strong>Impostazioni → Orari Turni</strong>. Vedrai la lista di tutti i tipi di turno con l'orario attuale."},
      {ico:"👆", tit:"Modificare un orario", txt:"Tocca la riga del turno che vuoi modificare: si espande mostrando i campi <strong>Inizio</strong> e <strong>Fine</strong>."},
      {ico:"💾", tit:"Salvare", txt:"Modifica gli orari e premi <strong>💾 Salva</strong> sulla riga. L'orario viene salvato immediatamente."},
      {ico:"↻", tit:"Ripristinare i default", txt:"Premi <strong>↻ Ripristina default</strong> in fondo alla sezione per tornare agli orari standard."}
    ]
  },
  richieste: {
    titolo: "🔄 Richieste cambio turno",
    azione: {label:"🔄 Chiedi cambio turno", fn:"apriCambioTurno()"},
    passi: [
      {ico:"ℹ", tit:"A cosa serve", txt:"Serve per <strong>scambiare due turni</strong> con un collega senza toccare a mano il calendario: la richiesta resta tracciata con chi, quando e quale turno."},
      {ico:"①", tit:"Apri la richiesta", txt:"Vai in <strong>Calendario</strong> e premi <strong>🔄 Chiedi cambio turno</strong>."},
      {ico:"②", tit:"Scegli i due turni", txt:"Seleziona <strong>il tuo turno</strong>, il <strong>collega</strong> (cercalo per nome) e <strong>il suo turno</strong>. Puoi aggiungere una nota esplicativa."},
      {ico:"③", tit:"Invia", txt:"Premi <strong>Invia richiesta</strong>. Il collega riceve una notifica con <strong>Approva / Rifiuta</strong>; se hai già parlato a voce, spunta la conferma a voce: passerà direttamente al Comando."},
      {ico:"④", tit:"Approvazione del Comando", txt:"Dopo l'ok del collega la richiesta arriva al <strong>Comando</strong> per l'approvazione finale: al via libera i due turni vengono scambiati automaticamente."},
      {ico:"📋", tit:"Segui lo stato", txt:"In fondo al <strong>Calendario</strong> trovi <strong>Le mie richieste cambio turno</strong> con lo stato (attesa collega, attesa comando, approvata o rifiutata) e il pulsante <strong>Annulla</strong>."},
      {ico:"⚠", tit:"Requisiti", txt:"Il collega deve essere <strong>collegato all'app</strong> (account approvato): senza account non può ricevere né approvare la richiesta."}
    ]
  },
  comando: {
    titolo: "📣 Bacheca Comando",
    azione: {label:"📣 Apri Menu Comando", fn:"vaiBN('comando',0)"},
    passi: [
      {ico:"ℹ", tit:"Cosa contiene", txt:"Il <strong>Menu Comando</strong> raccoglie gli strumenti riservati a Comandante/Vice: avvisi, richieste cambio turno, compiti, situazione a 7 giorni, gestione turni e personale."},
      {ico:"①", tit:"Pubblica un avviso", txt:"Apri <strong>Menu Comando → Nuovo avviso</strong>: scrivi titolo e testo e premi <strong>Pubblica</strong>."},
      {ico:"②", tit:"Urgenza e scadenza", txt:"Spunta <strong>Urgente</strong> per portare l'avviso in cima con evidenza. Imposta una <strong>scadenza</strong>: superata quella data l'avviso sparisce da solo."},
      {ico:"③", tit:"Dove lo vedono i militari", txt:"L'avviso compare nel widget <strong>📣 Bacheca</strong> della Dashboard e in <strong>Agenda</strong>, con il badge \"nuovo\" finché non viene letto."},
      {ico:"④", tit:"Conferma di lettura", txt:"Ogni militare può premere <strong>Confermo di aver letto</strong>. Il Comando vede in tempo reale <strong>Letto da N/totali</strong> sotto ogni avviso."},
      {ico:"✎", tit:"Modificare o eliminare", txt:"Dalla lista in <strong>Menu Comando</strong> tocca l'avviso per modificarlo o eliminarlo. Solo Comandante/Vice scrivono: gli altri lo vedono in sola lettura."}
    ]
  },
  reparti: {
    titolo: "🏛 Reparti e Trasferimenti",
    azione: {label:"🚨 Trasferimento militare", fn:"vaiBN('comando',0)"},
    passi: [
      {ico:"ℹ", tit:"Come nasce un reparto", txt:"Il <strong>reparto</strong> (Tipo Struttura + Comune + numero) si imposta in fase di <strong>registrazione</strong>. Turni, persone e avvisi sono isolati per reparto: ogni struttura vede solo i propri dati."},
      {ico:"①", tit:"Strutture supportate", txt:"Stazione, Nucleo, Compagnia, Distaccamento, Tenenza, Gruppo: la denominazione completa viene composta automaticamente dal sistema."},
      {ico:"②", tit:"Trasferire un militare", txt:"Da <strong>Menu Comando → Trasferimento militare</strong> scegli il militare, seleziona il <strong>Tipo Struttura</strong> di destinazione, completa i campi e conferma."},
      {ico:"③", tit:"Approvazione del destinatario", txt:"Il <strong>Comandante del reparto di destinazione</strong> deve approvare il trasferimento: fino ad allora il militare resta operativo nel reparto di origine."},
      {ico:"④", tit:"Dati e storico", txt:"Anagrafica e storico personale seguono il militare; l'accesso ai <strong>turni del nuovo reparto</strong> parte dall'approvazione, mentre i dati del vecchio reparto restano separati."},
      {ico:"⚠", tit:"Chi può trasferire", txt:"Solo <strong>Comandante/Vice</strong> del reparto. Nessun militare può cambiare reparto da solo: serve l'ordine inserito dal Comando."}
    ]
  },
  saldi: {
    titolo: "💰 Saldi e Salvadanaio ore",
    azione: {label:"⏱️ Apri Straordinari", fn:"apriSubpagStraord()"},
    passi: [
      {ico:"①", tit:"Dove si trova", txt:"Apri <strong>Impostazioni ▸ Ore, Ferie &amp; Licenze ▸ Straordinari &amp; Salvadanaio</strong>: qui trovi ore, salvadanaio, giorni <em>Recupero ore</em> e permessi orari."},
      {ico:"②", tit:"Seleziona il mese", txt:"Usa le frecce <strong>‹ / ›</strong> accanto al nome del mese per consultare un periodo precedente o successivo."},
      {ico:"③", tit:"Totale e dettaglio", txt:"In alto leggi il <strong>Totale ore straordinario</strong> del mese, suddiviso per tipo: Ordinario, Festivo, Notturno, Reperibilità."},
      {ico:"④", tit:"Salvadanaio", txt:"Il blocco <strong>🐖 Salvadanaio ore</strong> mostra ore disponibili, ore del mese corrente, saldi dei mesi precedenti e ore già pagate o recuperate."},
      {ico:"⑤", tit:"Aggiungere una voce", txt:"Premi <strong>+ Aggiungi</strong> in <em>Voci registrate</em> per inserire manualmente un monte ore; le voci calcolate dai turni compaiono da sole."},
      {ico:"💰", tit:"Ferie e licenze", txt:"I saldi di <strong>ferie, licenze e festività soppresse</strong> usano il pool annuale: li trovi in <strong>Impostazioni → Ferie &amp; Licenze</strong> e nelle card di <strong>Personale</strong>."},
      {ico:"💬", tit:"Condividere", txt:"Con <strong>Condividi su WhatsApp</strong> invii il riepilogo del mese a comando o colleghi in un tap."}
    ]
  },
  backup: {
    titolo: "💾 Backup & Import",
    azione: {label:"💾 Vai a Backup", fn:"toggleImpSec('sec-backup','arr-bkp')"},
    passi: [
      {ico:"📤", tit:"Esportare il backup", txt:"Vai su <strong>Impostazioni → Dati & Backup</strong> → premi <strong>📤 Esporta backup</strong>. Viene scaricato un file JSON con tutti i dati."},
      {ico:"📥", tit:"Importare un backup", txt:"Premi <strong>📥 Importa backup</strong> e seleziona il file JSON precedentemente esportato. I dati vengono ripristinati completamente."},
      {ico:"📊", tit:"Importare da Excel", txt:"Premi <strong>📊 Importa da Excel</strong> per caricare un file .xlsx con i turni. Le colonne devono contenere: nome, cognome, data, tipo turno."},
      {ico:"⚠", tit:"Attenzione", txt:"L'importazione <strong>sovrascrive</strong> i dati esistenti. Esegui sempre un backup prima di importare."},
      {ico:"🗑", tit:"Reset completo", txt:"In <strong>Zona Pericolosa</strong> puoi eliminare tutti i dati. L'operazione è irreversibile — fai prima un backup."}
    ]
  }
};

function guidaApri(id) {
  var g = _GUIDE[id];
  if (!g) return;
  document.getElementById('guida-titolo').textContent = g.titolo;
  var html = '<div style="display:flex;flex-direction:column;gap:14px;padding-bottom:4px">';
  g.passi.forEach(function(p) {
    html += '<div style="display:flex;gap:12px;align-items:flex-start">' +
      '<div style="font-size:22px;flex-shrink:0;line-height:1.3">' + p.ico + '</div>' +
      '<div>' +
        '<div style="font-weight:700;font-size:13px;color:var(--txt);margin-bottom:3px">' + p.tit + '</div>' +
        '<div style="font-size:12px;color:var(--txt2);line-height:1.6">' + p.txt + '</div>' +
      '</div>' +
    '</div>';
  });
  html += '</div>';
  document.getElementById('guida-corpo').innerHTML = html;
  var btn = document.getElementById('guida-btn-azione');
  if (g.azione) {
    btn.style.display = 'inline-flex';
    btn.textContent = g.azione.label;
    btn.onclick = function() { closeM('m-guida'); try { eval(g.azione.fn); } catch(e){} };
  } else {
    btn.style.display = 'none';
  }
  openM('m-guida');
}

// --------------------------------------------------------------------------
//  SISTEMA UNIFICATO: ASCENSORE MODALI, NOTIFICHE E PARSER EXCEL SMART
// --------------------------------------------------------------------------

var _zTop = 19000;

/* §21 — Fascia rigida dei picker secondari: restano FUORI dall'ascensore.
   `_zTop` sale di 10 a ogni apertura: senza questa separazione bastano ~105
   aperture perché superi il vecchio pin `!important` e il picker finisca
   dietro il modale padre (bug #m-time-picker sotto #m-turno). */
var NF_PICKER_Z = { 'm-time-picker':100080, 'm-datepicker':100080, 'm-pers-picker':100080, 'm-grado-picker':100080 };
var NF_Z_CEIL  = 100070;   /* soffitto ascensore: mai dentro la fascia picker */

/* I modali sono overlay `position:fixed` a tutto schermo: un antenato con
   transform/contain/backdrop-filter li intrappolerebbe nel suo stacking
   context (e ne sposterebbe il containing block rispetto alla viewport).
   Devono quindi essere sempre figli diretti di <body>. */
function _nfInBody(el) {
    if (el && el.parentNode !== document.body) document.body.appendChild(el);
    return el;
}

/* Livello fisso + interattività garantita per un picker secondario. */
function _nfPinPicker(el, z) {
    if (!el) return;
    _nfInBody(el);
    el.style.zIndex = String(z);
    el.style.pointerEvents = 'auto';
}

/* §29 — Navigation bar nativa dei Modal Sheet: Annulla (sinistra) +
   azione principale a pillola (destra). Riusa le funzioni di salvataggio
   esistenti: nessuna logica duplicata. */
var _NF_SHEET_SAVE = {
  'm-turno': 'salvaTurno',
  'm-mod-turno': 'salvaModTurno',
  'm-todo': 'salvaTodo',
  'm-agenda': 'salvaAgenda',
  'm-straord': 'salvaStraord'
};
function _nfSheetNav(m, id){
  var fn = _NF_SHEET_SAVE[id];
  if(!fn || !m) return;
  var hd = m.querySelector('.mhd');
  if(!hd || hd.querySelector('.ios-nav-cancel')) return;
  var tit = hd.querySelector('.mtit');
  var cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'ios-nav-cancel';
  cancel.textContent = 'Annulla';
  cancel.onclick = function(){ closeM(id); };
  var save = document.createElement('button');
  save.type = 'button';
  save.className = 'ios-nav-save';
  save.textContent = (id === 'm-turno' || id === 'm-mod-turno') ? 'Salva' : 'Aggiungi';
  save.onclick = function(){
    try {
      if(typeof window[fn] === 'function') window[fn]();
      else if(typeof eval(fn) === 'function') eval(fn + '()');
    } catch(e){ console.warn('[sheetNav]', fn, e && e.message); }
  };
  if(tit){ hd.insertBefore(cancel, tit); hd.appendChild(save); }
  else { hd.appendChild(cancel); hd.appendChild(save); }
}

// Funzione Universale Apertura Modali (L'Ascensore)
function openM(id) {
    var m = document.getElementById(id);
    if (!m) return;
    try { _nfSheetNav(m, id); } catch(e){}
    var _pz = NF_PICKER_Z[id];
    if (_pz) {
      // Picker secondario: livello rigido, sopra qualunque modale (§21)
      _nfPinPicker(m, _pz);
    } else {
      // Assegna z-index crescente — ogni modal aperto sta sopra il precedente
      _zTop += 10;
      if (_zTop > NF_Z_CEIL) _zTop = NF_Z_CEIL;
      m.style.zIndex = _zTop;
    }
    m.classList.add('on');
    // Suono e vibrazione apertura modal
    if(id !== 'm-egg' && id !== 'm-novita' && id !== 'm-whats-new') {
      _playUiSound('open');
      haptic('light');
    }
    if (id === 'm-turno') {
        _aggiornaPersBtnLabel();
        /* §43 — griglia categorizzata condivisa (4 categorie + personalizzati) */
        try { _renderGrigliaTipi('mt-griglia-tipi', 'nuovo'); } catch(e){}
        var _dtInp = document.getElementById('mt-data');
        var _dtLbl = document.getElementById('mt-data-btn-lbl');
        if(_dtInp && !_dtInp.value) {
          var oggi = new Date().toLocaleDateString('en-CA');
          _dtInp.value = oggi;
          if(_dtLbl){ _dtLbl.textContent = oggi.split('-').reverse().join('/'); _dtLbl.style.color='var(--txt)'; }
        }
        // Stato turni multipli (colleghi / giorni)
        if(typeof _renderGiorniSett === 'function')   _renderGiorniSett();
        if(typeof _renderPersSelezionate === 'function') _renderPersSelezionate();
        if(typeof _turniMultiPreview === 'function')  _turniMultiPreview();
    }
    if (id === 'm-mod-turno') {
        /* §43 — stessa griglia categorizzata di #m-turno (4 categorie + custom) */
        try { _renderGrigliaTipi('mmt-griglia-tipi', 'mod'); } catch(e){}
        var _codMod = (document.getElementById('mmt-codice') || {}).value || '';
        var _tipoMod = (document.getElementById('mmt-tipo') || {}).value || '';
        try { _nfSelTipoBottone('mmt-griglia-tipi', _codMod, _tipoMod); } catch(e){}
        try { _nfMostraConsorziataFor('mmt', _codMod); } catch(e){}
    }
    if (id === 'm-scadenza') {
        var scDataEl = document.getElementById('sc-data'); if(scDataEl) scDataEl.value = '';
        var scOraEl  = document.getElementById('sc-ora');  if(scOraEl)  scOraEl.value  = '';
        var scDataLbl = document.getElementById('sc-data-lbl'); if(scDataLbl){ scDataLbl.textContent='Seleziona...'; scDataLbl.style.color='var(--txt2)'; }
        var scOraLbl  = document.getElementById('sc-ora-lbl');  if(scOraLbl) { scOraLbl.textContent='—'; scOraLbl.style.color='var(--txt2)'; }
        var scTit = document.getElementById('sc-tit'); if(scTit) scTit.value='';
        var scNote = document.getElementById('sc-note'); if(scNote) scNote.value='';
    }
    if (id === 'm-alert') {
        var alMsg = document.getElementById('al-msg'); if(alMsg) alMsg.value='';
        var alFine = document.getElementById('al-fine'); if(alFine) alFine.value='';
        var alFineLbl = document.getElementById('al-fine-lbl'); if(alFineLbl){ alFineLbl.textContent='Nessuna scadenza'; alFineLbl.style.color='var(--txt2)'; }
        // Reset tipo a info
        document.querySelectorAll('#m-alert .straord-tipo-pill').forEach(function(b){ b.classList.toggle('active', b.dataset.tipo==='info'); });
        var alTipo = document.getElementById('al-tipo'); if(alTipo) alTipo.value='info';
        if(typeof renderAlertLista === 'function') renderAlertLista();
        else if(typeof renderWidgetAlert === 'function') renderWidgetAlert();
    }
    if (id === 'm-avatar-editor') {
        setTimeout(_aveDraw, 100);
    }
    if (id === 'm-todo') {
        // Reset campi e bottoni priorità
        ['td-tit','td-note','td-data','td-ora'].forEach(function(fid){
          var el=document.getElementById(fid); if(el) el.value='';
        });
        var tdNote = document.getElementById('td-note'); if(tdNote) tdNote.value='';
        var tdRicor = document.getElementById('td-ricor'); if(tdRicor) tdRicor.value='';
        var tdCond = document.getElementById('td-condividi'); if(tdCond) tdCond.checked=false;
        // Reset label pickers
        var dl=document.getElementById('td-data-btn-lbl'); if(dl){dl.textContent='Seleziona...';dl.style.color='var(--txt2)';}
        var ol=document.getElementById('td-ora-btn-lbl');  if(ol){ol.textContent='—';ol.style.color='var(--txt2)';}
        // Reset priorità a bassa (default)
        document.querySelectorAll('#m-todo .tipo-rep-btn').forEach(function(b){ b.classList.remove('sel'); });
        var pb=document.getElementById('td-prio-bassa'); if(pb) pb.classList.add('sel');
        var pi=document.getElementById('td-prio'); if(pi) pi.value='bassa';
        var err=document.getElementById('todo-err'); if(err) err.classList.remove('on');
        // Assegnazione (Blocco 3) — visibile solo al comando
        window._assegnaState.td = {tutto:false,uids:[]};
        var _awT0=document.getElementById('td-assegna-wrap'); if(_awT0) _awT0.style.display = _isComandoUI() ? 'block' : 'none';
        var _alT0=document.getElementById('td-assegna-list'); if(_alT0) _alT0.style.display='none';
        var _abT0=document.getElementById('td-assegna-reset'); if(_abT0) _abT0.style.display='none';
    }
    if (id === 'm-agenda') {
        // Reset campi
        ['ag-tit','ag-data','ag-ora','ag-luogo','ag-note'].forEach(function(fid){
          var el=document.getElementById(fid); if(el) el.value='';
        });
        var agNote = document.getElementById('ag-note'); if(agNote) agNote.value='';
        var agCond = document.getElementById('ag-condividi'); if(agCond) agCond.checked=false;
        // Reset label pickers
        var adl=document.getElementById('ag-data-btn-lbl'); if(adl){adl.textContent='Seleziona...';adl.style.color='var(--txt2)';}
        var aol=document.getElementById('ag-ora-btn-lbl');  if(aol){aol.textContent='—';aol.style.color='var(--txt2)';}
        // Reset avviso a "Nessuno"
        document.querySelectorAll('#m-agenda .tipo-rep-btn').forEach(function(b){ b.classList.remove('sel'); });
        var an0=document.getElementById('ag-notif-0'); if(an0) an0.classList.add('sel');
        var ani=document.getElementById('ag-notif'); if(ani) ani.value='0';
        var aerr=document.getElementById('agenda-err'); if(aerr) aerr.classList.remove('on');
        // Assegnazione (Blocco 3) — visibile solo al comando
        window._assegnaState.ag = {tutto:false,uids:[]};
        var _awA0=document.getElementById('ag-assegna-wrap'); if(_awA0) _awA0.style.display = _isComandoUI() ? 'block' : 'none';
        var _alA0=document.getElementById('ag-assegna-list'); if(_alA0) _alA0.style.display='none';
        var _abA0=document.getElementById('ag-assegna-reset'); if(_abA0) _abA0.style.display='none';
    }
    // Fix tastiera mobile: scroll input in vista al focus
    setTimeout(function(){
      m.querySelectorAll('input,textarea,select').forEach(function(el){
        el.addEventListener('focus', function(){
          setTimeout(function(){ el.scrollIntoView({behavior:'smooth',block:'center'}); }, 300);
        }, {once:false, passive:true});
      });
    }, 100);
}

// Funzione Universale Chiusura Modali
function closeM(id) {
    var m = document.getElementById(id);
    if (m) m.classList.remove('on');
    // §41 — il foglio Novità è "one-shot": qualunque chiusura marca la versione vista
    if (id === 'm-whats-new') {
      try { localStorage.setItem('ct_seen_version', CT_APP_VERSION); } catch(e){}
    }

    // Suono chiusura (solo per modali principali, non per picker)
    var _noSound = ['m-datepicker','m-time-picker','m-pers-picker','m-grado-picker','m-egg'];
    if(_noSound.indexOf(id) === -1) _playUiSound('close');
    if (id === 'm-avatar-editor') _aveBound = false;
    if (id === 'm-egg') {
      if(typeof _eggLampTimer !== 'undefined' && _eggLampTimer){ clearInterval(_eggLampTimer); _eggLampTimer=null; }
      var _em = document.getElementById('m-egg');
      if(_em) _em.style.cssText = "display:none!important;";
      document.body.style.overflow = "";
      return;
    }
    if (id === 'm-turno') {
        var _tit = document.querySelector('#m-turno .mtit');
        if (_tit) _tit.textContent = 'Nuovo Turno';
        var _eid = document.getElementById('mt-edit-id'); if (_eid) _eid.value = '';
        if (typeof _resetTurniMulti === 'function') _resetTurniMulti();
    }
}

// Funzione per chiudere il menu azioni rapide (+)
function chiudiMenuRapido() {
    var f = document.getElementById('fab-ctx');
    var o = document.getElementById('fab-over');
    if (f) f.classList.remove('on');
    if (o) {
        o.style.opacity = '0';
        setTimeout(function() { o.style.display = 'none'; }, 300);
    }
}

// Inizializzazione al caricamento del documento
window.addEventListener('DOMContentLoaded', function() {

    // 0. Identità: ripara un `ct_my_pid` ereditato che punta a un ALTRO
    //    collega (era la causa dei turni/notifiche di un omonimo sul proprio
    //    account). Va eseguito prima di qualunque render di turni.
    try { _nfSanificaIdentita(); } catch(e) {}

    // chiavi legacy: ignorate e ripulite senza errori (Focus Mode rimossa)
    try { localStorage.removeItem('ct_focus_mode'); } catch(e){}


    // §29 — Popola il picker avatar della pagina Impostazioni (prefix 'pf').
    // Prima non veniva inizializzato: la griglia restava vuota.
    try {
      if(document.getElementById('ava-picker-m3-pf') && typeof renderAvatarPickerNew === 'function'){
        renderAvatarPickerNew('pf', 'pf-ava-prev', 'pf-ava');
      }
    } catch(e) { console.warn('avatarPicker pf:', e && e.message); }

    // 1. Forza i picker e le notifiche in primo piano
    //    + §21: i modali rimasti figli di #pg-app vengono riportati su <body>
    //    (un transform/contain sul contenitore li intrappolerebbe); #m-time-picker
    //    per ultimo: a parità di livello vince nell'ordine di paint sui fratelli.
    var ids = ['m-datepicker', 'm-pers-picker', 'm-grado-picker', 'm-tema', 'm-fogli', 'm-avatar-editor', 'm-giorno', 'm-turno', 'm-todo', 'm-agenda', 'm-turni-custom', 'm-chiusura-straord', 'm-profilo', 'notif-drawer', 'notif-overlay',
               'm-mod-turno', 'm-scadenza', 'm-alert', 'm-bacheca', 'm-cambio-turno', 'm-persona', 'm-guida', 'm-time-picker',
               'm-reset', 'm-wa-share', 'm-ocr', 'm-ava-acc', 'm-segnala'];
    ids.forEach(function(id) {
        var el = document.getElementById(id);
        if (el) {
            document.body.appendChild(el);
            if (id === 'notif-drawer')         el.style.zIndex = '100005';
            else if (id === 'notif-overlay')   el.style.zIndex = '100004';
            else if (id === 'm-avatar-editor') el.style.zIndex = '100003';
            else if (id === 'm-turno')         el.style.zIndex = '100002';
            else if (id === 'm-giorno')        el.style.zIndex = '100001';
            else if (id === 'm-todo')          el.style.zIndex = '100002';
            else if (id === 'm-agenda')        el.style.zIndex = '100002';
            else                               el.style.zIndex = '100000';
        }
    });

    // Carica opzioni turni custom nel select
    if(typeof _aggiungiOpzioniCustomAlSelect === 'function') _aggiungiOpzioniCustomAlSelect();
    // parseSheet è già definita come funzione globale — non sovrascrivere qui
});

// --- LOGICA TASK 4: INSERIMENTO RAPIDO ---

// Variabile globale per ricordare il giorno cliccato
var _giornoSelezionato = "";

// 1. Funzione che imposta gli orari in base al bottone cliccato
function setR(tipo) {
    var inpIn = document.getElementById('r-ora-in');
    var inpFi = document.getElementById('r-ora-fi');
    var tipoH = document.getElementById('r-tipo-hidden');
    // Usa preset configurabili
    var _op = (typeof getOrariPreset === 'function') ? getOrariPreset() : {};
    var tipoMap = { M:'mattina', P:'pomeriggio', N:'notte', R:'riposo' };
    var tipoNome = tipoMap[tipo] || tipo.toLowerCase();
    var preset = _op[tipoNome];
    if (tipo === 'M') {
      if(inpIn) inpIn.value = preset ? preset.in : '06:00';
      if(inpFi) inpFi.value = preset ? preset.out : '14:00';
    } else if (tipo === 'P') {
      if(inpIn) inpIn.value = preset ? preset.in : '14:00';
      if(inpFi) inpFi.value = preset ? preset.out : '22:00';
    } else if (tipo === 'N') {
      if(inpIn) inpIn.value = preset ? preset.in : '22:00';
      if(inpFi) inpFi.value = preset ? preset.out : '06:00';
    } else if (tipo === 'R') {
      if(inpIn) inpIn.value = '';
      if(inpFi) inpFi.value = '';
    }
    if(tipoH) tipoH.value = tipoNome;
    // Evidenzia bottone attivo
    document.querySelectorAll('#m-rapido .btn-r').forEach(function(b){ b.style.background=''; b.style.color=''; });
    var btn = document.querySelector('#m-rapido .btn-r[onclick*="\''+tipo+'\'"]');
    if(btn){ btn.style.background='var(--blue)'; btn.style.color='#fff'; }
}

// 2. Funzione per salvare il turno rapido
function salvaTurnoRapido() {
    var pid = parseInt((document.getElementById('r-pers-hidden')||{}).value||'0');
    var oraIn = (document.getElementById('r-ora-in')||{}).value || '';
    var oraFi = (document.getElementById('r-ora-fi')||{}).value || '';
    var tipoEl = document.getElementById('r-tipo-hidden');
    var tipo = tipoEl ? tipoEl.value : '';
    if (!pid) { toast('Seleziona un collega!', 'err'); return; }
    if (!tipo) { toast('Seleziona un tipo di turno (M/P/N/R)', 'err'); return; }
    var ds = _giornoSelezionato || _oggi();
    var P = lsG('ct_p', []);
    var p = P.find(function(x){ return x.id === pid; });
    if (!p) { toast('Persona non trovata', 'err'); return; }
    var orario = (oraIn && oraFi) ? oraIn + '-' + oraFi : tipo;
    var T = lsG('ct_t', []);
    T.push({
      id: Date.now(), pid: pid, pnome: p.nome,
      data: ds, tipo: tipo, orario: orario, note: '', codice: tipo.toUpperCase().slice(0,2)
    });
    lsS('ct_t', T);
    if(window.FirebaseModule) window.FirebaseModule.saveTurni(T);
    renderTurni(); renderOggi(); stats(); aggiornaWidget();
    if(typeof renderCal === 'function') renderCal();
    // Reset modal
    var persH = document.getElementById('r-pers-hidden'); if(persH) persH.value='';
    var persSel = document.getElementById('r-pers-sel'); if(persSel){ persSel.textContent='Scegli...'; }
    var tipoH = document.getElementById('r-tipo-hidden'); if(tipoH) tipoH.value='';
    document.querySelectorAll('#m-rapido .btn-r').forEach(function(b){ b.style.background=''; b.style.color=''; });
    closeM('m-rapido');
    toast('✅ Turno salvato', 'ok');
    haptic('success');
}

/* ---------- TURNI PER PIU' COLLEGHI E PIU' GIORNI ----------
   Lo stato (_persMulti, _persPickSel, _turnoPersMulti, _multiGiorni,
   _giorniSett, _GIORNI_LBL) è inizializzato in cima al file. */

// Apre il picker persone in modalità multi-selezione
function apriPersPickerMulti(targetId, lblId) {
  window._persMulti = true;
  if(!window._persPickSel.length && window._turnoPersMulti.length){
    window._persPickSel = window._turnoPersMulti.map(function(x){ return { id: x.id, nome: x.nome }; });
  }
  apriPersPicker(targetId, lblId);
  // aggSel() rende la lista e richiama il sync: lo forziamo per sicurezza
  if(typeof _persPickSyncUI === 'function') _persPickSyncUI();
}

// Attiva / disattiva la multi-selezione nel picker persone
function _persPickerToggleMulti() {
  if(window._persTarget !== 'mt-pers'){
    toast('La multi-selezione è disponibile nel form Nuovo Turno','err');
    return;
  }
  window._persMulti = !window._persMulti;
  if(!window._persMulti) window._persPickSel = [];
  aggSel();
  if(typeof haptic === 'function') haptic('light');
}

// Sincronizza l'aspetto del picker con lo stato di selezione
function _persPickSyncUI() {
  var multi = !!window._persMulti;
  if(!window._persPickSel) window._persPickSel = [];
  var listEl = document.getElementById('pers-picker-list');
  if(listEl){
    listEl.querySelectorAll('.pers-card').forEach(function(card){
      var pid = card.getAttribute('data-pid');
      var sel = window._persPickSel.some(function(x){ return String(x.id) === String(pid); });
      card.classList.toggle('pers-sel', multi && sel);
      var chk = card.querySelector('.pers-chk');
      if(chk) chk.style.display = multi ? 'flex' : 'none';
    });
  }
  var okBtn = document.getElementById('pers-picker-ok');
  if(okBtn) okBtn.style.display = multi ? 'inline-flex' : 'none';
  var cnt = document.getElementById('pers-picker-count');
  if(cnt) cnt.textContent = window._persPickSel.length;
  var hint = document.getElementById('pers-picker-hint');
  if(hint) hint.style.display = multi ? 'block' : 'none';
  var mBtn = document.getElementById('pers-picker-multi');
  if(mBtn){ mBtn.classList.toggle('sel', multi); mBtn.innerHTML = multi ? '☷ Multi ON' : '☷ Multi'; }
  var tit = document.getElementById('pers-picker-tit');
  if(tit) tit.textContent = multi ? '👥 Seleziona Colleghi' : '👤 Seleziona Persona';
}

// Conferma la selezione multipla e la trasferisce nel form turno
function confermaPersMulti() {
  window._turnoPersMulti = window._persPickSel.map(function(x){ return { id: x.id, nome: x.nome }; });
  var hidden = document.getElementById('mt-pers');
  if(hidden) hidden.value = (window._turnoPersMulti.length === 1) ? window._turnoPersMulti[0].id : '';
  window._persMulti = false;
  _renderPersSelezionate();
  _aggiornaPersBtnLabel();
  _turniMultiPreview();
  closeM('m-pers-picker');
  if(typeof haptic === 'function') haptic('success');
}

// Chips dei colleghi selezionati nel form turno
function _renderPersSelezionate() {
  var box = document.getElementById('mt-pers-list');
  if(!box) return;
  var list = window._turnoPersMulti || [];
  if(!list.length){ box.innerHTML = ''; box.style.display = 'none'; return; }
  box.style.display = 'flex';
  box.innerHTML = list.map(function(x){
    return '<span class="pers-tag">'+ctEsc(x.nome)+
      '<button type="button" onclick="rimuoviPersSelezionata(\''+x.id+'\')" title="Rimuovi">✕</button></span>';
  }).join('');
}

// Rimuove un collega dalla selezione multipla
function rimuoviPersSelezionata(id) {
  window._turnoPersMulti = (window._turnoPersMulti || []).filter(function(x){ return String(x.id) !== String(id); });
  window._persPickSel    = (window._persPickSel || []).filter(function(x){ return String(x.id) !== String(id); });
  var hidden = document.getElementById('mt-pers');
  if(hidden) hidden.value = (window._turnoPersMulti.length === 1) ? window._turnoPersMulti[0].id : '';
  _renderPersSelezionate();
  _aggiornaPersBtnLabel();
  _turniMultiPreview();
}

// --- Periodo: giorni della settimana e intervallo date ---
function _renderGiorniSett() {
  var box = document.getElementById('mt-giorni-sett');
  if(!box) return;
  box.innerHTML = _GIORNI_LBL.map(function(l, i){
    return '<button type="button" class="day-chip'+(window._giorniSett[i] ? ' sel' : '')+'" onclick="toggleGiornoSett('+i+')">'+l+'</button>';
  }).join('');
}

function toggleGiornoSett(i) {
  window._giorniSett[i] = !window._giorniSett[i];
  _renderGiorniSett();
  _turniMultiPreview();
  if(typeof haptic === 'function') haptic('light');
}

// Attiva / disattiva il periodo su più giorni
function setMultiGiorni(on) {
  window._multiGiorni = !!on;
  var box = document.getElementById('mt-range-box');
  if(box) box.style.display = on ? 'grid' : 'none';
  var lbl = document.getElementById('mt-range-toggle-lbl');
  if(lbl) lbl.textContent = on ? 'Pi\u00f9 giorni (periodo): attivo' : 'Pi\u00f9 giorni (periodo)';
  var tog = document.getElementById('mt-range-toggle');
  if(tog) tog.classList.toggle('sel', on);
  var dl = document.getElementById('mt-data-lbl');
  if(dl) dl.textContent = on ? 'Dal giorno' : 'Data';
  if(on){
    var dal = (document.getElementById('mt-data')||{}).value || '';
    var fine = document.getElementById('mt-data-fine');
    if(fine && !fine.value && dal){
      fine.value = dal;
      var fl = document.getElementById('mt-data-fine-btn-lbl');
      if(fl){ fl.textContent = dal.split('-').reverse().join('/'); fl.style.color = 'var(--txt)'; }
    }
    _renderGiorniSett();
  }
  _turniMultiPreview();
}
function toggleMultiGiorni(){ setMultiGiorni(!window._multiGiorni); }

// Elenco date del periodo, filtrato per giorni della settimana e passo
function _rangeDate(dal, al, step) {
  var out = [];
  if(!dal) return out;
  var d1 = _parseDate(dal);
  var d2 = _parseDate(al || dal);
  if(isNaN(d1.getTime()) || isNaN(d2.getTime()) || d2.getTime() < d1.getTime()) return out;
  var passo = parseInt(step || 1, 10);
  if(!passo || passo < 1) passo = 1;
  var d = new Date(d1.getFullYear(), d1.getMonth(), d1.getDate());
  var end = new Date(d2.getFullYear(), d2.getMonth(), d2.getDate());
  var inclusi = 0, guard = 0;
  while(d.getTime() <= end.getTime() && guard < 731){
    guard++;
    var dow = d.getDay();
    var idx = (dow === 0) ? 6 : dow - 1; // Lun=0 ... Dom=6
    if(window._giorniSett[idx]){
      if(inclusi % passo === 0) out.push(d.toLocaleDateString('en-CA'));
      inclusi++;
    }
    d.setDate(d.getDate() + 1);
  }
  return out;
}

// Anteprima "colleghi x giorni = turni"
function _turniMultiPreview() {
  var el = document.getElementById('mt-preview');
  if(!el) return;
  var btn = document.getElementById('mt-save-btn');
  var pers = (window._turnoPersMulti && window._turnoPersMulti.length)
    ? window._turnoPersMulti.length
    : (((document.getElementById('mt-pers')||{}).value) ? 1 : 0);
  var ds = (document.getElementById('mt-data')||{}).value || '';
  var al = (document.getElementById('mt-data-fine')||{}).value || '';
  var multi = !!window._multiGiorni;
  // Senza colleghi e senza periodo non c'è nulla da riepilogare
  if(!pers && !multi){
    el.style.display = 'none';
    el.innerHTML = '';
    if(btn) btn.innerHTML = '💾 Salva';
    return;
  }
  var giorni = 1, errore = '', date = [];
  if(multi){
    if(!ds || !al){ errore = 'Seleziona la data di inizio e di fine periodo.'; giorni = 0; }
    else {
      date = _rangeDate(ds, al, (document.getElementById('mt-step')||{}).value);
      giorni = date.length;
      if(!giorni) errore = 'Nessun giorno corrisponde al filtro impostato.';
    }
  } else if(ds){
    date = [ds];
  } else {
    errore = 'Seleziona la data.';
  }
  if(!pers) errore = errore || 'Seleziona almeno un collega.';
  el.style.display = 'block';
  if(errore){
    el.style.color = 'var(--red)';
    el.innerHTML = '⚠ ' + errore;
    if(btn) btn.innerHTML = '💾 Salva';
    return;
  }
  var tot = pers * giorni;
  if(tot > _TURNI_MULTI_MAX){
    el.style.color = 'var(--red)';
    el.innerHTML = '⚠ Hai selezionato <strong>'+tot+'</strong> turni. Il limite per un inserimento è '+_TURNI_MULTI_MAX+'.';
    if(btn) btn.innerHTML = '💾 Salva';
    return;
  }
  var fmt = function(x){ return String(x).split('-').reverse().join('/'); };
  el.style.color = 'var(--txt2)';
  if(multi){
    /* §42 — messaggio esplicito richiesto: turni + intervallo */
    el.innerHTML = 'Verranno inseriti <strong style="color:var(--blue)">' + tot + '</strong> '
      + (tot === 1 ? 'turno' : 'turni')
      + (pers > 1 ? ' (<strong style="color:var(--txt)">' + pers + '</strong> colleghi × <strong style="color:var(--txt)">' + giorni + '</strong> giorni)' : '')
      + '<br><span style="font-size:11px">' + fmt(date[0]) + ' → ' + fmt(date[date.length-1]) + '</span>';
  } else {
    el.innerHTML = '<strong style="color:var(--txt)">'+pers+'</strong> '+(pers===1?'collega':'colleghi')
      + ' · <strong style="color:var(--txt)">1</strong> giorno'
      + ' = <strong style="color:var(--blue)">'+tot+'</strong> '+(tot===1?'turno':'turni');
  }
  if(btn) btn.innerHTML = '💾 Salva' + (tot > 1 ? ' ('+tot+')' : '');
}

// Riporta il form turno in modalità singola
function _resetTurniMulti() {
  window._persMulti      = false;
  window._persPickSel    = [];
  window._turnoPersMulti = [];
  window._multiGiorni    = false;
  window._giorniSett     = [true,true,true,true,true,true,true];
  var fine = document.getElementById('mt-data-fine'); if(fine) fine.value = '';
  var fl = document.getElementById('mt-data-fine-btn-lbl'); if(fl){ fl.textContent = 'Seleziona...'; fl.style.color = 'var(--txt2)'; }
  var st = document.getElementById('mt-step'); if(st) st.value = '1';
  var box = document.getElementById('mt-range-box'); if(box) box.style.display = 'none';
  var lbl = document.getElementById('mt-range-toggle-lbl'); if(lbl) lbl.textContent = 'Pi\u00f9 giorni (periodo)';
  var tog = document.getElementById('mt-range-toggle'); if(tog) tog.classList.remove('sel');
  var dl = document.getElementById('mt-data-lbl'); if(dl) dl.textContent = 'Data';
  /* §42 — reset caserma/collega dei turni consorziati */
  var cb = document.getElementById('mt-consorziata-box'); if(cb) cb.style.display = 'none';
  var ci = document.getElementById('mt-cons-caserma'); if(ci) ci.value = '';
  var cc = document.getElementById('mt-cons-collega'); if(cc) cc.value = '';
  var pv = document.getElementById('mt-preview'); if(pv){ pv.style.display = 'none'; pv.innerHTML = ''; }
  var btn = document.getElementById('mt-save-btn'); if(btn) btn.innerHTML = '💾 Salva';
  _renderPersSelezionate();
  _renderGiorniSett();
  _aggiornaPersBtnLabel();
}

// TASK A: PONTE CALENDARIO - TURNO NATIVO
function apriNuovoTurno(ds) {
    closeM('m-giorno');
    _giornoSelezionato = ds || '';
    window._turnoFromCalendar = true; // flag: aperto dal calendario
    var inp = document.getElementById('mt-data');
    var btnLbl = document.getElementById('mt-data-btn-lbl');
    if(inp) inp.value = ds || new Date().toLocaleDateString('en-CA');
    if(btnLbl && inp && inp.value) { btnLbl.textContent = inp.value.split('-').reverse().join('/'); btnLbl.style.color='var(--txt)'; }
    // Reset tipo
    var tipoHidden = document.getElementById('mt-tipo');
    if(tipoHidden) tipoHidden.value = '';
    document.querySelectorAll('.btn-turno-r').forEach(function(b){ b.classList.remove('sel'); });
    // Reset orari
    ['mt-ora-in','mt-ora-fi'].forEach(function(id){
      var h = document.getElementById(id); if(h) h.value='';
      var l = document.getElementById(id+'-btn-lbl'); if(l){l.textContent=id==='mt-ora-in'?'Inizio':'Fine';l.style.color='var(--txt2)';}
    });
    // Popola persona
    if(typeof _resetTurniMulti === 'function') _resetTurniMulti();
    _aggiornaPersBtnLabel();
    openM('m-turno');
}

function setTurnoRapido(tipo, codice, btn) {
    _aggiornaPresetOra();
    // §42 — sigla sempre pulita dal prefisso tecnico
    codice = _nfCodPulito(codice);
    // Scrivi tipo e codice negli hidden
    var tipoH = document.getElementById('mt-tipo');
    if(tipoH) tipoH.value = tipo;
    var codH = document.getElementById('mt-turno-codice');
    if(codH) codH.value = codice || '';
    // Evidenzia bottone
    document.querySelectorAll('.btn-turno-r').forEach(function(b){ b.classList.remove('sel'); });
    if(btn) btn.classList.add('sel');
    // Applica orari dal preset e aggiorna label bottoni
    var ore = _PRESET_ORA[codice];
    /* §42 — turno personalizzato: orario dalla definizione ct_turni_custom */
    if(tipo === 'custom' && codice){
      var _tcSel = _tcFindByCodice(codice);
      if(_tcSel) ore = [_tcSel.oraIn || '', _tcSel.oraFi || ''];
    }
    var oraIn = ore ? ore[0] : '';
    var oraFi = ore ? ore[1] : '';
    var hIn = document.getElementById('mt-ora-in');
    var hFi = document.getElementById('mt-ora-fi');
    if(hIn) hIn.value = oraIn;
    if(hFi) hFi.value = oraFi;
    var lblIn = document.getElementById('mt-ora-in-btn-lbl');
    var lblFi = document.getElementById('mt-ora-fi-btn-lbl');
    if(lblIn){ lblIn.textContent = oraIn || 'Inizio'; lblIn.style.color = oraIn ? 'var(--txt)' : 'var(--txt2)'; }
    if(lblFi){ lblFi.textContent = oraFi || 'Fine';   lblFi.style.color = oraFi ? 'var(--txt)' : 'var(--txt2)'; }
    /* §42 — sezione Caserma / Collega per i turni consorziati */
    _nfMostraConsorziata(codice);
    if(typeof _turniMultiPreview === 'function') _turniMultiPreview();
}

/* §43 — mostra/nasconde i campi facoltativi Caserma e Collega (CM/CML/CP/CPL)
   per entrambi i modali (prefix 'mt' = nuovo turno, 'mmt' = modifica). */
function _nfMostraConsorziataFor(prefix, codice){
  var box = document.getElementById(prefix + '-consorziata-box');
  if(!box) return;
  var c = _nfCodPulito(codice).toUpperCase();
  var isC = ['CM','CML','CP','CPL'].indexOf(c) !== -1;
  box.style.display = isC ? '' : 'none';
  var l = document.getElementById(prefix + '-cons-lbl');
  if(l) l.textContent = isC ? ('Turno consorziato ' + c + ' \u00b7 Caserma e collega (facoltativo)') : '';
}
function _nfMostraConsorziata(codice){ _nfMostraConsorziataFor('mt', codice); }

function popolaSelectPersone() {
    var sel = document.getElementById('mt-pers-sel'); if (!sel) return;
    var P = lsG('ct_p', []);
    var me = lsG('ct_me', null);
    var myRep = (me && me.reparto) ? me.reparto.toLowerCase() : '';
    // Aggiungi utenti Firebase non presenti in ct_p
    var fbUsers = lsG('ct_users', []);
    fbUsers.forEach(function(u){
        if(!u.uid || !u.nome) return;
        if(u.stato === 'pending' || u.stato === 'rejected') return;
        if(myRep && u.reparto && u.reparto.toLowerCase() !== myRep) return;
        var exists = P.some(function(p){ return p.uid === u.uid; });
        if(!exists){
            P.push({ id: u.id || u.uid, nome: ((u.cognome||'') + ' ' + (u.nome||'')).trim() || u.nome, grado: u.grado || '', uid: u.uid, _fromFirebase: true });
        }
    });
    // Assicura presenza utente loggato — senza creare duplicati
    if(me && me.nome) {
        var myPid2 = parseInt(localStorage.getItem('ct_my_pid')||'0');
        var meInLista = P.some(function(p){
            return (myPid2 && p.id === myPid2)
                || p.id === me.id
                || (me.uid && p.uid === me.uid)
                || (p.nome||'').toLowerCase() === ((me.cognome||'')+' '+(me.nome||'')).trim().toLowerCase()
                || (p.nome||'').toLowerCase() === ((me.nome||'')+' '+(me.cognome||'')).trim().toLowerCase();
        });
        if(!meInLista) {
            // Crea profilo solo se davvero non esiste in nessuna forma
            var nuovoMe = { id: myPid2 || me.id || Date.now(), nome: ((me.cognome||'') + ' ' + (me.nome||'')).trim() || me.nome, grado: me.grado || '', reparto: me.reparto || '', uid: me.uid || '', ava: me.ava || '', ferieRes: 30, _isMe: true };
            var Ppers = lsG('ct_p', []);
            // Doppio check su ct_p fresco prima di aggiungere
            var giàEsiste = Ppers.some(function(p){
                return (p.uid && p.uid === me.uid) || p.id === me.id || (myPid2 && p.id === myPid2);
            });
            if(!giàEsiste) {
                Ppers.push(nuovoMe);
                lsS('ct_p', Ppers);
                localStorage.setItem('ct_my_pid', String(nuovoMe.id));
                if(window.FirebaseModule) window.FirebaseModule.savePersona().catch(function(){});
            }
            P.unshift(nuovoMe);
        } else {
            P = P.map(function(p){
                if((myPid2 && p.id === myPid2) || p.id === me.id || (me.uid && p.uid === me.uid)) return Object.assign({}, p, {_isMe: true});
                return p;
            });
        }
    }
    // Deduplicazione finale — rimuovi profili con stesso uid o stesso nome
    var visti = {};
    P = P.filter(function(p){
        var key = p.uid || (p.nome||'').toLowerCase().trim();
        if(visti[key]) return false;
        visti[key] = true;
        return true;
    });
    var cur = document.getElementById('mt-pers').value;
    sel.innerHTML = '<option value="">Scegli collega...</option>' +
        P.map(function(p){
            var verificato = (p.uid) ? ' ?' : (p.placeholder ? ' ?' : '');
            var isMeLabel = p._isMe ? ' (Tu)' : '';
            var label = p.nome + (p.grado ? ' (' + p.grado + ')' : '') + verificato + isMeLabel;
            return '<option value="' + p.id + '"' + (p.id == cur ? ' selected' : '') + '>' + label + '</option>';
        }).join('');
    sel.onchange = function(){ document.getElementById('mt-pers').value = this.value; };
}

var _PRESET_ORA = {
    M:      null, ML:     null,
    P:      null, PL:     null,
    N:      null, S:      null,
    CM:     ['07:00','13:00'], CML: ['08:00','14:00'],
    CP:     ['13:00','19:00'], CPL: ['14:00','20:00'],
    R:      null, RR:     null, L:      null, LICSTU: null, PSTUDIO: null,
    ESAME:  null, '104':  null, '937':  null, LS:     null,
    FEST:   null, CORSO:  null,
    OBBM:   ['07:00','13:00'],
    OBBP:   ['13:00','19:00']
};
// Aggiorna _PRESET_ORA dai preset configurabili
function _aggiornaPresetOra(){
  var o = (typeof getOrariPreset === 'function') ? getOrariPreset() : {};
  _PRESET_ORA.M    = o.mattina    ? [o.mattina.in,    o.mattina.out]    : ['06:00','14:00'];
  _PRESET_ORA.ML   = o.ml         ? [o.ml.in,         o.ml.out]         : ['06:00','16:00'];
  _PRESET_ORA.P    = o.pomeriggio ? [o.pomeriggio.in, o.pomeriggio.out] : ['14:00','22:00'];
  _PRESET_ORA.PL   = o.pl         ? [o.pl.in,         o.pl.out]         : ['12:00','22:00'];
  _PRESET_ORA.N    = o.notte      ? [o.notte.in,      o.notte.out]      : ['22:00','06:00'];
  _PRESET_ORA.S    = o.sera       ? [o.sera.in,       o.sera.out]       : ['20:00','02:00'];
  /* §42 — turni consorziati (preset configurabili, altrimenti orari ufficiali) */
  _PRESET_ORA.CM   = o.cm         ? [o.cm.in,         o.cm.out]         : ['07:00','13:00'];
  _PRESET_ORA.CML  = o.cml        ? [o.cml.in,        o.cml.out]        : ['08:00','14:00'];
  _PRESET_ORA.CP   = o.cp         ? [o.cp.in,         o.cp.out]         : ['13:00','19:00'];
  _PRESET_ORA.CPL  = o.cpl        ? [o.cpl.in,        o.cpl.out]        : ['14:00','20:00'];
  _PRESET_ORA.OBBM = o.obbm       ? [o.obbm.in,       o.obbm.out]       : ['07:00','13:00'];
  _PRESET_ORA.OBBP = o.obbp       ? [o.obbp.in,       o.obbp.out]       : ['13:00','19:00'];
}
var _PRESET_TIPO = {
    M:'mattina', ML:'ml', P:'pomeriggio', PL:'pl', N:'notte', S:'sera',
    R:'riposo', RR:'recupero', L:'ferie', LICSTU:'licenza', PSTUDIO:'studio',
    ESAME:'corso', '104':'permesso', '937':'permesso',
    LS:'permesso', FEST:'permesso', CORSO:'corso',
    OBBM:'obbm', OBBP:'obbp'
};
function eliminaTurnoDaGiorno(tid, ds) {
    ctConfirm('Eliminare questo turno?', {title:'Elimina Turno', ico:'⚠️', ok:'Elimina', danger:true}).then(function(ok){
      if(!ok) return;
      var T = lsG("ct_t", []).filter(function(x){ return x.id !== tid; });
      lsS("ct_t", T);
      if(window.FirebaseModule) window.FirebaseModule.deleteTurno(tid);
      renderTurni(); renderOggi(); stats(); aggiornaWidget(); renderPermessiStudio();
      if (typeof renderCal === "function") renderCal();
      toast("Turno eliminato", "ok");
      // Riapri la vista giornaliera aggiornata
      var T2 = lsG("ct_t", []).filter(function(x){ return x.data === ds; });
      if (T2.length > 0) { mostraGiorno(ds); }
      else { closeM("m-giorno"); }
    });
}

function apriModificaTurnoGiorno(tid) {
    var T=lsG("ct_t",[]);
    var t=T.find(function(x){return x.id===tid;});
    if(!t)return;
    closeM("m-giorno");
    if(typeof chiudiSheetGiorno === 'function') chiudiSheetGiorno();
    // Usa apriModTurno che gestisce già tutto il nuovo UI
    apriModTurno(tid);
    // Aggiorna titolo con nome persona e data
    var P=lsG("ct_p",[]);
    var p=P.find(function(x){return x.id===t.pid;});
    var nomeTit = p ? p.nome : (t.pnome||'');
    var mN=["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];
    var dParts = t.data ? t.data.split('-') : [];
    var dataTit = dParts.length===3 ? dParts[2]+' '+mN[parseInt(dParts[1])-1] : t.data;
    var titEl = document.querySelector('#m-mod-turno .mtit');
    if(titEl) titEl.innerHTML = '✎ ' + nomeTit + ' &mdash; ' + dataTit;
}

function aggOraNativaDaTipo(tipo) {
    var ini = document.getElementById('mt-ora-in');
    var fin = document.getElementById('mt-ora-fi');
    if (!ini || !fin) return;
    // Turno personalizzato (§42 — sigla sempre pulita)
    if(tipo && tipo.indexOf('custom') === 0) {
      var codice = _nfCodPulito(tipo) || _nfCodPulito(String(tipo).replace(/^custom/i,''));
      var TC = lsG('ct_turni_custom', []);
      var tc = TC.find(function(x){ return _nfCodPulito(x.codice) === codice; });
      if(tc){ ini.value = tc.oraIn; fin.value = tc.oraFi; }
      return;
    }
    // Usa preset configurabili
    var _op = (typeof getOrariPreset === 'function') ? getOrariPreset() : {};
    var k = tipo === 'ml' ? 'ml' : tipo === 'pl' ? 'pl' : tipo;
    var v = _op[k];
    if(v){ ini.value = v.in; fin.value = v.out; }
    else {
      var mapTipo = { mattina:['06:00','14:00'], pomeriggio:['14:00','22:00'], notte:['22:00','06:00'], sera:['20:00','02:00'] };
      if(mapTipo[tipo]){ ini.value = mapTipo[tipo][0]; fin.value = mapTipo[tipo][1]; }
      else { ini.value = ''; fin.value = ''; }
    }
}


// -- FOTO PROFILO — riscritta v4.1 ----------------------------
// Flusso: selezione file ? editor crop ? salva con profilo

var _ave = { img:null, x:0, y:0, scale:1, lx:0, ly:0, pd:0, prevId:'pf-ava-prev' };

function prevFotoFile(input) {
  if(!input || !input.files || !input.files[0]) return;
  _ave.prevId = input.id === 'mpf-ava-file' ? 'mpf-ava-prev' : 'pf-ava-prev';
  var reader = new FileReader();
  reader.onload = function(e) {
    var img = new Image();
    img.onload = function() {
      _ave.img = img;
      var minSide = Math.min(img.width, img.height);
      _ave.scale = 300 / minSide;
      _ave.x = (300 - img.width  * _ave.scale) / 2;
      _ave.y = (300 - img.height * _ave.scale) / 2;
      _aveDraw();
      _aveBindEvents();
      openM('m-avatar-editor');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(input.files[0]);
}

function _aveDraw() {
  var cv = document.getElementById('ava-editor-canvas');
  if(!cv || !_ave.img) return;
  var ctx = cv.getContext('2d');
  cv.width = 300; cv.height = 300;
  ctx.clearRect(0, 0, 300, 300);
  ctx.drawImage(_ave.img, _ave.x, _ave.y, _ave.img.width * _ave.scale, _ave.img.height * _ave.scale);
}

function confermaAvatarCrop() {
  if(!_ave.img) { closeM('m-avatar-editor'); return; }
  var cv = document.createElement('canvas');
  cv.width = 300; cv.height = 300;
  var ctx = cv.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 300, 300);
  ctx.drawImage(_ave.img, _ave.x, _ave.y, _ave.img.width * _ave.scale, _ave.img.height * _ave.scale);
  var data = cv.toDataURL('image/jpeg', 0.75);
  window._tempAva = data;

  // Mostra subito la preview
  var prev = document.getElementById(_ave.prevId);
  if(prev) {
    prev.style.backgroundImage = 'url(' + data + ')';
    prev.style.backgroundSize = 'cover';
    prev.style.backgroundPosition = 'center';
    prev.textContent = '';
  }
  closeM('m-avatar-editor');

  // Upload immediato su Firebase Storage — non aspettare "Salva"
  var sess = lsG('ct_session', null);
  var uid = sess && sess.userId;
  if(uid && window.FirebaseModule && window.FirebaseModule.uploadFotoProfilo) {
    toast('Caricamento foto...', 'ok');
    ctSpinner(true, 'Caricamento foto...');
    // Mostra shimmer sul preview avatar durante upload
    var _pfPrev = document.getElementById('pf-ava-prev');
    if(_pfPrev) _pfPrev.classList.add('ava-loading');
    var _heroAvaUp = document.getElementById('hero-user-ava');
    if(_heroAvaUp) _heroAvaUp.classList.add('ava-loading');
    window.FirebaseModule.uploadFotoProfilo(uid, data)
      .then(function(fotoUrl) {
        ctSpinner(false);
        if(_pfPrev) _pfPrev.classList.remove('ava-loading');
        if(_heroAvaUp) _heroAvaUp.classList.remove('ava-loading');
        if(!fotoUrl) { toast('Errore upload foto', 'err'); return; }
        window._tempAva = null; // già caricata, non serve più
        // Aggiorna ct_me, ct_session, ct_p
        var me = lsG('ct_me', null);
        if(me) { me.ava = fotoUrl; me.fotoURL = fotoUrl; lsS('ct_me', me); }
        var s2 = lsG('ct_session', null);
        if(s2) { s2.ava = fotoUrl; s2.fotoURL = fotoUrl; lsS('ct_session', s2); }
        var myPid = localStorage.getItem('ct_my_pid');
        var P = lsG('ct_p', []);
        var changed = false;
        for(var i=0;i<P.length;i++){
          if(P[i].uid===uid || String(P[i].id)===String(myPid)){
            P[i].ava = fotoUrl; changed = true; break;
          }
        }
        if(changed) lsS('ct_p', P);
        // Aggiorna tutte le preview nell'UI
        if(typeof _syncAvaAllSections === 'function') _syncAvaAllSections(fotoUrl);
        if(typeof aggUI === 'function') aggUI();
        toast('✅ Foto salvata', 'ok');
        haptic('success');
      })
      .catch(function(e) {
        ctSpinner(false);
        if(_pfPrev) _pfPrev.classList.remove('ava-loading');
        if(_heroAvaUp) _heroAvaUp.classList.remove('ava-loading');
        console.warn('upload foto:', e.message);
        toast('Foto salvata localmente (upload fallito)', 'warn');
        // Fallback: usa base64 localmente
        var me = lsG('ct_me', null);
        if(me) { me.ava = data; lsS('ct_me', me); }
        if(typeof aggiornaHeroCard === 'function') aggiornaHeroCard();
      });
  } else {
    // Nessun Firebase: usa base64 localmente
    var me = lsG('ct_me', null);
    if(me) { me.ava = data; lsS('ct_me', me); }
    if(typeof aggiornaHeroCard === 'function') aggiornaHeroCard();
    toast('✅ Foto ritagliata', 'ok');
  }
}

var _aveBound = false;
function _aveBindEvents() {
  if(_aveBound) return;
  _aveBound = true;
  var cv = document.getElementById('ava-editor-canvas');
  if(!cv) return;
  var ptrs = {};
  function dist(p) {
    var k = Object.keys(p);
    if(k.length < 2) return 0;
    return Math.hypot(p[k[0]].x - p[k[1]].x, p[k[0]].y - p[k[1]].y);
  }
  function getXY(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (300/r.width), y: (e.clientY - r.top) * (300/r.height) };
  }
  cv.addEventListener('pointerdown', function(e) {
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    ptrs[e.pointerId] = getXY(e);
    if(Object.keys(ptrs).length === 1) { _ave.lx = ptrs[e.pointerId].x; _ave.ly = ptrs[e.pointerId].y; }
    else { _ave.pd = dist(ptrs); }
  }, {passive:false});
  cv.addEventListener('pointermove', function(e) {
    e.preventDefault();
    if(!ptrs[e.pointerId]) return;
    ptrs[e.pointerId] = getXY(e);
    var k = Object.keys(ptrs);
    if(k.length === 1) {
      var cx = ptrs[e.pointerId].x, cy = ptrs[e.pointerId].y;
      _ave.x += cx - _ave.lx; _ave.y += cy - _ave.ly;
      _ave.lx = cx; _ave.ly = cy; _aveDraw();
    } else if(k.length >= 2) {
      var nd = dist(ptrs);
      if(_ave.pd > 0) {
        var ns = Math.max(0.2, Math.min(6, _ave.scale * (nd/_ave.pd)));
        _ave.x = 150 - (150 - _ave.x) * (ns/_ave.scale);
        _ave.y = 150 - (150 - _ave.y) * (ns/_ave.scale);
        _ave.scale = ns; _aveDraw();
      }
      _ave.pd = nd;
    }
  }, {passive:false});
  function ep(e) { delete ptrs[e.pointerId]; if(!Object.keys(ptrs).length) _ave.pd = 0; }
  cv.addEventListener('pointerup', ep);
  cv.addEventListener('pointercancel', ep);
}

function _ridimensionaFoto(file, cb) {
  var reader = new FileReader();
  reader.onload = function(e) {
    var img = new Image();
    img.onload = function() {
      var SIZE = 300;
      var cv = document.createElement('canvas');
      cv.width = SIZE; cv.height = SIZE;
      var ctx = cv.getContext('2d');
      var side = Math.min(img.width, img.height);
      var sx = (img.width - side) / 2;
      var sy = (img.height - side) / 2;
      ctx.drawImage(img, sx, sy, side, side, 0, 0, SIZE, SIZE);
      cb(cv.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = function() { cb(null); };
    img.src = e.target.result;
  };
  reader.onerror = function() { cb(null); };
  reader.readAsDataURL(file);
}

// -- GOOGLE SYNC MODULE --
// Feature: google-sync
var GSync = {
  auth: {},
  state: {},
  calendar: {},
  tasks: {},
  ui: {}
};

// -- GSync.state --
(function() {
  var KEY = 'ct_gsync';

  function _default() {
    return {
      accessToken: null,
      tokenExpiry: null,
      calendarMappings: [],
      taskMappings: [],
      lastSync: null
    };
  }

  GSync.state.load = function() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return _default();
      var parsed = JSON.parse(raw);
      var d = _default();
      return {
        accessToken:      parsed.accessToken      !== undefined ? parsed.accessToken      : d.accessToken,
        tokenExpiry:      parsed.tokenExpiry       !== undefined ? parsed.tokenExpiry       : d.tokenExpiry,
        calendarMappings: Array.isArray(parsed.calendarMappings) ? parsed.calendarMappings : d.calendarMappings,
        taskMappings:     Array.isArray(parsed.taskMappings)     ? parsed.taskMappings     : d.taskMappings,
        lastSync:         parsed.lastSync          !== undefined ? parsed.lastSync          : d.lastSync
      };
    } catch(e) {
      return _default();
    }
  };

  GSync.state.save = function(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch(e) {
      console.error('[GSync] state.save error:', e);
    }
  };

  GSync.state.setCalendarMapping = function(localId, remoteId) {
    var s = GSync.state.load();
    var idx = s.calendarMappings.findIndex(function(m) { return m.localId === localId; });
    if (idx >= 0) {
      s.calendarMappings[idx].remoteId = remoteId;
    } else {
      s.calendarMappings.push({ localId: localId, remoteId: remoteId });
    }
    GSync.state.save(s);
  };

  GSync.state.setTaskMapping = function(localId, remoteId) {
    var s = GSync.state.load();
    var idx = s.taskMappings.findIndex(function(m) { return m.localId === localId; });
    if (idx >= 0) {
      s.taskMappings[idx].remoteId = remoteId;
    } else {
      s.taskMappings.push({ localId: localId, remoteId: remoteId });
    }
    GSync.state.save(s);
  };

  GSync.state.removeCalendarMapping = function(localId) {
    var s = GSync.state.load();
    s.calendarMappings = s.calendarMappings.filter(function(m) { return m.localId !== localId; });
    GSync.state.save(s);
  };

  GSync.state.removeTaskMapping = function(localId) {
    var s = GSync.state.load();
    s.taskMappings = s.taskMappings.filter(function(m) { return m.localId !== localId; });
    GSync.state.save(s);
  };

  GSync.state.getCalendarRemoteId = function(localId) {
    var s = GSync.state.load();
    var m = s.calendarMappings.find(function(m) { return m.localId === localId; });
    return m ? m.remoteId : null;
  };

  GSync.state.getTaskRemoteId = function(localId) {
    var s = GSync.state.load();
    var m = s.taskMappings.find(function(m) { return m.localId === localId; });
    return m ? m.remoteId : null;
  };
})();

// -- GSync.saveClientId --
GSync.saveClientId = function(value) {
  if (!value || !value.trim()) {
    if (typeof toast === 'function') toast('Client ID non valido', 'err');
    return false;
  }
  localStorage.setItem('ct_gsync_client_id', value.trim());
  if (typeof toast === 'function') toast('Client ID salvato', 'ok');
  return true;
};

// -- GSync.auth --
(function() {
  var _gisLoaded = false;
  var _gisLoading = null;

  GSync.auth.loadGIS = function() {
    if (_gisLoaded && window.google && window.google.accounts) return Promise.resolve();
    if (_gisLoading) return _gisLoading;
    _gisLoading = new Promise(function(resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true; s.defer = true;
      s.onload = function() { _gisLoaded = true; resolve(); };
      s.onerror = function() { _gisLoading = null; reject(new Error('GIS load failed')); };
      document.head.appendChild(s);
    });
    return _gisLoading;
  };

  GSync.auth.isTokenValid = function() {
    var s = GSync.state.load();
    return !!(s.accessToken && s.tokenExpiry && s.tokenExpiry > Date.now());
  };

  GSync.auth.getToken = function() {
    if (GSync.auth.isTokenValid()) return Promise.resolve(GSync.state.load().accessToken);
    var clientId = localStorage.getItem('ct_gsync_client_id');
    if (!clientId) return Promise.reject(new Error('Client ID non configurato'));
    return GSync.auth.loadGIS().then(function() {
      return new Promise(function(resolve, reject) {
        var client = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/tasks',
          callback: function(resp) {
            if (resp.error) { reject(new Error(resp.error)); return; }
            var s = GSync.state.load();
            s.accessToken = resp.access_token;
            s.tokenExpiry = Date.now() + (resp.expires_in || 3600) * 1000;
            GSync.state.save(s);
            if (typeof GSync.ui.updateConnectionStatus === 'function') GSync.ui.updateConnectionStatus();
            resolve(resp.access_token);
          }
        });
        client.requestAccessToken({ prompt: '' });
      });
    });
  };

  GSync.auth.revokeToken = function() {
    var s = GSync.state.load();
    var token = s.accessToken;
    s.accessToken = null; s.tokenExpiry = null;
    GSync.state.save(s);
    if (token && window.google && window.google.accounts) {
      window.google.accounts.oauth2.revoke(token, function() {});
    }
    if (typeof GSync.ui.updateConnectionStatus === 'function') GSync.ui.updateConnectionStatus();
    return Promise.resolve();
  };
})();

// -- GSync.calendar --
(function() {
  var CAL_API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
  var COLOR_MAP = { mattina: '5', pomeriggio: '6', notte: '3' };

  GSync.calendar.turnoToEvent = function(turno) {
    var colorId = COLOR_MAP[turno.tipo] || '2';
    var orario = turno.orario || turno.ora || '08:00-16:00';
    var times = orario.split('-');
    var startT = times[0] || '08:00';
    var endT   = times[1] || '16:00';
    var startH = parseInt(startT.split(':')[0], 10);
    var endH   = parseInt(endT.split(':')[0], 10);
    var endDate = turno.data;
    if (endH < startH) {
      var d = new Date(turno.data + 'T00:00:00');
      d.setDate(d.getDate() + 1);
      endDate = d.toISOString().slice(0, 10);
    }
    return {
      summary: '[C-TURNI] ' + turno.tipo,
      description: (turno.pnome || '') + ' -- ' + turno.tipo,
      colorId: colorId,
      start: { dateTime: turno.data + 'T' + startT + ':00', timeZone: 'Europe/Rome' },
      end:   { dateTime: endDate   + 'T' + endT   + ':00', timeZone: 'Europe/Rome' }
    };
  };

  GSync.calendar.upsertEvent = function(turno, token) {
    var remoteId = GSync.state.getCalendarRemoteId(turno.id);
    var payload = GSync.calendar.turnoToEvent(turno);
    var url = remoteId ? CAL_API + '/' + encodeURIComponent(remoteId) : CAL_API;
    var method = remoteId ? 'PATCH' : 'POST';
    return fetch(url, {
      method: method,
      headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function(r) {
      if (r.status === 401) {
        var s = GSync.state.load(); s.accessToken = null; s.tokenExpiry = null; GSync.state.save(s);
        throw new Error('401');
      }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function(data) {
      GSync.state.setCalendarMapping(turno.id, data.id);
      return data.id;
    });
  };

  GSync.calendar.syncAll = function() {
    var me = (typeof lsG === 'function') ? lsG('ct_me', {}) : {};
    var turni = (typeof lsG === 'function') ? lsG('ct_t', []) : [];
    var miei = turni.filter(function(t) { return t.pid === me.id; });
    return GSync.auth.getToken().then(function(token) {
      var created = 0, updated = 0, errors = 0;
      var chain = Promise.resolve();
      miei.forEach(function(t) {
        chain = chain.then(function() {
          var isNew = !GSync.state.getCalendarRemoteId(t.id);
          return GSync.calendar.upsertEvent(t, token).then(function() {
            if (isNew) created++; else updated++;
          }).catch(function(e) { console.error('[GSync] cal upsert:', e); errors++; });
        });
      });
      return chain.then(function() {
        var s = GSync.state.load(); s.lastSync = new Date().toISOString(); GSync.state.save(s);
        if (typeof toast === 'function') toast('Calendar: ' + created + ' creati, ' + updated + ' aggiornati' + (errors ? ', ' + errors + ' errori' : ''), errors ? 'warn' : 'ok');
        return { created: created, updated: updated, errors: errors };
      });
    }).catch(function(e) {
      console.error('[GSync] calendar.syncAll:', e);
      if (typeof toast === 'function') toast('Errore sync Calendar: ' + e.message, 'err');
      throw e;
    });
  };
})();

// -- GSync.tasks --
(function() {
  var TASKS_API = 'https://www.googleapis.com/tasks/v1/lists/@default/tasks';

  GSync.tasks.todoToTask = function(todo) {
    var t = { title: todo.tit, status: todo.done ? 'completed' : 'needsAction' };
    if (todo.note) t.notes = todo.note;
    if (todo.scad) { try { t.due = new Date(todo.scad).toISOString(); } catch(e) {} }
    return t;
  };

  GSync.tasks.upsertTask = function(todo, token) {
    var remoteId = GSync.state.getTaskRemoteId(todo.id);
    var payload = GSync.tasks.todoToTask(todo);
    var url = remoteId ? TASKS_API + '/' + encodeURIComponent(remoteId) : TASKS_API;
    var method = remoteId ? 'PATCH' : 'POST';
    return fetch(url, {
      method: method,
      headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function(r) {
      if (r.status === 401) {
        var s = GSync.state.load(); s.accessToken = null; s.tokenExpiry = null; GSync.state.save(s);
        throw new Error('401');
      }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function(data) {
      GSync.state.setTaskMapping(todo.id, data.id);
      return data.id;
    });
  };

  GSync.tasks.syncAll = function() {
    var todos = (typeof lsG === 'function') ? lsG('ct_td', []) : [];
    return GSync.auth.getToken().then(function(token) {
      var created = 0, updated = 0, errors = 0;
      var chain = Promise.resolve();
      todos.forEach(function(td) {
        chain = chain.then(function() {
          var isNew = !GSync.state.getTaskRemoteId(td.id);
          return GSync.tasks.upsertTask(td, token).then(function() {
            if (isNew) created++; else updated++;
          }).catch(function(e) { console.error('[GSync] task upsert:', e); errors++; });
        });
      });
      return chain.then(function() {
        var s = GSync.state.load(); s.lastSync = new Date().toISOString(); GSync.state.save(s);
        if (typeof toast === 'function') toast('Tasks: ' + created + ' creati, ' + updated + ' aggiornati' + (errors ? ', ' + errors + ' errori' : ''), errors ? 'warn' : 'ok');
        return { created: created, updated: updated, errors: errors };
      });
    }).catch(function(e) {
      console.error('[GSync] tasks.syncAll:', e);
      if (typeof toast === 'function') toast('Errore sync Tasks: ' + e.message, 'err');
      throw e;
    });
  };
})();

// -- GSync.ui --
(function() {
  var PANEL_ID = 'gsync-panel';

  GSync.ui.renderPanel = function() { /* pannello OAuth rimosso */ };

  GSync.ui.updateConnectionStatus = function() {
    var el = document.getElementById('gsync-status');
    var lastEl = document.getElementById('gsync-last-sync');
    if (!el) return;
    var s = GSync.state.load();
    var hasClient = !!localStorage.getItem('ct_gsync_client_id');
    var btns = ['gsync-btn-cal','gsync-btn-tasks','gsync-btn-all'];
    if (!s.accessToken) {
      el.textContent = String.fromCodePoint(9899) + ' Non connesso'; el.style.color = 'var(--txt2)';
    } else if (s.tokenExpiry <= Date.now()) {
      el.textContent = String.fromCodePoint(128993) + ' Token scaduto'; el.style.color = 'var(--gold)';
    } else {
      el.textContent = String.fromCodePoint(128994) + ' Connesso'; el.style.color = 'var(--green)';
    }
    btns.forEach(function(id) { var b = document.getElementById(id); if (b) b.disabled = !hasClient; });
    if (lastEl && s.lastSync) lastEl.textContent = 'Ultima sync: ' + new Date(s.lastSync).toLocaleString('it-IT');
  };

  GSync.ui.setLoading = function(active) {
    var btns = ['gsync-btn-cal','gsync-btn-tasks','gsync-btn-all','gsync-btn-disc'];
    btns.forEach(function(id) { var b = document.getElementById(id); if (b) b.disabled = active; });
    var el = document.getElementById('gsync-status');
    if (active && el) { el.textContent = String.fromCodePoint(9203) + ' Sincronizzazione in corso...'; el.style.color = 'var(--txt2)'; }
  };

  GSync.ui._syncCal = function() {
    GSync.ui.setLoading(true);
    GSync.calendar.syncAll().finally(function() { GSync.ui.setLoading(false); GSync.ui.updateConnectionStatus(); });
  };

  GSync.ui._syncTasks = function() {
    GSync.ui.setLoading(true);
    GSync.tasks.syncAll().finally(function() { GSync.ui.setLoading(false); GSync.ui.updateConnectionStatus(); });
  };

  GSync.ui._syncAll = function() {
    GSync.ui.setLoading(true);
    GSync.calendar.syncAll().then(function() { return GSync.tasks.syncAll(); })
      .finally(function() { GSync.ui.setLoading(false); GSync.ui.updateConnectionStatus(); });
  };

  GSync.ui._disconnect = function() {
    ctConfirm('Disconnettere Google? I mapping esistenti verranno mantenuti.', {title:'Disconnetti Google', ico:'🔌', ok:'Disconnetti', danger:true}).then(function(ok){
      if(!ok) return;
      GSync.auth.revokeToken().then(function() {
        GSync.ui.updateConnectionStatus();
        if (typeof toast === 'function') toast('Disconnesso da Google', 'ok');
      });
    });
  };
})();


// -------------------------------------------------------------------

// SYNC MODULE  write-through localStorage + GitHub Gist (AES-256-GCM)




// -------------------------------------------------------------------

// AUTH MODULE  login, registrazione, sessione, ruoli

// -------------------------------------------------------------------

/* ══ § Sicurezza — PULIZIA RADICALE DEI DATI LOCALI (logout) ═══════════
   Cancella ogni traccia dell'utente precedente per evitare che il login
   successivo (o un altro utente sullo stesso dispositivo) veda dati,
   token o schermate obsolete:
   1. localStorage → clear() con allowlist minima di preferenze estetiche
   2. sessionStorage → clear()
   3. Cache API del Service Worker → tutte le cache eliminate
   4. IndexedDB (dati offline dell'app) → database eliminati
   Non lancia mai: è chiamata in un logout e non deve bloccarlo. */
var _NF_PURGE_KEEP = ['ct_tema', 'ct_font', 'ct_lang', 'ct_trasp', 'ct_bg_tr'];
function _nfPurgeLocalData(){
  return new Promise(function(resolve){
    try {
      var keep = {};
      _NF_PURGE_KEEP.forEach(function(k){
        try { var v = localStorage.getItem(k); if(v !== null) keep[k] = v; } catch(e){}
      });
      try { localStorage.clear(); } catch(e){}
      Object.keys(keep).forEach(function(k){ try { localStorage.setItem(k, keep[k]); } catch(e){} });
      try { sessionStorage.clear(); } catch(e){}
      // §36 — invalida le cache in memoria del merge straordinari: senza questo
      // un login successivo nella stessa sessione non ricaricherebbe le ore.
      try { window._straordFbKey = null; window._straordPushKey = null; } catch(e){}
    } catch(e){}
    var jobs = [];
    try {
      if(window.caches && caches.keys){
        jobs.push(caches.keys().then(function(names){
          return Promise.all((names || []).map(function(n){ return caches.delete(n); }));
        }).catch(function(){}));
      }
    } catch(e){}
    try {
      if(window.indexedDB && indexedDB.databases){
        jobs.push(indexedDB.databases().then(function(dbs){
          return Promise.all((dbs || []).map(function(d){
            return new Promise(function(res){
              try {
                var req = indexedDB.deleteDatabase(d.name);
                req.onsuccess = req.onerror = req.onblocked = function(){ res(); };
              } catch(e){ res(); }
            });
          }));
        }).catch(function(){}));
      }
    } catch(e){}
    Promise.all(jobs).then(function(){ resolve(true); }, function(){ resolve(false); });
  });
}

var AuthModule = (function() {

  var DEBUG_USER = 'admin';

  var DEBUG_PASS = 'admin';

  var DEBUG_USER2 = 'debug';

  var DEBUG_PASS2 = 'debug';
  var DEBUG_ENABLED = location.hostname === 'localhost' || location.hostname === '127.0.0.1';



  // -- SHA-256 ? hex string --

  async function _hashPassword(pass) {

    var enc = new TextEncoder();

    var buf = await crypto.subtle.digest('SHA-256', enc.encode(pass));

    return Array.from(new Uint8Array(buf)).map(function(b) { return b.toString(16).padStart(2, '0'); }).join('');

  }



  // -- Validate @carabinieri.it email --

  function _validateEmail(email) {

    return typeof email === 'string' && email.toLowerCase().endsWith('@carabinieri.it');

  }



  // -- Session helpers --

  function _saveSession(obj) {

    localStorage.setItem('ct_session', JSON.stringify(obj));

  }



  function _clearSession() {

    localStorage.removeItem('ct_session');

  }



  function getSession() {

    try {

      var s = localStorage.getItem('ct_session');

      if (!s) return null;

      var obj = JSON.parse(s);

      if (!obj || !obj.userId) return null;

      return obj;

    } catch(e) { return null; }

  }



  // -- Users CRUD --

  function _getUsers() {
    try {
      return (window.CDB ? CDB.getSync('ct_users', []) : JSON.parse(localStorage.getItem('ct_users') || '[]')) || [];
    } catch(e) { return []; }
  }



  function _saveUsers(users) {
    lsS('ct_users', users);
    if(window.FirebaseModule)window.FirebaseModule.saveUsers(users);
  }



  function _findUser(email) {

    return _getUsers().find(function(u) { return u.email.toLowerCase() === email.toLowerCase(); }) || null;

  }



  // -- Show/hide overlay --

  function _showOverlay(panel) {
    // Nascondi splash quando si mostra il login
    if(window._splashEmergencyTimer){ clearTimeout(window._splashEmergencyTimer); window._splashEmergencyTimer=null; }
    if(typeof window._hideSplash === 'function') window._hideSplash();
    var overlay   = document.getElementById('auth-overlay');

    var loginPanel = document.getElementById('auth-login');

    var regPanel   = document.getElementById('auth-register');

    var tabLogin   = document.getElementById('tab-login');

    var tabReg     = document.getElementById('tab-register');

    if (overlay) overlay.style.display = 'flex';

    var isLogin = (panel === 'login');

    if (loginPanel) loginPanel.style.display = isLogin ? 'block' : 'none';

    if (regPanel)   regPanel.style.display   = isLogin ? 'none'  : 'block';

    if (tabLogin)  { tabLogin.classList.toggle('active', isLogin); }

    if (tabReg)    { tabReg.classList.toggle('active', !isLogin); }

  }



  function _hideOverlay() {
    // Nascondi splash quando l'utente è loggato
    if(window._splashEmergencyTimer){ clearTimeout(window._splashEmergencyTimer); window._splashEmergencyTimer=null; }
    if(typeof window._hideSplash === 'function') window._hideSplash();
    var overlay = document.getElementById('auth-overlay');

    if (overlay) overlay.style.display = 'none';
    var pgApp = document.getElementById('pg-app');
    if(pgApp){ pgApp.style.display='flex'; pgApp.classList.add('on'); }
    // Forza reflow per garantire che pg-app sia visibile prima di qualsiasi animazione
    if(pgApp) void pgApp.offsetHeight;

    // §41 — foglio "Novità & Fix" una sola volta per versione (mai sopra il login)
    try { setTimeout(function(){ try { _nfWhatsNewMaybe(); } catch(e){} }, 1500); } catch(e){}
    // §53 — ripara il caso "primo del reparto rimasto in attesa"
    try { setTimeout(function(){ try { _nfSelfHealPrimoComando(); } catch(e){} }, 2200); } catch(e){}
    // §54 — accesso fantasma Superadmin (solo UID) + telecomando globale
    try { if(typeof _saBoot === 'function') setTimeout(function(){ try { _saBoot(); } catch(e){} }, 600); } catch(e){}
  }



  function _showAuthError(panelId, msg) {

    var el = document.getElementById(panelId);

    if (el) { el.textContent = msg; el.style.display = 'block'; }

  }



  function _clearAuthError(panelId) {

    var el = document.getElementById(panelId);

    if (el) { el.textContent = ''; el.style.display = 'none'; }

  }



  return {

    // -- Init: check session on page load --

    init: function() {

      var session = getSession();

      if (!session) {

        _showOverlay('login');

      } else {

        _hideOverlay();

        if (session.isDebug) {

          var banner = document.getElementById('debug-banner');

          if (banner) banner.style.display = 'flex';

        }

        if(window.FirebaseModule)window.FirebaseModule.onSessionRestore(session);

        AuthModule.renderGestioneMemebri();

      }

    },



    showLogin: function() { _showOverlay('login'); },

    showRegister: function() { _showOverlay('register'); },



    getSession: getSession,



    isComandante: function() {

      var s = getSession();

      return s && s.ruolo === 'comandante';

    },



    // -- Login --

    login: async function(email, pass) {
      _clearAuthError('auth-login-err');



      // Debug bypass

      if (DEBUG_ENABLED && email === DEBUG_USER && pass === DEBUG_PASS) {

        _saveSession({

          userId: 'admin',

          ruolo: 'comandante',

          reparto: 'Debug',

          nome: 'Admin',

          cognome: 'Debug',

          loginAt: new Date().toISOString(),

          isDebug: true

        });

                // Popola ct_me con i dati reali PRIMA di mostrare la dashboard
        var _U = lsG('ct_u', []);
        var _adm = null;
        for (var _di = 0; _di < _U.length; _di++) {
          if (_U[_di].id === 1) { _adm = _U[_di]; break; }
        }
        if (_adm) { lsS('ct_me', _adm); }
        else {
          lsS('ct_me', {id:1,nome:'Gerry',cognome:'Scotti',pw:'admin',
            grado:'Gen.',ruolo:'comandante',reparto:'Varazze',
            nucleo:'Stazione Varazze',tipo:'ter',stato:'approved',ava:null});
        }

        _hideOverlay();

        var banner = document.getElementById('debug-banner');
        if (banner) banner.style.display = 'flex';

        if (typeof aggUI === 'function') aggUI();
        _ripristinaPagina();

        return;

      }

      // Debug bypass 2 (addetto)
      if (DEBUG_ENABLED && email === DEBUG_USER2 && pass === DEBUG_PASS2) {
        _saveSession({
          userId: 'debug2',
          ruolo: 'addetto',
          reparto: 'Debug',
          nome: 'Debug',
          cognome: 'Addetto',
          loginAt: new Date().toISOString(),
          isDebug: true
        });
        lsS('ct_me', {id:2,nome:'Debug',cognome:'Addetto',pw:'debug',
          grado:'',ruolo:'addetto',reparto:'Debug',
          nucleo:'Debug Nucleo',tipo:'ter',stato:'approved',ava:null});
        _hideOverlay();
        var banner2 = document.getElementById('debug-banner');
        if (banner2) banner2.style.display = 'flex';
        if (typeof aggUI === 'function') aggUI();
        _ripristinaPagina();
        return;
      }





      // -- Firebase Authentication ------------------------------

      try {

        var fbAuth = window._fbAuth;
        if (!fbAuth) { _showAuthError('auth-login-err', 'Errore: Firebase non pronto. Ricarica la pagina.'); return; }
        _showAuthError('auth-login-err', 'Connessione in corso...');
        var cred = await window._fbSignIn(fbAuth, email, pass);
        var fbUser = cred.user;
        _showAuthError('auth-login-err', 'Caricamento profilo...');
        var profile = await window.FirebaseModule.getUserProfile(fbUser.uid);
        if (!profile) {
          // Prova a estrarre nome e cognome dall'email (formato nome.cognome@...)
          var emailLocal = fbUser.email ? fbUser.email.split('@')[0] : '';
          var emailParts = emailLocal.split('.');
          var nomeFromEmail = emailParts[0] ? (emailParts[0].charAt(0).toUpperCase()+emailParts[0].slice(1)) : emailLocal;
          var cognomeFromEmail = emailParts[1] ? (emailParts[1].charAt(0).toUpperCase()+emailParts[1].slice(1)) : '';
          profile = { email: fbUser.email, nome: fbUser.displayName || nomeFromEmail,
                      cognome: cognomeFromEmail, ruolo: 'addetto', stato: 'approved', reparto: 'default' };
        }
        // Fix profili vecchi: nome="emanuele.culatto" senza cognome separato
        if(profile.nome && !(profile.cognome && profile.cognome.trim())){
          var _nm = profile.nome;
          if(_nm.indexOf('.') !== -1){
            var _pts = _nm.split('.');
            profile.nome = _pts[0].charAt(0).toUpperCase()+_pts[0].slice(1).toLowerCase();
            profile.cognome = _pts[1] ? (_pts[1].charAt(0).toUpperCase()+_pts[1].slice(1).toLowerCase()) : '';
          } else if(_nm.indexOf(' ') !== -1){
            var _sps = _nm.trim().split(/\s+/);
            profile.nome = _sps[0];
            profile.cognome = _sps.slice(1).join(' ');
          }
        }
        if (profile.stato === 'pending') {
          _showAuthError('auth-login-err', 'Account in attesa di approvazione del Comandante.');
          await window._fbSignOut(fbAuth); return;
        }
        if (profile.stato === 'rejected') {
          _showAuthError('auth-login-err', 'Account non approvato. Contattare il Comandante.');
          await window._fbSignOut(fbAuth); return;
        }
        _saveSession({
          userId: fbUser.uid, email: fbUser.email,
          ruolo: profile.ruolo || 'addetto',
          reparto: profile.reparto || '',
          nome: profile.nome || '', cognome: profile.cognome || '',
          loginAt: new Date().toISOString(), isDebug: false
        });
        // Salva profilo in ct_me per uso locale dell'app
        // Assicura che me.id sia sempre valorizzato (per confronto con pid nei turni)
        if(!profile.id) profile.id = profile.uid || fbUser.uid;
        profile.uid = fbUser.uid;
        lsS('ct_me', profile);
        // Check stato pending: mostra schermata attesa invece della dashboard
        if (profile.stato === 'pending') {
          _hideOverlay();
          if(typeof _showPendingScreen === 'function') _showPendingScreen(profile);
          return;
        }
        _hideOverlay();
        if (typeof aggUI === 'function') aggUI();
        if (typeof aggiornaWidget === 'function') aggiornaWidget();
        if (typeof renderWidgetProssimo === 'function') renderWidgetProssimo(profile);
        AuthModule.renderGestioneMemebri();
        _ripristinaPagina();
        if(window.FirebaseModule) window.FirebaseModule.onLogin(AuthModule.getSession()).catch(function(e){ console.warn('onLogin bg:', e.message); });
      } catch(fbErr) {
        var msg = fbErr.code === 'auth/invalid-credential' || fbErr.code === 'auth/wrong-password' || fbErr.code === 'auth/user-not-found'
          ? 'Credenziali non valide'
          : fbErr.code === 'auth/too-many-requests' ? 'Troppi tentativi. Riprova tra qualche minuto.'
          : fbErr.code === 'auth/network-request-failed' ? 'Errore di rete. Controlla la connessione.'
          : (fbErr.code ? fbErr.code : fbErr.message);
        _showAuthError('auth-login-err', msg); return;

      }

    },

    // -- Register --

    register: async function(dati) {
      _clearAuthError('auth-reg-err');

      // Disabilita il bottone subito per evitare doppi click
      var _btnCrea = document.getElementById('reg-btn-crea');
      if(_btnCrea){ _btnCrea.disabled = true; _btnCrea.textContent = '⏳ Creazione account...'; }

      // Riabilita in caso di errore
      var _riabilitaBtn = function(){
        if(_btnCrea){ _btnCrea.disabled = false; _btnCrea.textContent = '✔ Crea Account'; }
      };

      var nome = (dati.nome || '').trim();

      var cognome = (dati.cognome || '').trim();

      var email = (dati.email || '').trim();

      var pass = dati.password || '';

      var reparto = (dati.reparto || '').trim();

      var ruolo = dati.ruolo || 'addetto';
      var grado = (dati.grado || '').trim();
      var tipo  = (dati.tipo  || 'ter').trim();
      var modalita = dati.modalita || 'reparto';



      if (!nome || !cognome || !email || !pass) {

        _showAuthError('auth-reg-err', 'Compila tutti i campi'); _riabilitaBtn(); return;

      }
      if (modalita === 'reparto' && !reparto) {
        _showAuthError('auth-reg-err', 'Seleziona il reparto o scegli "Solo per me"'); _riabilitaBtn(); return;
      }

      if (!_validateEmail(email)) {

        _showAuthError('auth-reg-err', 'Email deve essere @carabinieri.it'); _riabilitaBtn(); return;

      }



            try {

        var fbAuth = window._fbAuth;

        if (!fbAuth) throw new Error('Firebase Auth non inizializzato');

        var regCred = await window._fbCreateUser(fbAuth, email, pass);

        var fbUid = regCred.user.uid;

        // Reparto finale: privato se modalità personale
        var repartoFinale = (modalita === 'privato' || !reparto) ? ('privato_' + fbUid) : reparto;
        /* §53 — l'ID reparto è sempre normalizzato (minuscolo, underscore) sia nel
           path sia nel campo `reparto` del profilo: le regole confrontano i due. */
        if(!_isPrivato(repartoFinale)){
          repartoFinale = String(repartoFinale).toLowerCase().replace(/\s+/g,'_');
        }

        // Determina stato e ruolo: logica pioniere
        var ruoloFinale = 'addetto';
        var stato = 'approved';
        var _isPrimoDelReparto = false;
        if (!_isPrivato(repartoFinale)) {
          // Se registrazione da link invito ? sempre addetto+pending (il reparto ha già un comandante)
          if (window._joinInviteReparto) {
            ruoloFinale = 'addetto';
            stato = 'pending';
            window._joinInviteReparto = null; // reset flag
          } else {
            /* §53 — È il primo utente del reparto? Si verifica il documento
               /reparti/{id}: se non esiste, questo utente fonda il comando. */
            try {
              var _repExists = await window.FirebaseModule.repartoExists(repartoFinale);
              _isPrimoDelReparto = (_repExists === false);
            } catch(eChk){ _isPrimoDelReparto = false; }
            if (_isPrimoDelReparto) {
              ruoloFinale = 'comandante';
              stato = 'approved';
            } else {
              // Membri successivi: addetti in attesa di approvazione
              ruoloFinale = 'addetto';
              stato = 'pending';
            }
          }
        }



        // Salva profilo su Firestore

        var newProfile = {
          uid: fbUid, email: email, nome: nome, cognome: cognome,
          ruolo: ruoloFinale, grado: grado, tipo: tipo,
          tipoStruttura: dati.tipoStruttura || '',
          stato: stato, reparto: repartoFinale,
          registratoIl: new Date().toISOString(),
          privacy: {
            tosAccepted: true,
            condividiTurni: dati.condividiTurni !== undefined ? dati.condividiTurni : true
          }
        };

        await (async function(){
          if(_isPrimoDelReparto && window.FirebaseModule && typeof window.FirebaseModule.provisionFirstCommander === 'function'){
            /* §53 — 3 passi atomici nel giusto ordine (profilo → reparto → membro) */
            var _okFirst = await window.FirebaseModule.provisionFirstCommander(fbUid, newProfile, repartoFinale);
            if(_okFirst) return;
            /* Regole non allineate/errore: fallback sicuro, nessun blocco totale */
            console.warn('[§53] provvedimento primo comandante non riuscito: fallback addetto/pending');
            newProfile.ruolo = 'addetto';
            newProfile.stato = 'pending';
            ruoloFinale = 'addetto';
            stato = 'pending';
          }
          await window.FirebaseModule.saveUserProfile(fbUid, newProfile, repartoFinale);
        })();

        // Collega placeholder Excel: cerca in ct_p un profilo con stesso nome e uid null
        _collegaPlaceholder(nome, cognome, fbUid, repartoFinale);



        // Aggiorna anche ct_users locale

        var localUsers = _getUsers();

        localUsers.push(Object.assign({ passwordHash: '' }, newProfile));

        lsS('ct_users', localUsers);



        if (stato === 'approved') {

          await AuthModule.login(email, pass);

        } else {
          // Disabilita il bottone per evitare doppio invio
          var _btnCrea = document.getElementById('reg-btn-crea');
          if(_btnCrea){ _btnCrea.disabled = true; _btnCrea.textContent = '⏳ In attesa...'; }
          _showAuthError('auth-reg-err', '✅ Registrazione completata. Attendi l\'approvazione del Comandante.');
          setTimeout(function() { _showOverlay('login'); }, 3000);

        }

      } catch(fbErr) {
        var regMsg = fbErr.code === 'auth/email-already-in-use' ? 'Email già registrata'
          : (fbErr.code === 'auth/weak-password' ? 'Password troppo corta (min. 6 caratteri)' : fbErr.message);
        _riabilitaBtn();
        _showAuthError('auth-reg-err', regMsg); return;
      }


    },



    // -- Logout --

    logout: function() {
      // Pulisci sessione locale prima (non aspettare Firebase)
      _clearSession();
      localStorage.removeItem('ct_me');
      /* §54 — rimuove ogni traccia della riga Superadmin dal DOM */
      try { if(typeof _saRemoveSettingsRow === 'function') _saRemoveSettingsRow(); } catch(e){}
      var pgApp = document.getElementById('pg-app');
      if(pgApp){ pgApp.classList.remove('on'); pgApp.style.display='none'; }
      var banner = document.getElementById('debug-banner');
      if (banner) banner.style.display = 'none';
      _showOverlay('login');
      // Poi fai signout Firebase in background (non blocca)
      try { if(window.FirebaseModule) window.FirebaseModule.signOut(); } catch(e){ console.warn('signOut err:', e); }
      // § Sicurezza — pulizia radicale dei dati locali (storage, cache, IDB)
      try { _nfPurgeLocalData(); } catch(e){ console.warn('purge:', e && e.message); }
    },

    // § Sicurezza — Cancella ogni traccia locale dell'utente precedente:
    // token/sessione in localStorage, sessionStorage, Cache API del Service
    // Worker e IndexedDB dell'app. Evita che il successivo login (o un altro
    // utente sullo stesso dispositivo) veda dati o schermate obsolete.
    _purgeLocalData: function(){ return _nfPurgeLocalData(); },


    // -- Render Gestione Membri section (called from aggUI) --

    renderGestioneMemebri: function() {

      var container = document.getElementById('pg-membri-wrap') || document.getElementById('gestione-membri-section');
      if (!container) return;

      var session = getSession();
      var me = lsG('ct_me', null);
      var ruoloMe = (me && me.ruolo) || (session && session.ruolo) || '';
      var hasAccess = ruoloMe === 'comandante' || ruoloMe === 'vice';

      if (!session || !hasAccess) {
        container.innerHTML = '<p style="color:var(--txt2);font-size:13px;text-align:center;padding:32px">Solo il Comandante o il Vice possono gestire i membri.</p>';
        return;
      }

      container.style.display = 'block';

      var users = _getUsers();
      var pending  = users.filter(function(u) { return u.stato === 'pending'; });
      var approved = users.filter(function(u) { return u.stato === 'approved' && u.email !== session.userId; });

      var html = '<h3 style="margin:0 0 12px;font-size:1rem;color:var(--blue)">👥 Gestione Membri</h3>';

      // -- Richieste in attesa --
      html += '<div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.6px;color:var(--txt2);margin-bottom:8px">Richieste in attesa</div>';

      if (pending.length === 0) {
        html += '<p style="color:var(--txt2);font-size:.9rem;margin-bottom:16px">Nessuna richiesta in attesa</p>';
      } else {
        pending.forEach(function(u) {
          var regDate = u.registratoIl ? new Date(u.registratoIl).toLocaleDateString('it-IT') : '-';
          var uid_key = u.uid || u.email;
          var repLabel = (u.reparto||'').replace(/_/g,' ');
          html += '<div style="background:var(--bg2);border-radius:12px;padding:12px;margin-bottom:8px">';
          html += '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px">';
          html += '<div><div style="font-weight:600">' + (u.grado||'') + ' ' + u.nome + ' ' + u.cognome + '</div>';
          html += '<div style="font-size:.8rem;color:var(--txt2)">' + u.email + ' · ' + regDate + '</div>';
          html += '<div style="font-size:.75rem;color:var(--blue);margin-top:2px">📍 ' + repLabel + '</div></div>';
          html += '<div style="display:flex;gap:6px;flex-wrap:wrap">';
          html += '<button class="btn btn-p" style="padding:6px 12px;font-size:.82rem" onclick="AuthModule._approva(\'' + uid_key + '\')">✓ Approva</button>';
          html += '<button class="btn" style="padding:6px 12px;font-size:.82rem;background:rgba(200,16,46,.15);color:var(--red);border:1px solid rgba(200,16,46,.3)" onclick="AuthModule._rifiuta(\'' + uid_key + '\')">✕ Rifiuta</button>';
          html += '</div></div></div>';
        });
      }

      // -- Membri approvati con gestione ruolo --
      if (approved.length > 0) {
        html += '<div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.6px;color:var(--txt2);margin:16px 0 8px">Membri approvati</div>';
        approved.forEach(function(u) {
          var uid_key = u.uid || u.email;
          var ruoloBadge = u.ruolo === 'comandante'
            ? '<span style="font-size:10px;background:rgba(200,16,46,.15);color:var(--red);padding:2px 7px;border-radius:20px;font-weight:700">👑 Comandante</span>'
            : u.ruolo === 'vice'
            ? '<span style="font-size:10px;background:rgba(255,159,67,.15);color:var(--orange);padding:2px 7px;border-radius:20px;font-weight:700">⭐ Vice</span>'
            : '<span style="font-size:10px;background:rgba(91,159,255,.12);color:var(--blue);padding:2px 7px;border-radius:20px;font-weight:700">Addetto</span>';
          html += '<div style="background:var(--bg2);border-radius:12px;padding:10px 12px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">';
          html += '<div><div style="font-weight:600;font-size:.9rem">' + (u.grado||'') + ' ' + u.nome + ' ' + u.cognome + '</div>';
          html += '<div style="margin-top:3px">' + ruoloBadge + '</div></div>';
          // Solo il comandante può cambiare ruoli (non il vice)
          if (ruoloMe === 'comandante' && u.ruolo !== 'comandante') {
            html += '<select onchange="AuthModule._cambiaRuolo(\'' + uid_key + '\',this.value)" style="padding:5px 8px;border-radius:8px;background:var(--card);border:1px solid var(--border);color:var(--txt);font-size:.82rem;cursor:pointer">';
            html += '<option value="">-- Cambia ruolo --</option>';
            html += '<option value="vice"' + (u.ruolo==='vice'?' selected':'') + '>⭐ Vice Comandante</option>';
            html += '<option value="addetto"' + (u.ruolo==='addetto'?' selected':'') + '>Addetto</option>';
            html += '<option value="comandante">👑 Trasferisci Comando</option>';
            html += '</select>';
          }
          // FIX: il Comandante può eliminare qualsiasi membro (non se stesso)
          if (ruoloMe === 'comandante' && u.ruolo !== 'comandante') {
            html += '<button class="btn btn-sm" style="padding:6px 10px;font-size:.78rem;background:rgba(200,16,46,.12);color:var(--red);border:1px solid rgba(200,16,46,.25);margin-left:4px" onclick="AuthModule._eliminaMembro(\'' + uid_key + '\')">🗑 Elimina</button>';
          }
          html += '</div>';
        });
      }

      if(container) container.innerHTML = html;

    },



    // -- Approve member --

    _approva: async function(uid) {
      var users = _getUsers();
      var u = users.find(function(x) { return x.uid === uid || x.email === uid; });
      if (!u) { if(typeof toast==='function') toast('Utente non trovato', 'err'); return; }
      u.stato = 'approved';
      _saveUsers(users);
      try {
        if(window.FirebaseModule) await window.FirebaseModule.saveUserProfile(u.uid || uid, u, u.reparto);
      } catch(e) { console.warn('_approva Firebase:', e.message); }
      AuthModule.renderGestioneMemebri();
      if (typeof toast === 'function') toast((u.nome||'') + ' ' + (u.cognome||'') + ' approvato', 'ok');
    },

    // -- Reject member --

    _rifiuta: async function(uid) {
      var users = _getUsers();
      var u = users.find(function(x) { return x.uid === uid || x.email === uid; });
      if (!u) { if(typeof toast==='function') toast('Utente non trovato', 'err'); return; }
      u.stato = 'rejected';
      _saveUsers(users);
      try {
        if(window.FirebaseModule) await window.FirebaseModule.saveUserProfile(u.uid || uid, u, u.reparto);
      } catch(e) { console.warn('_rifiuta Firebase:', e.message); }
      AuthModule.renderGestioneMemebri();
      if (typeof toast === 'function') toast((u.nome||'') + ' ' + (u.cognome||'') + ' rifiutato', 'ok');
    },



    // -- Cambia ruolo membro (solo comandante può farlo) --

    _cambiaRuolo: async function(uid, nuovoRuolo) {
      if(!nuovoRuolo) return;
      var session = getSession();
      if(!session) return;
      var me = lsG('ct_me', null);
      if(!me || me.ruolo !== 'comandante') { toast('Solo il Comandante può cambiare i ruoli', 'err'); return; }

      var users = _getUsers();
      var target = users.find(function(u){ return u.uid === uid || u.email === uid; });
      if(!target || target.stato !== 'approved') { toast('Utente non valido', 'err'); return; }

      var nomeTarget = (target.grado||'') + ' ' + target.nome + ' ' + target.cognome;

      if(nuovoRuolo === 'comandante') {
        if(!await ctConfirm('Trasferire il comando a <strong>' + nomeTarget + '</strong>?<br><small>Diventerai Addetto.</small>', {title:'Trasferisci Comando', ico:'🗑️', ok:'Trasferisci', danger:true})) return;
        users.forEach(function(u){
          if(u.uid === me.uid || u.email === session.userId) u.ruolo = 'addetto';
        });
        session.ruolo = 'addetto';
        me.ruolo = 'addetto';
        lsS('ct_session', session);
        lsS('ct_me', me);
        try { if(window.FirebaseModule) await window.FirebaseModule.saveUserProfile(me.uid||session.userId, me, me.reparto); } catch(e){}
      } else if(nuovoRuolo === 'vice') {
        if(!await ctConfirm('Nominare <strong>' + nomeTarget + '</strong> come Vice Comandante?', {title:'Nomina Vice', ico:'?', ok:'Nomina'})) return;
      } else {
        if(!await ctConfirm('Rimuovere il ruolo speciale a <strong>' + nomeTarget + '</strong>?', {title:'Rimuovi Ruolo', ico:'⚠️', ok:'Rimuovi', danger:true})) return;
      }

      target.ruolo = nuovoRuolo;
      _saveUsers(users);
      try {
        if(window.FirebaseModule) await window.FirebaseModule.saveUserProfile(target.uid||uid, target, target.reparto);
      } catch(e){ console.warn('_cambiaRuolo Firebase:', e.message); }

      // Se il target è l'utente corrente (es. riceve il comando), aggiorna sessione locale
      if(target.uid === me.uid || target.email === session.userId) {
        session.ruolo = nuovoRuolo;
        me.ruolo = nuovoRuolo;
        lsS('ct_session', session);
        lsS('ct_me', me);
      }

      toast(nomeTarget + ' → ' + (nuovoRuolo === 'comandante' ? 'Comandante' : nuovoRuolo === 'vice' ? 'Vice Comandante' : 'Addetto'), 'ok');
      AuthModule.renderGestioneMemebri();
      if(typeof aggUI === 'function') aggUI();
    },

    // -- Elimina membro (solo Comandante) --
    _eliminaMembro: async function(uid) {
      var users = _getUsers();
      var u = users.find(function(x) { return x.uid === uid || x.email === uid; });
      if (!u) { if(typeof toast==='function') toast('Utente non trovato', 'err'); return; }
      var nome = (u.nome||'') + ' ' + (u.cognome||'');
      if(!await ctConfirm('Eliminare definitivamente <strong>' + nome.trim() + '</strong> dal reparto?<br><small>Questa azione non è reversibile.</small>', {title:'Elimina Membro', ico:'🗑️', ok:'Elimina', danger:true})) return;
      // Rimuovi dalla lista locale
      var newUsers = users.filter(function(x) { return x.uid !== uid && x.email !== uid; });
      _saveUsers(newUsers);
      // Rimuovi da Firebase
      try {
        if(window.FirebaseModule) {
          var session = getSession();
          if(session && session.reparto) {
            var repId = session.reparto.toLowerCase().replace(/\s+/g,'_');
            await window.FirebaseModule.deleteUserFromReparto(u.uid || uid, repId);
          }
        }
      } catch(e) { console.warn('_eliminaMembro Firebase:', e.message); }
      AuthModule.renderGestioneMemebri();
      if(typeof aggUI === 'function') aggUI();
      if(typeof toast === 'function') toast(nome.trim() + ' eliminato', 'ok');
    },

    // -- Transfer comandante role (legacy, mantenuto per compatibilità) --

    _trasferisciRuolo: async function() {

      var sel = document.getElementById('transfer-role-sel');

      if (!sel || !sel.value) return;

      var targetEmail = sel.value;

      var session = getSession();

      if (!session) return;

      var users = _getUsers();

      var target = users.find(function(u) { return u.email === targetEmail; });

      if (!target || target.stato !== 'approved') { if (typeof toast === 'function') toast('Utente non valido', 'err'); return; }
      if(!await ctConfirm('Trasferire il ruolo Comandante a <strong>' + target.nome + ' ' + target.cognome + '</strong>?', {title:'Trasferisci Comando', ico:'🗑️', ok:'Trasferisci', danger:true})) return;

      users.forEach(function(u) {

        if (u.email === session.userId) u.ruolo = 'addetto';

        if (u.email === targetEmail) u.ruolo = 'comandante';

      });

      _saveUsers(users);

      // Update current session

      session.ruolo = 'addetto';

      _saveSession(session);

      if (typeof toast === 'function') toast('Ruolo trasferito a ' + target.nome, 'ok');

      AuthModule.renderGestioneMemebri();

      if (typeof aggUI === 'function') aggUI();

    }

  };

})();







// ---------------------------------------------------------------
// EFFETTI PREMIUM — Glass Shimmer, Ripple Pulse, Magnetic Snap,
// Live Pulse, Glass Spotlight, SVG Draw-in, Frost Reveal
// ---------------------------------------------------------------

// -- 2. GLASS SHIMMER ------------------------------------------
function _startGlassShimmer() {
  if(window._shimmerTimer) clearInterval(window._shimmerTimer);
  window._shimmerTimer = setInterval(function() {
    var card = document.getElementById('hero-card');
    if(!card) return;
    card.classList.remove('shimmer');
    // forza reflow per riavviare l'animazione
    void card.offsetWidth;
    card.classList.add('shimmer');
    setTimeout(function(){ card.classList.remove('shimmer'); }, 950);
  }, 10000);

  // Anche al ritorno in foreground (visibilitychange)
  document.removeEventListener('visibilitychange', _onVisibilityShimmer);
  document.addEventListener('visibilitychange', _onVisibilityShimmer);
}
function _onVisibilityShimmer() {
  if(document.visibilityState === 'visible') {
    var card = document.getElementById('hero-card');
    if(!card) return;
    card.classList.remove('shimmer');
    void card.offsetWidth;
    card.classList.add('shimmer');
    setTimeout(function(){ card.classList.remove('shimmer'); }, 950);
  }
}

// -- 3. RIPPLE PULSE -------------------------------------------
function _checkRipplePulse() {
  var me = lsG('ct_me', null);
  if(!me) return;
  var now = new Date();
  var oggi = now.getFullYear()+'-'+('0'+(now.getMonth()+1)).slice(-2)+'-'+('0'+now.getDate()).slice(-2);
  var T = lsG('ct_t', []);
  var mioTurno = T.find(function(t){ return _isMioTurnoStrict(t, me) && t.data === oggi; });
  if(!mioTurno || !mioTurno.orario || mioTurno.orario.indexOf('-') < 0) return;

  var parts = mioTurno.orario.split('-');
  var sp = parts[0].trim().split(':');
  var startMin = parseInt(sp[0])*60 + parseInt(sp[1]||0);
  var nowMin = now.getHours()*60 + now.getMinutes();

  // Scatta entro 1 minuto dall'inizio turno
  if(nowMin === startMin || nowMin === startMin + 1) {
    var lastRipple = window._lastRippleMin || -99;
    if(nowMin !== lastRipple) {
      window._lastRippleMin = nowMin;
      _fireRipplePulse();
    }
  }
}
function _fireRipplePulse() {
  var circle = document.querySelector('.hero-tonal-circle');
  if(!circle) return;
  var ripple = document.createElement('div');
  ripple.className = 'hero-ripple';
  // Colore basato sull'atmosfera corrente
  var atm = document.body.getAttribute('data-atmosfera') || 'riposo';
  var colors = {
    alba:'rgba(255,209,102,0.5)', tramonto:'rgba(255,107,53,0.5)',
    crepuscolo:'rgba(0,229,255,0.5)', eclissi:'rgba(255,23,68,0.5)',
    oasi:'rgba(6,214,160,0.5)', riposo:'rgba(91,159,255,0.4)'
  };
  ripple.style.background = colors[atm] || colors.riposo;
  circle.appendChild(ripple);
  setTimeout(function(){ ripple.remove(); }, 1250);
  // Vibrazione leggera
  if(navigator.vibrate) navigator.vibrate([30, 50, 30]);
}

// -- 4. MAGNETIC SNAP ------------------------------------------
function _initMagneticSnap() {
  var container = document.getElementById('wdg-container');
  if(!container) return;
  if(container._magneticInit) return;   // evita listener duplicati ad ogni render
  container._magneticInit = true;

  var dragEl = null;
  var dragOverEl = null;

  container.addEventListener('dragstart', function(e) {
    dragEl = e.target.closest('.wdg-wrap');
    if(!dragEl) return;
    dragEl.classList.add('dragging-active');
    e.dataTransfer.effectAllowed = 'move';
  }, true);

  container.addEventListener('dragend', function(e) {
    if(!dragEl) return;
    dragEl.classList.remove('dragging-active');
    dragEl.classList.add('snap-in');
    dragEl.classList.add('snap-glow');
    setTimeout(function(){
      if(dragEl) { dragEl.classList.remove('snap-in'); dragEl.classList.remove('snap-glow'); }
      dragEl = null;
    }, 500);
    if(navigator.vibrate) navigator.vibrate(15);
  }, true);

  // Touch: il feedback "drag" scatta SOLO dopo un vero trascinamento (soglia),
  // così un semplice tap non fa "muovere" il widget.
  var _tX = 0, _tY = 0, _tArmed = false;

  // Riporta il widget allo stato normale. Usato anche su `touchcancel`: senza
  // questo, quando il browser annulla il touch (es. per iniziare lo scroll) la
  // classe .dragging-active restava attiva e il widget rimaneva ingrandito
  // (il "movimento residuo" segnalato).
  function _resetDrag() {
    var el = dragEl; dragEl = null; _tArmed = false;
    if(!el) return;
    var wasDragging = el.classList.contains('dragging-active');
    el.classList.remove('dragging-active');
    if(wasDragging) {
      el.classList.add('snap-in'); el.classList.add('snap-glow');
      setTimeout(function(){ el.classList.remove('snap-in'); el.classList.remove('snap-glow'); }, 500);
      if(navigator.vibrate) navigator.vibrate(15);
    }
  }

  container.addEventListener('touchstart', function(e) {
    // Layout bloccato: nessun feedback/anticipo di drag (zero spostamenti accidentali)
    if(typeof getWidgetLocked === 'function' && getWidgetLocked()) { _tArmed = false; dragEl = null; return; }
    // Non armare il drag magnetico se il tocco parte dall'handle di resize:
    // altrimenti il widget si ingrandisce mentre si ridimensiona.
    if(e.target.closest('.wdg-resize-handle')) { _tArmed = false; dragEl = null; return; }
    var el = e.target.closest('.wdg-wrap');
    if(!el || !e.touches || !e.touches.length) { _tArmed = false; return; }
    dragEl = el; _tArmed = true;
    _tX = e.touches[0].clientX; _tY = e.touches[0].clientY;
  }, {passive:true, capture:true});

  container.addEventListener('touchmove', function(e) {
    if(!_tArmed || !dragEl || !e.touches || !e.touches.length) return;
    if(dragEl.classList.contains('resizing')) return; // resize in corso: nessuno scale
    var dx = e.touches[0].clientX - _tX;
    var dy = e.touches[0].clientY - _tY;
    if(!dragEl.classList.contains('dragging-active') && (Math.abs(dx) + Math.abs(dy) > 10)) {
      dragEl.classList.add('dragging-active');
    }
  }, {passive:true, capture:true});

  container.addEventListener('touchend', _resetDrag, {passive:true, capture:true});
  container.addEventListener('touchcancel', _resetDrag, {passive:true, capture:true});
}

// -- 6. GLASS SPOTLIGHT ----------------------------------------
function _initGlassSpotlight() {
  document.querySelectorAll('.bento-card').forEach(function(card) {
    // Evita duplicati
    if(card.querySelector('.glass-spotlight')) return;
    var spot = document.createElement('div');
    spot.className = 'glass-spotlight';
    card.appendChild(spot);

    card.addEventListener('touchstart', function(e) {
      var rect = card.getBoundingClientRect();
      var t = e.touches[0];
      spot.style.left = (t.clientX - rect.left) + 'px';
      spot.style.top  = (t.clientY - rect.top)  + 'px';
      card.classList.add('spotlight-active');
    }, {passive:true});

    card.addEventListener('touchend', function() {
      card.classList.remove('spotlight-active');
    }, {passive:true});

    card.addEventListener('touchcancel', function() {
      card.classList.remove('spotlight-active');
    }, {passive:true});

    // Mouse (desktop)
    card.addEventListener('mousedown', function(e) {
      var rect = card.getBoundingClientRect();
      spot.style.left = (e.clientX - rect.left) + 'px';
      spot.style.top  = (e.clientY - rect.top)  + 'px';
      card.classList.add('spotlight-active');
    });
    card.addEventListener('mouseup',    function(){ card.classList.remove('spotlight-active'); });
    card.addEventListener('mouseleave', function(){ card.classList.remove('spotlight-active'); });
  });
}

// -- 7. SVG DRAW-IN --------------------------------------------
function _animateHeroIcon() {
  var ico = document.getElementById('hero-tonal-ico');
  if(!ico) return;
  ico.classList.remove('drawing');
  void ico.offsetWidth; // reflow
  ico.classList.add('drawing');
  setTimeout(function(){ ico.classList.remove('drawing'); }, 520);
}

// -- 8. FROST REVEAL -------------------------------------------
function _frostReveal() {
  // Hero Card
  var hero = document.getElementById('hero-card');
  if(hero) {
    hero.classList.add('frost-hidden');
    requestAnimationFrame(function(){
      requestAnimationFrame(function(){
        hero.classList.remove('frost-hidden');
        hero.classList.add('frost-reveal');
        setTimeout(function(){ hero.classList.remove('frost-reveal'); }, 650);
      });
    });
  }

  // Widget cards — staggered
  var widgets = document.querySelectorAll('#wdg-container .wdg-wrap');
  widgets.forEach(function(w, i) {
    w.classList.add('frost-hidden');
    var delay = 80 + i * 55;
    setTimeout(function(){
      requestAnimationFrame(function(){
        w.classList.remove('frost-hidden');
        w.classList.add('frost-reveal');
        setTimeout(function(){ w.classList.remove('frost-reveal'); }, 600);
      });
    }, delay);
  });
}

// -- INIT GLOBALE — chiamato da renderDash ---------------------
function initPremiumEffects(replayReveal) {
  _startGlassShimmer();
  _initMagneticSnap();
  _initGlassSpotlight();
  _animateHeroIcon();
  // Frost Reveal: SOLO al primo ingresso in dashboard, oppure su richiesta
  // esplicita (tap su "Organizza"). Così i widget non si rianimano ad ogni
  // refresh/aggiornamento dati e l'effetto resta piacevole e non fastidioso.
  if(replayReveal || !window._dashFrostDone) {
    window._dashFrostDone = true;
    _frostReveal();
  }

  // Ripple pulse: controlla ogni minuto
  if(window._rippleTimer) clearInterval(window._rippleTimer);
  window._rippleTimer = setInterval(_checkRipplePulse, 60000);
  // Controlla subito al caricamento
  _checkRipplePulse();
}

/* ══════════════════════════════════════════════════════════════════════
   §58 · OCR IMPORT TURNI (BETA) — Tesseract.js v5 caricato in lazy-load
   ----------------------------------------------------------------------
   · Nessun download finché l'utente non apre il modale.
   · Pre-processing su canvas (resize + scala di grigi + contrasto).
   · Parsing delle righe con matching fuzzy sull'anagrafica `ct_p`.
   · Revisione OBBLIGATORIA prima di toccare `ct_t` (solo accodamento,
     mai azzeramento: nessun dato esistente viene perso).
   ══════════════════════════════════════════════════════════════════════ */
var _ocr = { rows: [], busy: false, loading: null, file: null, rep: '' };

function _ocrLoadLib(){
  if(window.Tesseract) return Promise.resolve(window.Tesseract);
  if(_ocr.loading) return _ocr.loading;
  _ocr.loading = new Promise(function(resolve, reject){
    var s = document.createElement('script');
    s.id = 'ocr-tesseract';
    s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    s.async = true;
    s.onload = function(){
      if(window.Tesseract) resolve(window.Tesseract);
      else reject(new Error('Libreria OCR non disponibile'));
    };
    s.onerror = function(){ reject(new Error('Download OCR non riuscito (verifica la connessione)')); };
    document.head.appendChild(s);
  });
  return _ocr.loading;
}
function _ocrSetProgress(pct, label){
  var wrap = document.getElementById('ocr-progress-wrap');
  var bar  = document.getElementById('ocr-progress-bar');
  var lbl  = document.getElementById('ocr-progress-lbl');
  if(wrap) wrap.style.display = '';
  var v = Math.max(0, Math.min(100, Number(pct) || 0));
  if(bar) bar.style.width = v + '%';
  if(lbl) lbl.textContent = label || ('Riconoscimento… ' + Math.round(v) + '%');
}
function apriOCRImport(){
  var rep = (typeof _repartoCorrente === 'function') ? _repartoCorrente() : '';
  _ocr.rep = rep || '';
  _ocr.rows = [];
  var repEl = document.getElementById('ocr-rep');
  if(repEl) repEl.textContent = rep ? String(rep).replace(/_/g, ' ') : 'Nessun reparto';
  var dt = document.getElementById('ocr-data');
  if(dt && !dt.value){
    var t = new Date();
    dt.value = t.getFullYear() + '-' + ('0'+(t.getMonth()+1)).slice(-2) + '-' + ('0'+t.getDate()).slice(-2);
  }
  var rows = document.getElementById('ocr-rows'); if(rows) rows.innerHTML = '';
  var prev = document.getElementById('ocr-preview');
  if(prev){ prev.style.display = 'none'; prev.removeAttribute('src'); }
  var conf = document.getElementById('ocr-confirm'); if(conf) conf.style.display = 'none';
  var dw = document.getElementById('ocr-date-wrap'); if(dw) dw.style.display = 'none';
  var pw = document.getElementById('ocr-progress-wrap'); if(pw) pw.style.display = 'none';
  openM('m-ocr');
}
window.apriOCRImport = apriOCRImport;

/* Pre-processing: ridimensionamento + scala di grigi + contrasto */
function _ocrPreprocess(file){
  return new Promise(function(resolve, reject){
    var img = new Image();
    var url = URL.createObjectURL(file);
    img.onload = function(){
      try {
        var maxW = 1600;
        var scale = Math.min(1, maxW / Math.max(1, img.naturalWidth || maxW));
        var w = Math.max(1, Math.round((img.naturalWidth || maxW) * scale));
        var h = Math.max(1, Math.round((img.naturalHeight || maxW) * scale));
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        var ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        var data = ctx.getImageData(0, 0, w, h);
        var px = data.data;
        for(var i = 0; i < px.length; i += 4){
          var g = 0.299 * px[i] + 0.587 * px[i+1] + 0.114 * px[i+2];
          g = Math.max(0, Math.min(255, (g - 128) * 1.35 + 128));
          px[i] = g; px[i+1] = g; px[i+2] = g;
        }
        ctx.putImageData(data, 0, 0);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/png'));
      } catch(e){
        try { URL.revokeObjectURL(url); } catch(e2){}
        reject(e);
      }
    };
    img.onerror = function(){
      try { URL.revokeObjectURL(url); } catch(e){}
      reject(new Error('Immagine non valida'));
    };
    img.src = url;
  });
}
function ocrScegli(input){
  try {
    var f = input && input.files && input.files[0];
    if(!f) return;
    if(!/^image\//i.test(f.type || '')){ toast('Seleziona un’immagine', 'err'); return; }
    _ocr.file = f;
    var prev = document.getElementById('ocr-preview');
    if(prev){
      try { prev.src = URL.createObjectURL(f); } catch(e){}
      prev.style.display = 'block';
    }
    var dw = document.getElementById('ocr-date-wrap'); if(dw) dw.style.display = '';
    ocrElabora(f);
  } catch(e){
    console.error('[ocr]', e);
    toast('Immagine non leggibile', 'err');
  }
}
window.ocrScegli = ocrScegli;

/* Pipeline OCR: libreria → preprocessing → riconoscimento ita */
function ocrElabora(file){
  if(_ocr.busy) return;
  _ocr.busy = true;
  var conf = document.getElementById('ocr-confirm'); if(conf) conf.style.display = 'none';
  var out = document.getElementById('ocr-rows'); if(out) out.innerHTML = '';
  _ocrSetProgress(4, 'Preparazione immagine…');
  _ocrLoadLib()
    .then(function(){
      _ocrSetProgress(12, 'Ottimizzazione immagine…');
      return _ocrPreprocess(file);
    })
    .then(function(dataUrl){
      _ocrSetProgress(20, 'Riconoscimento testo (italiano)…');
      return window.Tesseract.recognize(dataUrl, 'ita', {
        logger: function(m){
          if(m && m.status === 'recognizing text'){
            var pr = Number(m.progress) || 0;
            _ocrSetProgress(20 + 74 * pr, 'Riconoscimento… ' + Math.round(pr * 100) + '%');
          }
        }
      });
    })
    .then(function(res){
      var text = (res && res.data && res.data.text) || '';
      _ocrSetProgress(100, 'Testo riconosciuto');
      _ocrRowsFromText(text);
      setTimeout(function(){
        var w = document.getElementById('ocr-progress-wrap');
        if(w) w.style.display = 'none';
      }, 800);
    })
    .catch(function(e){
      console.error('[ocr]', e);
      var w = document.getElementById('ocr-progress-wrap'); if(w) w.style.display = 'none';
      toast('OCR non riuscito: ' + (e && e.message ? e.message : e), 'err');
    })
    .then(function(){ _ocr.busy = false; });
}
window.ocrElabora = ocrElabora;

/* ── Parsing ──────────────────────────────────────────────────────── */
function _ocrNorm(s){
  return String(s == null ? '' : s).toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}
function _ocrLev(a, b){
  a = String(a || ''); b = String(b || '');
  if(a === b) return 0;
  var m = a.length, n = b.length;
  if(!m || !n) return Math.max(m, n);
  var prev = [], cur = [], i, j;
  for(j = 0; j <= n; j++) prev[j] = j;
  for(i = 1; i <= m; i++){
    cur[0] = i;
    for(j = 1; j <= n; j++){
      var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    for(j = 0; j <= n; j++) prev[j] = cur[j];
  }
  return prev[n];
}
/* Anagrafica per il matching: ct_p (fonte primaria) + ct_users (fallback) */
function _ocrPersone(){
  var out = [], seen = {};
  var push = function(p){
    if(!p) return;
    var pid = String(p.id != null ? p.id : (p.uid || ''));
    if(!pid || seen[pid]) return;
    var nome = String(p.nome || '').trim();
    var cog  = String(p.cognome || '').trim();
    if(!nome && !cog) return;
    seen[pid] = 1;
    out.push({
      pid: pid, uid: String(p.uid || ''),
      nome: nome, cognome: cog,
      label: (cog + (nome ? ' ' + nome : '')).trim() || pid
    });
  };
  (lsG('ct_p', []) || []).forEach(push);
  (lsG('ct_users', []) || []).forEach(push);
  return out;
}
function _ocrMatchPersona(linea, persone){
  var l = _ocrNorm(linea);
  if(!l) return null;
  var best = null, bestScore = 0;
  persone.forEach(function(p){
    var cog = _ocrNorm(p.cognome), nom = _ocrNorm(p.nome);
    if(!cog && !nom) return;
    var score = 0;
    if(cog && l.indexOf(cog) !== -1) score += 3;
    if(nom && l.indexOf(nom) !== -1) score += 2;
    if(score === 0 && cog && cog.length >= 5){
      var parole = l.split(/\s+/).filter(function(w){ return w.length >= 4; });
      for(var i = 0; i < parole.length; i++){
        var d = _ocrLev(parole[i], cog);
        if(d <= 1 || (cog.length >= 7 && d <= 2)){ score += 2; break; }
      }
    }
    if(score > bestScore){ bestScore = score; best = p; }
  });
  return bestScore >= 2 ? best : null;
}
function _ocrCodici(){
  var base = ['RECUPERO ORE','OBBM','OBBP','CML','CPL','CM','CP','ML','PL','RR','M','P','N','S','R','F','L'];
  var custom = [];
  (lsG('ct_turni_custom', []) || []).forEach(function(c){
    var cod = String((c && c.codice) || '').trim().toUpperCase();
    if(cod && base.indexOf(cod) === -1 && custom.indexOf(cod) === -1) custom.push(cod);
  });
  return base.concat(custom);
}
function _ocrCodiceDa(linea){
  var up = ' ' + String(linea || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ') + ' ';
  if(/\bRECUPERO\s*ORE\b/.test(up)) return 'RECUPERO ORE';
  /* "RO" / "R O" = Recupero ore (sigla breve usata sui fogli) */
  if(/(^|\s)R\s?O(\s|$)/.test(up)) return 'RECUPERO ORE';
  var cods = _ocrCodici().filter(function(c){ return c !== 'RECUPERO ORE'; })
    .sort(function(a, b){ return b.length - a.length; });
  for(var i = 0; i < cods.length; i++){
    var c = cods[i];
    var esc = c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if(new RegExp('(^|\\s)' + esc + '(\\s|$)').test(up)) return c;
  }
  return '';
}
function _ocrDataDaTesto(text){
  var m = /(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?/.exec(String(text || ''));
  if(!m) return '';
  var g = parseInt(m[1], 10), me = parseInt(m[2], 10);
  var y = m[3] ? parseInt(m[3].length === 2 ? ('20' + m[3]) : m[3], 10) : new Date().getFullYear();
  if(!(g >= 1 && g <= 31 && me >= 1 && me <= 12)) return '';
  return y + '-' + ('0'+me).slice(-2) + '-' + ('0'+g).slice(-2);
}
function _ocrRiga(linea, persone){
  var p = _ocrMatchPersona(linea, persone);
  if(!p) return null;
  var resto = String(linea || '');
  [p.cognome, p.nome].forEach(function(w){
    if(!w) return;
    try {
      resto = resto.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' ');
    } catch(e){}
  });
  var cod = _ocrCodiceDa(resto);
  if(!cod) return null;
  return { pid: p.pid, uid: p.uid, nome: p.label, code: cod, ok: true };
}
function _ocrRowsFromText(text){
  var persone = _ocrPersone();
  var righe = String(text || '').split(/\r?\n/);
  var out = [], seen = {};
  var dataRiconosciuta = _ocrDataDaTesto(text);
  var dtEl = document.getElementById('ocr-data');
  if(dataRiconosciuta && dtEl && !dtEl.dataset.userEdited) dtEl.value = dataRiconosciuta;
  righe.forEach(function(r){
    var hit = _ocrRiga(r, persone);
    if(!hit) return;
    var key = String(hit.pid) + '|' + hit.code;
    if(seen[key]) return;
    seen[key] = 1;
    out.push(hit);
  });
  _ocr.rows = out;
  ocrRenderRighe();
}
function ocrRenderRighe(){
  var host = document.getElementById('ocr-rows');
  if(!host) return;
  var conf = document.getElementById('ocr-confirm');
  if(!_ocr.rows.length){
    host.innerHTML = '<div class="ocr-empty">Nessuna riga riconosciuta. Prova con una foto più nitida oppure inserisci i turni manualmente.</div>';
    if(conf) conf.style.display = 'none';
    return;
  }
  var persone = _ocrPersone();
  var codes = _ocrCodici();
  host.innerHTML = '<div class="ocr-rows">' + _ocr.rows.map(function(r, i){
    var opts = persone.map(function(p){
      return '<option value="' + ctEsc(p.pid) + '"' + (String(p.pid) === String(r.pid) ? ' selected' : '') + '>'
        + ctEsc(p.label) + '</option>';
    }).join('');
    var cOpts = codes.map(function(c){
      return '<option value="' + ctEsc(c) + '"' + (c === r.code ? ' selected' : '') + '>'
        + ctEsc(c) + '</option>';
    }).join('');
    return '<div class="ocr-row" id="ocr-row-' + i + '">'
      + '<input type="checkbox" checked onchange="ocrToggle(' + i + ',this.checked)">'
      + '<select class="ocr-sel" onchange="ocrEdit(' + i + ',\'pid\',this.value)">' + opts + '</select>'
      + '<select class="ocr-code" onchange="ocrEdit(' + i + ',\'code\',this.value)">' + cOpts + '</select>'
      + '</div>';
  }).join('') + '</div>';
  if(conf) conf.style.display = 'inline-flex';
}
function ocrToggle(i, on){
  if(_ocr.rows[i]) _ocr.rows[i].ok = !!on;
  var row = document.getElementById('ocr-row-' + i);
  if(row) row.classList.toggle('off', !on);
}
function ocrEdit(i, key, val){
  if(!_ocr.rows[i]) return;
  _ocr.rows[i][key] = val;
  if(key === 'pid'){
    var p = _ocrPersone().filter(function(x){ return String(x.pid) === String(val); })[0];
    if(p){ _ocr.rows[i].uid = p.uid; _ocr.rows[i].nome = p.label; }
  }
}
function ocrConferma(){
  var data = String((document.getElementById('ocr-data') || {}).value || '');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(data)){ toast('Scegli la data del foglio', 'err'); return; }
  var scelti = _ocr.rows.filter(function(r){ return r.ok !== false && r.pid && r.code; });
  if(!scelti.length){ toast('Seleziona almeno una riga', 'err'); return; }
  var me = lsG('ct_me', null) || {};
  var T = lsG('ct_t', []);            // accoda: nessun dato esistente perso
  var persone = _ocrPersone();
  var added = 0;
  scelti.forEach(function(r){
    var cod = String(r.code || '').toUpperCase();
    var tipo = (typeof _PRESET_TIPO !== 'undefined' && _PRESET_TIPO[cod]) ? _PRESET_TIPO[cod]
             : (cod === 'RECUPERO ORE' ? 'licenza' : 'custom');
    var preset = (typeof _PRESET_ORA !== 'undefined') ? _PRESET_ORA[cod] : null;
    var orario = preset ? (preset[0] + '-' + preset[1]) : cod;
    var p = persone.filter(function(x){ return String(x.pid) === String(r.pid); })[0] || {};
    var t = {
      id: Date.now() + added,
      pid: r.pid, uid: r.uid || '', pnome: p.label || r.nome || '',
      data: data, tipo: tipo, codice: cod, orario: orario,
      note: 'Import OCR (BETA)',
      categoria_evento: (cod === 'RECUPERO ORE' || ['R','RR','F','L'].indexOf(cod) !== -1) ? 'personale' : 'servizio',
      lavorativo: ['M','ML','P','PL','N','S','OBBM','OBBP','CM','CML','CP','CPL'].indexOf(cod) !== -1
    };
    if(cod === 'RECUPERO ORE') t.recuperoOre = true;
    if(r.uid && String(r.uid) === String(me.uid || me.id || '')) t.ownerUid = r.uid;
    T.push(t);
    added++;
  });
  T.sort(function(a, b){ return String(a.data || '').localeCompare(String(b.data || '')); });
  lsS('ct_t', T);
  try { if(window.FirebaseModule && window.FirebaseModule.saveTurni) window.FirebaseModule.saveTurni(T); } catch(e){}
  try { if(typeof _nfNotifQueueRebuild === 'function') _nfNotifQueueRebuild(); } catch(e){}
  if(typeof renderTurni === 'function') renderTurni();
  if(typeof renderCal === 'function') renderCal();
  if(typeof renderOggi === 'function') renderOggi();
  if(typeof aggiornaWidget === 'function') aggiornaWidget();
  closeM('m-ocr');
  toast('✅ ' + added + ' turni importati', 'ok');
  try { haptic('success'); } catch(e){}
}
window.ocrRenderRighe = ocrRenderRighe;
window.ocrToggle = ocrToggle;
window.ocrEdit = ocrEdit;
window.ocrConferma = ocrConferma;

/* ══════════════════════════════════════════════════════════════════════
   §61 · MOTORE FESTIVITÀ (window.ctFestivita)
   ----------------------------------------------------------------------
   Determina la festività attiva (data reale o override di test salvato in
   sessionStorage `ct_fest_preview` dal Superadmin). Rispetta il toggle
   utente `ct_effetti_festivi` (default ON). Nessun popup bloccante:
   solo badge discreti, pillole e particelle GPU.
   ══════════════════════════════════════════════════════════════════════ */
window.ctFestivita = (function () {
  var TKEY = 'ct_effetti_festivi';
  var PKEY = 'ct_fest_preview';
  var PTS  = 'ct_fest_preview_ts';

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function sameDay(a, b) {
    return a && b && a.getFullYear() === b.getFullYear() &&
           a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }
  function isEnabled() {
    try {
      var v = localStorage.getItem(TKEY);
      return v === null ? true : (v === '1' || v === 'true');
    } catch (e) { return true; }
  }
  function setEnabled(on) {
    try { localStorage.setItem(TKEY, on ? '1' : '0'); } catch (e) {}
    if (!on && typeof window._festClearEffects === 'function') {
      try { window._festClearEffects(); } catch (e) {}
    }
    apply();
    try { if (typeof window.setEffettiFestiviUI === 'function') window.setEffettiFestiviUI(!!on); } catch (e) {}
    return !!on;
  }
  function getPreview() {
    try { return sessionStorage.getItem(PKEY) || ''; } catch (e) { return ''; }
  }
  function setPreview(v) {
    try {
      if (!v || v === 'auto') {
        sessionStorage.removeItem(PKEY);
        sessionStorage.removeItem(PTS);
      } else {
        sessionStorage.setItem(PKEY, String(v));
        sessionStorage.setItem(PTS, String(Date.now()));
      }
    } catch (e) {}
    return apply();
  }

  /* Pasqua — algoritmo di Gauss/Meeus (gregoriano) */
  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100;
    var d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31);
    var day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }

  /* Stato festività per una data (+ eventuale preview) */
  function compute(date, preview) {
    var now = date || new Date();
    var m = now.getMonth() + 1, day = now.getDate(), y = now.getFullYear();
    var hour = now.getHours();
    var prev = (preview === undefined) ? getPreview() : preview;
    if (prev) {
      if (prev === 'natale')     return { theme: 'natale',     event: 'natale',    name: 'Natale' };
      if (prev === 'capodanno')  return { theme: 'natale',     event: 'capodanno', name: 'Capodanno' };
      if (prev === 'pasqua')     return { theme: 'pasqua',     event: 'pasqua',    name: 'Pasqua' };
      if (prev === '5giu')       return { theme: 'arma',       event: 'arma',      name: "Festa dell'Arma", accent: 'arma' };
      if (prev === 'ferragosto') return { theme: 'ferragosto', event: 'ferragosto', name: 'Ferragosto' };
      if (prev === 'san_giovanni_gualberto') return { theme: 'san_giovanni_gualberto', event: 'san_giovanni_gualberto', name: 'San Giovanni Gualberto', accent: 'foresta' };
      if (prev === 'festa_albero') return { theme: 'festa_albero', event: 'festa_albero', name: "Festa dell'Albero", accent: 'albero' };
      if (prev === 'liberazione') return { theme: '', event: 'liberazione', name: 'Liberazione', accent: 'tricolore' };
      if (prev === 'halloween')  return { theme: 'halloween',  event: 'halloween', name: 'Halloween' };
    }
    /* Natale: 8 dicembre – 6 gennaio (con sotto-eventi) */
    if ((m === 12 && day >= 8) || (m === 1 && day <= 6)) {
      var ev = 'natale_periodo';
      if (m === 12 && day === 8) ev = 'immacolata';
      else if (m === 12 && day >= 24 && day <= 26) ev = 'natale';
      else if (m === 12 && day === 31) ev = 'capodanno';
      else if (m === 1 && day === 1) ev = 'capodanno';
      else if (m === 1 && day === 6) ev = 'epifania';
      return { theme: 'natale', event: ev, name: 'Natale' };
    }
    var e = easter(y);
    if (sameDay(now, e)) return { theme: 'pasqua', event: 'pasqua', name: 'Pasqua' };
    var ep = new Date(e.getFullYear(), e.getMonth(), e.getDate() + 1, 12, 0, 0, 0);
    if (sameDay(now, ep)) return { theme: 'pasqua', event: 'pasquetta', name: 'Pasquetta' };
    if (m === 4 && day === 25)  return { theme: '', event: 'liberazione', name: 'Liberazione', accent: 'tricolore' };
    if (m === 5 && day === 1)   return { theme: '', event: 'lavoratori',  name: 'Festa dei Lavoratori' };
    if (m === 6 && day === 2)   return { theme: '', event: 'repubblica',  name: 'Festa della Repubblica', accent: 'tricolore' };
    if (m === 6 && day === 5)   return { theme: 'arma', event: 'arma', name: "Festa dell'Arma", accent: 'arma' };
    /* §61.5 — San Giovanni Gualberto, Patrono dei Forestali */
    if (m === 7 && day === 12)  return { theme: 'san_giovanni_gualberto', event: 'san_giovanni_gualberto', name: 'San Giovanni Gualberto', accent: 'foresta' };
    if (m === 8 && day === 15)  return { theme: 'ferragosto', event: 'ferragosto', name: 'Ferragosto' };
    if (m === 10 && day === 31) {
      /* Halloween: spettacolo serale/notturno */
      return { theme: hour >= 18 ? 'halloween' : '', event: 'halloween', name: 'Halloween' };
    }
    if (m === 11 && day === 1)  return { theme: '', event: 'ognissanti', name: 'Ognissanti' };
    /* §61.5 — Festa dell'Albero (Giornata Nazionale degli Alberi) */
    if (m === 11 && day === 21) return { theme: 'festa_albero', event: 'festa_albero', name: "Festa dell'Albero", accent: 'albero' };
    return { theme: '', event: '', name: '' };
  }

  /* Badge ironico "Eroe del turno festivo" */
  function badge(turno) {
    if (!isEnabled()) return null;
    var st = compute(new Date(), getPreview());
    if (!st || !st.event) return null;
    var cod = String((turno && (turno.codice || turno.tipo)) || '').toUpperCase();
    var lav = false;
    try {
      lav = !!(turno && (typeof _turnoLavorativo === 'function') && _turnoLavorativo(turno));
    } catch (e) { lav = false; }
    var riposo = (!turno) || cod === 'R' || cod === 'RR' || cod === 'F' || cod === 'L';
    var e = st.event;
    var txt = null;
    if (e === 'natale') {
      txt = lav ? "🎄 In prima linea anche a Natale — Panettone d'ufficio assicurato"
                : (riposo ? '🎁 Riposo sacro: spegni la radio' : null);
    } else if (e === 'capodanno') {
      var n = new Date();
      var isNewYearDay = (n.getMonth() === 0 && n.getDate() === 1);
      if (lav) txt = isNewYearDay ? "🎆 Primo turno dell'anno, stessi colleghi"
                                  : '🥂 Notte di Capodanno: brindisi con la radio accesa';
    } else if (e === 'epifania') {
      txt = lav ? '🧦 La Befana ha portato un turno... e niente carbone (forse)' : null;
    } else if (e === 'immacolata') {
      txt = lav ? '🎄 Si parte con le feste — Albero fatto, turno pure' : null;
    } else if (e === 'pasqua') {
      txt = lav ? "🐣 Sorpresa nell'uovo: un turno!" : null;
    } else if (e === 'pasquetta') {
      txt = lav ? '🥩 Grigliata rimandata per esigenze di servizio' : null;
    } else if (e === 'liberazione' || e === 'repubblica') {
      txt = lav ? '🇮🇹 Festivo in servizio — Onore al turno' : null;
    } else if (e === 'lavoratori') {
      txt = lav ? '🛠️ Festa dei Lavoratori... celebrata lavorando' : null;
    } else if (e === 'arma') {
      txt = lav ? '🔥 Buon 5 Giugno — Nei secoli fedele (anche sul turno N)' : null;
    } else if (e === 'ferragosto') {
      txt = lav ? '🏖️ Tutti al mare, tu tieni su la baracca — +10 punti stima' : null;
    } else if (e === 'halloween') {
      txt = (cod === 'N') ? '🎃 Turno di notte ad Halloween: occhio ai rumori in caserma' : null;
    } else if (e === 'ognissanti') {
      txt = lav ? '🍂 Festivo in servizio' : null;
    } else if (e === 'san_giovanni_gualberto') {
      /* Visibile a TUTTI in quella data (patrono dei Forestali) */
      txt = '🌲 San Giovanni Gualberto — Patrono dei Forestali: onore al servizio nei boschi (e in ufficio)';
    } else if (e === 'festa_albero') {
      /* Visibile a TUTTI in quella data */
      txt = "🌳 Festa dell'Albero — Pianta un albero, ma prima controlla il turno";
    }
    if (!txt) return null;
    return { text: txt, accent: st.accent || '', event: e, theme: st.theme || '' };
  }

  /* Conto alla rovescia di Capodanno (31/12 dalle 20:00) */
  function countdown(now) {
    now = now || new Date();
    var prev = getPreview();
    if (prev === 'capodanno') {
      var started = 0;
      try { started = Number(sessionStorage.getItem(PTS) || 0); } catch (e) { started = 0; }
      var left = 60 - Math.floor((Date.now() - started) / 1000);
      if (left < 0) left = 0;
      return { ms: left * 1000, done: left === 0,
               text: '⏳ -00:00:' + pad2(left) + ' al nuovo anno' };
    }
    if (now.getMonth() !== 11 || now.getDate() !== 31) return null;
    if (now.getHours() < 20) return null;
    var target = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0, 0);
    var ms = target.getTime() - now.getTime();
    if (ms <= 0) return { ms: 0, done: true, text: '🎆 Buon anno!' };
    var s = Math.floor(ms / 1000);
    var hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    return { ms: ms, done: false, text: '⏳ -' + pad2(hh) + ':' + pad2(mm) + ':' + pad2(ss) + ' al nuovo anno' };
  }

  function getActiveTheme() {
    if (!isEnabled()) return '';
    var st = compute(new Date(), getPreview());
    return st ? (st.theme || '') : '';
  }
  function getActive() {
    return compute(new Date(), getPreview());
  }
  function apply() {
    var st = getActive();
    var on = isEnabled();
    try {
      document.documentElement.setAttribute('data-fest', on ? (st.theme || '') : '');
      document.documentElement.setAttribute('data-fest-event', on ? (st.event || '') : '');
    } catch (e) {}
    try { if (typeof window._festAggiornaHero === 'function') window._festAggiornaHero(); } catch (e) {}
    return st;
  }

  return {
    KEY: TKEY,
    isEnabled: isEnabled,
    setEnabled: setEnabled,
    getPreview: getPreview,
    setPreview: setPreview,
    getActive: getActive,
    getActiveTheme: getActiveTheme,
    badge: badge,
    countdown: countdown,
    easter: easter,
    compute: compute,
    apply: apply
  };
})();

/* ══════════════════════════════════════════════════════════════════════
   §61.1 · EFFETTI VISIVI GPU-ONLY (max 20 particelle, 3–4s)
   Solo `transform` e `opacity`; nessun popup bloccante all'avvio.
   ══════════════════════════════════════════════════════════════════════ */
var _festReduced = false;
try {
  _festReduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
} catch (e) {}

function _festLayer() {
  var el = document.getElementById('ct-fest-layer');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'ct-fest-layer';
  el.className = 'ct-fest-layer';
  el.setAttribute('aria-hidden', 'true');
  document.body.appendChild(el);
  return el;
}

function _festClearEffects() {
  var el = document.getElementById('ct-fest-layer');
  if (el) el.innerHTML = '';
  var card = document.getElementById('hero-card');
  if (card && card.classList) {
    ['tricolore', 'arma', 'foresta', 'albero'].forEach(function (a) { card.classList.remove('fest-' + a); });
    card.classList.remove('fest-sun');
  }
  var gb = document.getElementById('hero-grade-badge');
  if (gb) gb.classList.remove('fest-grade-shimmer');
  var acc = document.getElementById('hero-ava-acc');
  if (acc && acc.parentNode) acc.parentNode.removeChild(acc);
}

/* kinds: snow | spark | confetti | sun | bats | leaves
   §64 — conteggi contenuti (max 18) e durata 2–3.6s, solo transform/opacity */
var _FEST_GLYPHS = {
  snow:     ['❄', '❅', '❆'],
  spark:    ['✨', '⭐', '🌟'],
  confetti: ['🎊', '🎉', '✦'],
  bats:     ['🦇', '🎃', '👻'],
  leaves:   ['🍃', '🍂', '🌿']
};
var _FEST_COUNT = { snow: 18, spark: 12, confetti: 16, bats: 7, leaves: 10 };

function _festBurst(kind, durMs, n) {
  if (_festReduced) return;
  if (window.ctFestivita && !window.ctFestivita.isEnabled()) return;
  var layer = _festLayer();
  if (!layer) return;
  var old = layer.querySelectorAll('.ct-fest-p');
  for (var oi = old.length - 1; oi >= 0; oi--) {
    if (old[oi].parentNode) old[oi].parentNode.removeChild(old[oi]);
  }
  var dur = Math.max(2000, Math.min(3600, Number(durMs) || 3200));

  if (kind === 'sun') {
    var sun = document.createElement('div');
    sun.className = 'ct-fest-p ct-fest-sun';
    sun.style.animationDuration = (dur + 400) + 'ms';
    layer.appendChild(sun);
    setTimeout(function () { if (sun.parentNode) sun.parentNode.removeChild(sun); }, dur + 700);
    return;
  }

  var glyphs = _FEST_GLYPHS[kind] || _FEST_GLYPHS.spark;
  var count = Math.max(1, Math.min(18, Number(n) || _FEST_COUNT[kind] || 12));
  for (var i = 0; i < count; i++) {
    var p = document.createElement('span');
    p.className = 'ct-fest-p ct-fest-' + kind;
    var left = Math.round(Math.random() * 96);
    var dx = Math.round((Math.random() - 0.5) * 90);
    var rot = Math.round((Math.random() - 0.5) * 720);
    var scale = (kind === 'confetti' ? 0.9 : 0.8) + Math.random() * 0.7;
    var delay = Math.round(Math.random() * 350);
    var size = (kind === 'snow' ? 11 : 13) + Math.round(Math.random() * 6);
    p.textContent = glyphs[i % glyphs.length];
    p.style.cssText = 'left:' + left + 'vw;font-size:' + size + 'px;'
      + '--dx:' + dx + 'px;--rot:' + rot + 'deg;--sc:' + scale.toFixed(2) + ';'
      + 'animation-duration:' + (dur + Math.round(Math.random() * 400)) + 'ms;'
      + 'animation-delay:' + delay + 'ms;';
    layer.appendChild(p);
    (function (node) {
      setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, dur + 800);
    })(p);
  }
}
window._festBurst = _festBurst;
window._festClearEffects = _festClearEffects;

/* ── §61.2 · Badge "Eroe del turno festivo" + countdown Capodanno ──── */
var _festTickTimer = null;

function _festMioTurnoOggi(){
  try {
    var me = lsG('ct_me', null);
    if (!me) return null;
    var now = new Date();
    var oggi = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
    return _mioTurnoDelGiorno(lsG('ct_t', []), me, oggi);
  } catch (e) { return null; }
}

function _festAggiornaHero(turno){
  var badgeEl = document.getElementById('hero-fest-badge');
  var card    = document.getElementById('hero-card');
  var CF      = window.ctFestivita;
  if (!card || !CF) return;
  if (turno === undefined) turno = _festMioTurnoOggi();
  var logged = false;
  try { logged = !!lsG('ct_me', null); } catch (e) { logged = false; }
  if (card.classList) {
    ['tricolore', 'arma', 'foresta', 'albero'].forEach(function (a) { card.classList.remove('fest-' + a); });
  }
  var b = null;
  if (logged) { try { b = CF.badge(turno); } catch (e) { b = null; } }
  if (badgeEl) {
    if (b && CF.isEnabled()) {
      badgeEl.textContent = b.text;
      badgeEl.style.display = '';
      badgeEl.setAttribute('data-accent', b.accent || '');
    } else {
      badgeEl.style.display = 'none';
      badgeEl.textContent = '';
    }
  }
  if (b && b.accent && card.classList) card.classList.add('fest-' + b.accent);
  try { _festBindTaps(); } catch(e){}
  try { _festAvaApply(); } catch(e){}
  _festCountdown();
}

function _festCountdown(){
  var el = document.getElementById('hero-countdown');
  var CF = window.ctFestivita;
  if (!el || !CF) return;
  var cd = null;
  try { cd = CF.countdown(); } catch (e) { cd = null; }
  if (!cd || !CF.isEnabled()) {
    el.style.display = 'none';
    _festStopTick();
    return;
  }
  el.textContent = cd.text;
  el.style.display = '';
  _festStartTick();
}
function _festStartTick(){
  if (_festTickTimer) return;
  _festTickTimer = setInterval(function(){
    var el = document.getElementById('hero-countdown');
    var CF = window.ctFestivita;
    if (!el || !CF || !CF.isEnabled()) {
      _festStopTick();
      if (el) el.style.display = 'none';
      return;
    }
    var cd = CF.countdown();
    if (!cd) {
      _festStopTick();
      el.style.display = 'none';
      _festNewYear();
      return;
    }
    el.textContent = cd.text;
  }, 1000);
}
function _festStopTick(){
  if (_festTickTimer) { clearInterval(_festTickTimer); _festTickTimer = null; }
}

/* Mezzanotte: coriandoli + auguri (una sola volta per sessione) */
function _festNewYear(){
  var key = 'ct_fest_ny_done';
  try { if (sessionStorage.getItem(key) === '1') return; } catch (e) { return; }
  var isPreview = false;
  try { isPreview = sessionStorage.getItem('ct_fest_preview') === 'capodanno'; } catch (e) {}
  var now = new Date();
  var fresh = (now.getMonth() === 0 && now.getDate() === 1 && now.getHours() === 0 && now.getMinutes() < 5);
  if (!isPreview && !fresh) return;
  try { sessionStorage.setItem(key, '1'); } catch (e) {}
  _festBurst('confetti', 3500);
  try { haptic('success'); } catch (e) {}
  toast('🎆 Buon anno dalla Caserma — coriandoli per te', 'ok');
}

/* ── §61.3 · Easter egg a gesture (5 tap Hero/Meteo, 7 tap Grado) ──── */
var _festTaps = {};
function _festTap(key, max, ms, fn, tapEl){
  var t = _festTaps[key] || (_festTaps[key] = { n: 0, at: 0 });
  var now = Date.now();
  if (now - t.at > (ms || 2000)) t.n = 0;
  t.at = now;
  t.n++;
  if (t.n < max) return;
  t.n = 0;
  try {
    if (tapEl && tapEl.classList) {
      tapEl.classList.add('fest-tap-pulse');
      setTimeout(function(){ try { tapEl.classList.remove('fest-tap-pulse'); } catch (e) {} }, 460);
    }
  } catch (e) {}
  try { fn(); } catch (e) { console.warn('[fest]', e); }
}

/* §64 — toast ironico per ciascuna ricorrenza */
function _festEggToast(st){
  var e = (st && st.event) || '';
  var th = (st && st.theme) || '';
  if(th === 'natale') return '❄️ Allerta meteo in Caserma: catene a bordo consigliate';
  if(th === 'ferragosto') return '☀️ Allerta caldo in Caserma: aria condizionata al massimo';
  if(th === 'halloween') return '🎃 Allerta Halloween: strani rumori dal piano di sopra...';
  if(th === 'pasqua') return '🐣 Pioggia di sorprese pasquali in caserma';
  if(th === 'arma') return "🔥 Oggi è la Festa dell'Arma: lustrino d'ordinanza sul grado";
  if(th === 'san_giovanni_gualberto') return '🌲 Aria di bosco in caserma: resina sulle mostrine';
  if(th === 'festa_albero') return '🍃 Foglie in caserma: qualcuno ha potato il pino del cortile';
  if(e === 'capodanno') return '🥂 Spumante in thermos: brindisi autorizzato';
  if(e === 'liberazione' || e === 'repubblica') return '🇮🇹 Tricolore in caserma: onore al servizio';
  if(e === 'lavoratori') return '🛠️ Turno dei lavoratori: la tuta è già stirata';
  if(e === 'epifania') return '🧦 La Befana è passata anche dal corpo di guardia';
  if(e === 'immacolata') return '🎄 Albero in caserma: attenzione ai fili';
  if(e === 'ognissanti') return '🍂 Autunno in caserma: profumo di castagne';
  return '🎉 Giorno di festa in caserma (il turno resta)';
}

function _festEggMeteo(){
  var CF = window.ctFestivita;
  var st = CF ? CF.getActive() : { theme: '', event: '' };
  if(CF && !CF.isEnabled()){
    try { haptic('light'); } catch(e){}
    toast('✨ Effetti festivi disattivati (Impostazioni → Effetti Festivi)', 'ok');
    return;
  }
  /* NEI GIORNI NORMALI: nessuna animazione, solo un toast discreto */
  if(!st || !st.event){
    try { haptic('light'); } catch(e){}
    var frasi = [
      '🌤️ Meteo del turno: nuvoloso con schiarite sindacali',
      '🌧️ Pioggia di straordinari in arrivo: ombrello consigliato',
      '⛅ Cielo variabile, come i turni del mese',
      '🌫️ Nebbia in caserma: visibilità ottima sul caffè',
      '🌬️ Vento di riforma: tieni saldo il tesserino',
      '🌡️ Oggi nessun fenomeno particolare: solo il turno'
    ];
    toast(frasi[Math.floor(Math.random() * frasi.length)], 'ok');
    return;
  }
  var th = st.theme || '';
  if(th === 'natale')               _festBurst('snow', 3500, 18);
  else if(th === 'ferragosto')      _festBurst('sun', 3000);
  else if(th === 'halloween')       _festBurst('bats', 3500, 7);
  else if(th === 'pasqua')          _festBurst('spark', 3000, 12);
  else if(th === 'arma' || th === 'san_giovanni_gualberto' || th === 'festa_albero') {
    _festBurst('leaves', 3000, 10);
  } else {
    _festBurst('spark', 2800, 12);
  }
  try { haptic(th === 'natale' ? 'light' : 'success'); } catch(e){}
  toast(_festEggToast(st), 'ok');
}

function _festEggGrado(){
  var gb = document.getElementById('hero-grade-badge');
  if (gb && gb.classList) {
    gb.classList.add('fest-grade-shimmer');
    setTimeout(function(){ try { gb.classList.remove('fest-grade-shimmer'); } catch (e) {} }, 1600);
  }
  try { haptic('success'); } catch (e) {}
  var frasi = [
    '✨ Grado lucidato a specchio',
    "☕ Pronto per l'encomio... o almeno per un caffè",
    '🛡️ Anzianità fa grado, ma il turno N non perdona'
  ];
  toast(frasi[Math.floor(Math.random() * frasi.length)], 'ok');
}

var _festBound = false;
var _FEST_TAP_MS = 600;

/* §64 — Event Delegation STABILE su #pag-dash (mai distrutto dai re-render):
   i tap rapidi vengono contati sul contenitore, non sui singoli nodi. */
function _festBindTaps(){
  if (_festBound) return;
  var dash = document.getElementById('pag-dash');
  if (!dash || !dash.addEventListener) return;
  _festBound = true;
  dash.addEventListener('click', function(e){
    var t = e.target;
    if (!t || !t.closest) return;

    /* Badge festivo: toast dedicato (non consuma tap) */
    var fb = t.closest('#hero-fest-badge');
    if (fb) {
      if (e.stopPropagation) e.stopPropagation();
      try { haptic('success'); } catch (err) {}
      toast(fb.textContent ? String(fb.textContent) : 'Buon servizio!', 'ok');
      return;
    }

    /* 7 tap rapidi sul grado */
    if (t.closest('#hero-grade-badge') || t.closest('#hero-grade-img')) {
      _festTap('grado', 7, _FEST_TAP_MS, _festEggGrado, document.getElementById('hero-grade-badge'));
      return;
    }

    /* 5 tap rapidi sulla Hero Card (o sull'icona meteo) */
    if (t.closest('#hero-card') || t.closest('#hero-meteo')) {
      if (t.closest('button,a,input,select,textarea,[onclick]')) return;
      _festTap('meteo', 5, _FEST_TAP_MS, _festEggMeteo, document.getElementById('hero-card'));
    }
  }, false);
}

/* ══════════════════════════════════════════════════════════════════════
   §64.1 · ACCESSORIO FESTIVO SULLA FOTO PROFILO (emoji nitida)
   Posizione {x,y,scale} salvata in `ct_ava_acc_pos`; x/y sono percentuali
   del diametro dell'avatar (-60..60), così non finisce mai a caso.
   ══════════════════════════════════════════════════════════════════════ */
var _AVA_ACC_KEY = 'ct_ava_acc_pos';
var _AVA_ACC_DEF = { x: 22, y: -24, scale: 1 };
var _AVA_ACC_EMOJI = {
  natale: '🎅',
  pasqua: '🐰',
  ferragosto: '🕶️',
  halloween: '🎃',
  san_giovanni_gualberto: '🌲',
  festa_albero: '🌲'
};
var _avaAccTmp = null;
var _avaDrag = null;

function _festAvaEmoji(st){
  var th = (st && st.theme) || '';
  return _AVA_ACC_EMOJI[th] || '';
}
function _festAvaPos(){
  var d = { x: _AVA_ACC_DEF.x, y: _AVA_ACC_DEF.y, scale: _AVA_ACC_DEF.scale };
  try {
    var raw = localStorage.getItem(_AVA_ACC_KEY);
    if (raw) {
      var o = JSON.parse(raw) || {};
      d.x = Math.max(-60, Math.min(60, Number(o.x) || 0));
      d.y = Math.max(-60, Math.min(60, Number(o.y) || 0));
      d.scale = Math.max(0.5, Math.min(2, Number(o.scale) || 1));
    }
  } catch(e){}
  return d;
}
function _festAvaApply(){
  var ava = document.getElementById('hero-user-ava');
  var CF = window.ctFestivita;
  if (!ava) return;
  var emoji = '';
  if (CF && CF.isEnabled()) { try { emoji = _festAvaEmoji(CF.getActive()); } catch(e){} }
  var el = ava.querySelector ? ava.querySelector('#hero-ava-acc') : null;
  if (!emoji) { if (el && el.parentNode) el.parentNode.removeChild(el); return; }
  if (!el) {
    el = document.createElement('span');
    el.id = 'hero-ava-acc';
    el.className = 'hero-ava-acc';
    el.setAttribute('aria-hidden', 'true');
    ava.appendChild(el);
  }
  var pos = _festAvaPos();
  var size = ava.offsetWidth || 46;
  el.textContent = emoji;
  el.style.fontSize = Math.round(size * 0.5) + 'px';
  el.style.transform = 'translate(-50%,-50%) translate('
    + Math.round(pos.x * size / 100) + 'px,' + Math.round(pos.y * size / 100) + 'px) scale(' + pos.scale + ')';
}

/* Mini-editor: trascinamento col dito + 3 slider */
function _festAvaEditorRender(){
  var prev = document.getElementById('ava-acc-preview');
  var em = document.getElementById('ava-acc-emoji');
  if (!prev || !em || !_avaAccTmp) return;
  var size = prev.offsetWidth || 200;
  em.style.fontSize = Math.round(size * 0.5 * _avaAccTmp.scale) + 'px';
  em.style.transform = 'translate(-50%,-50%) translate('
    + Math.round(_avaAccTmp.x * size / 100) + 'px,' + Math.round(_avaAccTmp.y * size / 100) + 'px)';
}
function _festAvaSyncSliders(){
  if (!_avaAccTmp) return;
  var xEl = document.getElementById('ava-acc-x');
  var yEl = document.getElementById('ava-acc-y');
  var sEl = document.getElementById('ava-acc-s');
  if (xEl) xEl.value = String(Math.round(_avaAccTmp.x));
  if (yEl) yEl.value = String(Math.round(_avaAccTmp.y));
  if (sEl) sEl.value = String(Math.round(_avaAccTmp.scale * 100));
}
function _festAvaEditorInput(){
  if (!_avaAccTmp) _avaAccTmp = _festAvaPos();
  var xEl = document.getElementById('ava-acc-x');
  var yEl = document.getElementById('ava-acc-y');
  var sEl = document.getElementById('ava-acc-s');
  if (xEl) _avaAccTmp.x = Math.max(-60, Math.min(60, Number(xEl.value) || 0));
  if (yEl) _avaAccTmp.y = Math.max(-60, Math.min(60, Number(yEl.value) || 0));
  if (sEl) _avaAccTmp.scale = Math.max(0.5, Math.min(2, (Number(sEl.value) || 100) / 100));
  _festAvaEditorRender();
}
function _festAvaDragStart(e){
  var prev = document.getElementById('ava-acc-preview');
  if (!prev) return;
  var r = prev.getBoundingClientRect();
  _avaDrag = { rect: r };
  try { if (prev.setPointerCapture && e.pointerId != null) prev.setPointerCapture(e.pointerId); } catch(err){}
  if (e.preventDefault) e.preventDefault();
  _festAvaDragMove(e);
}
function _festAvaDragMove(e){
  if (!_avaDrag || !_avaAccTmp) return;
  var r = _avaDrag.rect;
  var w = r.width || 1, h = r.height || 1;
  var x = Math.round((e.clientX - (r.left + w / 2)) / w * 100);
  var y = Math.round((e.clientY - (r.top + h / 2)) / h * 100);
  _avaAccTmp.x = Math.max(-60, Math.min(60, x));
  _avaAccTmp.y = Math.max(-60, Math.min(60, y));
  _festAvaSyncSliders();
  _festAvaEditorRender();
}
function _festAvaDragEnd(){ _avaDrag = null; }

function apriEditorAccessorio(){
  var CF = window.ctFestivita;
  var emoji = '🎅';
  try { var e2 = _festAvaEmoji(CF ? CF.getActive() : null); if (e2) emoji = e2; } catch(e){}
  var me = lsG('ct_me', null) || {};
  var avaUrl = String(me.ava || '');
  var prev = document.getElementById('ava-acc-preview');
  if (prev) {
    prev.innerHTML = avaUrl
      ? '<img src="' + avaUrl + '" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">'
      : '<span class="ava-acc-initial">' + ctEsc((String(me.nome || '').charAt(0) || '👤').toUpperCase()) + '</span>';
    var sp = document.createElement('span');
    sp.id = 'ava-acc-emoji';
    sp.className = 'hero-ava-acc ava-acc-big';
    sp.textContent = emoji;
    prev.appendChild(sp);
    if (!prev.__accBound && prev.addEventListener) {
      prev.__accBound = true;
      prev.addEventListener('pointerdown', _festAvaDragStart);
      window.addEventListener('pointermove', function(ev){ if (_avaDrag) _festAvaDragMove(ev); });
      window.addEventListener('pointerup', _festAvaDragEnd);
      window.addEventListener('pointercancel', _festAvaDragEnd);
    }
  }
  _avaAccTmp = _festAvaPos();
  _festAvaSyncSliders();
  _festAvaEditorRender();
  openM('m-ava-acc');
}
function _festAvaResetEditor(){
  _avaAccTmp = { x: _AVA_ACC_DEF.x, y: _AVA_ACC_DEF.y, scale: _AVA_ACC_DEF.scale };
  _festAvaSyncSliders();
  _festAvaEditorRender();
}
function _festAvaSalva(){
  if (!_avaAccTmp) _avaAccTmp = _festAvaPos();
  try { localStorage.setItem(_AVA_ACC_KEY, JSON.stringify(_avaAccTmp)); } catch(e){}
  try { haptic('success'); } catch(e){}
  _festAvaApply();
  closeM('m-ava-acc');
  toast('🎯 Posizione accessorio salvata', 'ok');
}
window.apriEditorAccessorio  = apriEditorAccessorio;
window._festAvaEditorInput   = _festAvaEditorInput;
window._festAvaResetEditor   = _festAvaResetEditor;
window._festAvaSalva         = _festAvaSalva;
window._festAvaApply         = _festAvaApply;

/* ── §61.4 · Toggle utente in Impostazioni ─────────────────────────── */
function setEffettiFestivi(on){
  var CF = window.ctFestivita;
  if (!CF) return;
  CF.setEnabled(!!on);
  try { haptic('light'); } catch (e) {}
  toast(on ? '✨ Effetti festivi attivati' : '⏸ Effetti festivi disattivati', 'ok');
}
function setEffettiFestiviUI(on){
  var el = document.getElementById('tog-festivi');
  if (el) el.checked = !!on;
}
window.setEffettiFestivi   = setEffettiFestivi;
window.setEffettiFestiviUI = setEffettiFestiviUI;
window._festAggiornaHero   = _festAggiornaHero;
window._festEggMeteo       = _festEggMeteo;
window._festEggGrado       = _festEggGrado;

(function _festBoot(){
  function start(){
    try { _festBindTaps(); } catch (e) {}
    try { if (window.ctFestivita) window.ctFestivita.apply(); } catch (e) {}
    try { setEffettiFestiviUI(window.ctFestivita ? window.ctFestivita.isEnabled() : true); } catch (e) {}
    try { _festNewYear(); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else setTimeout(start, 60);
})();

// -- fine app.js --
