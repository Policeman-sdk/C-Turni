/* ══════════════════════════════════════════════════════════════════════
   C-Turni · superadmin.js — CONSOLE SUPERADMIN (UID-LOCKED, LAZY-LOADED)
   ----------------------------------------------------------------------
   Caricata SOLO da app.js alla prima apertura, e SOLO per l'UID Firebase
   autorizzato. Stile iOS 27 (Inset Grouped + pillole orizzontali), pensata
   per il telefono: nessuna tabella larga, solo card compatte e azioni rapide.
   Nessuna dipendenza esterna: usa i primitivi Firestore esposti da
   firebase-manager.js (window._fb*) già usati da app.js.
   Le scritture sono protette da firestore.rules (§54, isSuperAdmin()).
   ══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var SA_UID = '37YGzwsnLMRbsNEhi5sgzVP5Ixx1';

  /* ── Stato locale della Console ───────────────────────────────────── */
  var S = {
    booted: false,
    section: 'home',
    loading: false,
    users: [],
    reparti: [],
    membri: {},          // { rep: [membri] }
    turni: {},           // { rep: [turni] }
    turniLoaded: {},     // { rep: true }
    push: [],
    log: [],
    reset: [],           // §56 — richieste_reset (coda password)
    resetPending: 0,
    segnalazioni: [],    // §64 — segnalazioni bug/consigli
    segPending: 0,
    segFilter: 'aperta',
    cfg: null,
    // filtri
    uQuery: '',
    uFilter: 'all',
    openUser: '',
    editUser: '',
    inspectUser: '',
    repSel: '',
    repForm: false,
    tRep: '',
    tMese: '',
    tPersona: '',
    tEdit: '',
    tForm: false,
    covRep: '',
    covMese: '',
    pushDest: '',
    pushRep: '',
    pushUid: '',
    pushFilter: 'all',
    remote: { bannerTesto: '', bannerTipo: 'info', bannerAttivo: false,
              manutenzione: false, manutenzioneMsg: '' }
  };

  /* ── Utility di base ──────────────────────────────────────────────── */
  function esc(v) {
    if (typeof window.ctEsc === 'function') return window.ctEsc(v);
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function toast(msg, tipo) {
    try { if (typeof window.toast === 'function') window.toast(msg, tipo || 'ok'); } catch (e) {}
  }
  function haptic(kind) {
    try { if (typeof window.haptic === 'function') window.haptic(kind || 'light'); } catch (e) {}
  }
  function confirmIos(msg, opts) {
    if (typeof window.ctConfirm === 'function') return window.ctConfirm(msg, opts || {});
    return Promise.resolve(window.confirm(msg));
  }
  function byId(id) { return document.getElementById(id); }
  function val(id) { var el = byId(id); return el ? String(el.value == null ? '' : el.value) : ''; }
  function num(id, def) { var v = parseFloat(val(id).replace(',', '.')); return isNaN(v) ? (def || 0) : v; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function thisMonth() { return todayIso().slice(0, 7); }
  function monthLabel(pfx) {
    var p = String(pfx || '').split('-');
    var mn = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio',
              'Agosto','Settembre','Ottobre','Novembre','Dicembre'];
    return (mn[parseInt(p[1], 10) - 1] || p[1]) + ' ' + p[0];
  }
  function isoDate(v) {
    var s = String(v == null ? '' : v).trim();
    if (!s) return '';
    if (/^\d{4}-\d{1,2}-\d{1,2}/.test(s)) {
      var p = s.slice(0, 10).split('-');
      return p[0] + '-' + pad2(parseInt(p[1], 10)) + '-' + pad2(parseInt(p[2], 10));
    }
    var m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/.exec(s);
    if (m) {
      var y = m[3].length === 2 ? ('20' + m[3]) : m[3];
      return y + '-' + pad2(parseInt(m[2], 10)) + '-' + pad2(parseInt(m[1], 10));
    }
    return '';
  }
  function minLabel(min) {
    var n = Math.max(0, Math.round(Number(min) || 0));
    var h = Math.floor(n / 60), m = n % 60;
    return h + 'h ' + pad2(m) + 'm';
  }

  /* ── Primitivi Firestore (esposti da firebase-manager.js) ─────────── */
  function fbReady() {
    return !!(window._fbDb && window._fbDoc && window._fbCollection &&
              window._fbGetDoc && window._fbGetDocs && window._fbSetDoc && window._fbDeleteDoc);
  }
  function segOf(args) { return [window._fbDb].concat(Array.prototype.slice.call(args)); }
  function docRef() { return window._fbDoc.apply(null, segOf(arguments)); }
  function colRef() { return window._fbCollection.apply(null, segOf(arguments)); }

  function listColl() {
    var ref = colRef.apply(null, arguments);
    return window._fbGetDocs(ref).then(function (snap) {
      var out = [];
      snap.forEach(function (d) {
        var v = d.data() || {};
        v.__id = d.id;
        out.push(v);
      });
      return out;
    });
  }
  function getOne() {
    var ref = docRef.apply(null, arguments);
    return window._fbGetDoc(ref).then(function (snap) {
      if (!snap || typeof snap.exists !== 'function' || !snap.exists()) return null;
      var v = snap.data() || {};
      v.__id = snap.id;
      return v;
    });
  }
  function saveOne(data, merge) {
    var args = Array.prototype.slice.call(arguments, 2);
    var ref = docRef.apply(null, args);
    return merge
      ? window._fbSetDoc(ref, data, { merge: true })
      : window._fbSetDoc(ref, data);
  }
  function deleteOne() {
    var ref = docRef.apply(null, arguments);
    return window._fbDeleteDoc(ref);
  }

  /* ── Dominio C-Turni (allineato a app.js) ─────────────────────────── */
  var TIPI_LAVORATIVI = ['M','ML','P','PL','N','S','OBBM','OBBP','CM','CML','CP','CPL'];
  var TIPO_CANON = {
    M:'mattina', ML:'ml', P:'pomeriggio', PL:'pl', N:'notte', S:'sera',
    OBBM:'obbm', OBBP:'obbp', CM:'cm', CML:'cml', CP:'cp', CPL:'cpl',
    R:'riposo', RR:'recupero', L:'ferie', LICSTU:'licenza', PSTUDIO:'studio',
    '937':'937', '104':'104', LS:'ls', FEST:'fest', CORSO:'corso',
    ESAME:'esame', 'RECUPERO ORE':'licenza'
  };
  var ORARI_PRESET = {
    M:['06:00','14:00'], ML:['06:00','16:00'], P:['14:00','22:00'], PL:['12:00','22:00'],
    N:['22:00','06:00'], S:['20:00','02:00'], OBBM:['07:00','13:00'], OBBP:['13:00','19:00'],
    CM:['07:00','13:00'], CML:['08:00','14:00'], CP:['13:00','19:00'], CPL:['14:00','20:00']
  };
  var STOP_FISSI = {
    '01-01': 'Capodanno', '01-06': 'Epifania', '04-25': 'Liberazione',
    '05-01': 'Festa del Lavoro', '06-02': 'Festa della Repubblica',
    '08-15': 'Ferragosto', '11-01': 'Ognissanti', '12-08': 'Immacolata',
    '12-25': 'Natale', '12-26': 'S. Stefano'
  };

  function codTurno(t) { return String((t && (t.codice || t.tipo)) || '').trim().toUpperCase(); }
  function isLavorativo(t) {
    if (!t) return false;
    if (t.lavorativo === true) return true;
    if (TIPI_LAVORATIVI.indexOf(codTurno(t)) !== -1) return true;
    var tp = String(t.tipo || '').toLowerCase();
    return ['mattina','ml','pomeriggio','pl','notte','sera','obbm','obbp',
            'cm','cml','cp','cpl'].indexOf(tp) !== -1;
  }
  function nomeUtente(u) {
    if (!u) return '—';
    var n = String(u.cognome || '').trim();
    var m = String(u.nome || '').trim();
    var full = (n + ' ' + m).trim();
    return full || String(u.nickname || '').trim() || String(u.email || '').trim() || String(u.uid || u.__id || '—');
  }
  function userById(uid) {
    var id = String(uid || '');
    for (var i = 0; i < S.users.length; i++) {
      var u = S.users[i];
      if (String(u.uid || u.__id) === id || String(u.__id) === id) return u;
    }
    return null;
  }
  function repIdOf(u) {
    var r = String((u && u.reparto) || '');
    return r ? r.toLowerCase().replace(/\s+/g, '_') : '';
  }
  function allReparti() {
    var map = {};
    S.reparti.forEach(function (r) { map[String(r.__id)] = { id: String(r.__id), doc: r }; });
    S.users.forEach(function (u) {
      var r = repIdOf(u);
      if (!r || r.indexOf('privato_') === 0) return;
      if (!map[r]) map[r] = { id: r, doc: null };
    });
    return Object.keys(map).sort().map(function (k) { return map[k]; });
  }
  function statoBadge(stato) {
    var s = String(stato || '').toLowerCase();
    if (s === 'approved') return '<span class="sa-bdg ok">✓ Approvato</span>';
    if (s === 'pending' || s === 'pending_com') return '<span class="sa-bdg warn">⏳ In attesa</span>';
    if (s === 'sospeso') return '<span class="sa-bdg err">⏸ Sospeso</span>';
    if (s === 'rejected') return '<span class="sa-bdg err">✕ Rifiutato</span>';
    return '<span class="sa-bdg">' + esc(s || 'n/d') + '</span>';
  }

  /* ── Festività: fisse + Pasqua / Lunedì dell'Angelo ──────────────── */
  function easterDate(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100;
    var d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31);
    var day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }
  function festiviAnno(y) {
    var out = {};
    Object.keys(STOP_FISSI).forEach(function (k) { out[y + '-' + k] = STOP_FISSI[k]; });
    var e = easterDate(y);
    out[e.getFullYear() + '-' + pad2(e.getMonth() + 1) + '-' + pad2(e.getDate())] = 'Pasqua';
    var lun = new Date(e.getTime() + 86400000);
    out[lun.getFullYear() + '-' + pad2(lun.getMonth() + 1) + '-' + pad2(lun.getDate())] = "Lunedì dell'Angelo";
    return out;
  }

  /* ── Salvadanaio straordinari (stessa semantica di app.js) ───────── */
  function salvCalc(arr) {
    var tutti = Array.isArray(arr) ? arr : [];
    var minRecupero = 0, minConsumati = 0, minLavorate = 0;
    tutti.forEach(function (v) {
      if (!v) return;
      if (v.kind === 'chiusura') minRecupero += Number(v.minRecupero) || 0;
      else if (v.kind === 'consumo') minConsumati += Number(v.min) || 0;
      else if (v.data) minLavorate += (Number(v.ore) || 0) * 60 + (Number(v.min) || 0);
    });
    var saldo = minRecupero - minConsumati;
    return { minLavorate: minLavorate, minRecupero: minRecupero,
             minConsumati: minConsumati, minSaldo: saldo };
  }

  /* ── Audit log (log_comando) — ogni azione della Console ─────────── */
  function logAction(azione, dettaglio) {
    if (!fbReady()) return Promise.resolve();
    var id = 'sa_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    return saveOne({
      ts: new Date().toISOString(), uid: SA_UID,
      azione: String(azione || ''), dettaglio: String(dettaglio || '')
    }, false, 'log_comando', id).catch(function () {});
  }

  /* ── Caricamento dati (Firestore, sola lettura massiva) ──────────── */
  function loadTurni(rep) {
    if (!rep) return Promise.resolve([]);
    return listColl('reparti', rep, 'turni').then(function (l) {
      S.turni[rep] = l || []; S.turniLoaded[rep] = true; return S.turni[rep];
    }).catch(function (e) {
      console.warn('[SA] turni ' + rep, e); S.turni[rep] = []; return [];
    });
  }
  function loadTurniAll() {
    var reps = allReparti().map(function (r) { return r.id; });
    return Promise.all(reps.map(function (rep) { return loadTurni(rep); }));
  }
  function loadMembri(rep) {
    if (!rep) return Promise.resolve([]);
    return listColl('reparti', rep, 'utenti').then(function (l) {
      S.membri[rep] = l || []; return S.membri[rep];
    }).catch(function () { S.membri[rep] = []; return []; });
  }
  function loadPush() {
    return listColl('notifiche_push').then(function (l) {
      l.sort(function (a, b) {
        return String(b.scheduleAt || b.creatoIl || '').localeCompare(String(a.scheduleAt || a.creatoIl || ''));
      });
      S.push = l;
      return l;
    }).catch(function () { S.push = []; return []; });
  }
  function loadLog() {
    return listColl('log_comando').then(function (l) {
      l.sort(function (a, b) { return String(b.ts || '').localeCompare(String(a.ts || '')); });
      S.log = l;
      return l;
    }).catch(function () { S.log = []; return []; });
  }
  /* §56 — richieste di reset password: pending in cima, poi lo storico */
  function loadReset() {
    return listColl('richieste_reset').then(function (l) {
      l.sort(function (a, b) {
        var pa = String(a.stato || '') === 'pending' ? 0 : 1;
        var pb = String(b.stato || '') === 'pending' ? 0 : 1;
        if (pa !== pb) return pa - pb;
        return String(b.ts || '').localeCompare(String(a.ts || ''));
      });
      S.reset = l;
      S.resetPending = l.filter(function (x) { return String(x.stato || '') === 'pending'; }).length;
      if (typeof window._saResetBadge === 'function') {
        try { window._saResetBadge(S.resetPending); } catch (e) {}
      }
      return l;
    }).catch(function () { S.reset = []; S.resetPending = 0; return []; });
  }
  /* §64 — segnalazioni bug/consigli */
  function loadSegnalazioni() {
    return listColl('segnalazioni').then(function (l) {
      l.sort(function (a, b) {
        var pa = String(a.stato || '') === 'aperta' ? 0 : 1;
        var pb = String(b.stato || '') === 'aperta' ? 0 : 1;
        if (pa !== pb) return pa - pb;
        return String(b.ts || b.creadoIl || '').localeCompare(String(a.ts || ''));
      });
      S.segnalazioni = l;
      S.segPending = l.filter(function (x) { return String(x.stato || '') === 'aperta'; }).length;
      return l;
    }).catch(function () { S.segnalazioni = []; S.segPending = 0; return []; });
  }
  function loadCfg() {
    return getOne('config', 'app').then(function (cfg) {
      S.cfg = cfg;
      S.remote = {
        bannerTesto: String((cfg && cfg.bannerTesto) || ''),
        bannerTipo: String((cfg && cfg.bannerTipo) || 'info'),
        bannerAttivo: !!(cfg && cfg.bannerAttivo === true),
        manutenzione: !!(cfg && cfg.manutenzione === true),
        manutenzioneMsg: String((cfg && cfg.manutenzioneMsg) || '')
      };
      return cfg;
    }).catch(function () { return null; });
  }
  function loadCore() {
    if (!fbReady()) { toast('Firebase non disponibile', 'err'); return Promise.resolve(); }
    S.loading = true; render();
    return Promise.all([
      listColl('utenti').then(function (l) { S.users = l || []; })
        .catch(function (e) { console.warn('[SA] utenti', e); }),
      listColl('reparti').then(function (l) { S.reparti = l || []; })
        .catch(function (e) { console.warn('[SA] reparti', e); })
    ]).then(loadTurniAll).then(loadPush).then(loadLog).then(loadReset).then(loadSegnalazioni).then(loadCfg)
      .catch(function (e) { console.warn('[SA] load', e); })
      .then(function () { S.loading = false; render(); });
  }

  /* ── Router interno (pillole orizzontali) ────────────────────────── */
  var SECTIONS = [
    { id: 'home',    ico: '🏠', tit: 'Panoramica' },
    { id: 'users',   ico: '👥', tit: 'Utenti' },
    { id: 'reparti', ico: '🏛️', tit: 'Reparti' },
    { id: 'turni',   ico: '📅', tit: 'Turni' },
    { id: 'push',    ico: '🔔', tit: 'Notifiche' },
    { id: 'reset',   ico: '🔑', tit: 'Reset pwd' },
    { id: 'segnalazioni', ico: '🐛', tit: 'Segnalazioni' },
    { id: 'remote',  ico: '🎛️', tit: 'Telecomando' },
    { id: 'diag',    ico: '🔧', tit: 'Diagnostica' }
  ];
  function navHtml() {
    return SECTIONS.map(function (s) {
      var extra = '';
      if (s.id === 'segnalazioni' && S.segPending > 0) extra = ' (' + S.segPending + ')';
      if (s.id === 'reset' && S.resetPending > 0) extra = ' (' + S.resetPending + ')';
      return '<button type="button" role="tab" class="sa-pill' + (S.section === s.id ? ' on' : '') + '"'
        + ' data-sa-tab="' + s.id + '" aria-selected="' + (S.section === s.id ? 'true' : 'false') + '"'
        + ' title="' + esc(s.tit) + '">' + s.ico + ' ' + s.tit + extra + '</button>';
    }).join('');
  }
  function sectionHtml() {
    try {
      if (S.section === 'users')   return viewUsers();
      if (S.section === 'reparti') return viewReparti();
      if (S.section === 'turni')   return viewTurni();
      if (S.section === 'push')    return viewPush();
      if (S.section === 'reset')   return viewReset();
      if (S.section === 'segnalazioni') return viewSegnalazioni();
      if (S.section === 'remote')  return viewRemote();
      if (S.section === 'diag')    return viewDiag();
      return viewHome();
    } catch (e) {
      console.error('[SA] render', e);
      return '<div class="sa-group"><div class="sa-empty">Errore di visualizzazione: '
        + esc(e && e.message ? e.message : e) + '</div></div>';
    }
  }

  /* ── Spinner di sezione (feedback immediato al tap) ──────────────── */
  function showSpinner(label) {
    var host = byId('sa-content');
    if (!host) return;
    host.innerHTML = '<div class="sa-group"><div class="sa-loading">'
      + '<span class="sa-spin" aria-hidden="true"></span>'
      + '<span>' + esc(label || 'Caricamento…') + '</span></div></div>';
  }
  function markActiveTab(id) {
    var nav = byId('sa-nav');
    if (!nav) return;
    if (nav.setAttribute) nav.setAttribute('role', 'tablist');
    var nodes = nav.querySelectorAll ? nav.querySelectorAll('[data-sa-tab]') : [];
    for (var i = 0; i < nodes.length; i++) {
      var b = nodes[i];
      var on = b.getAttribute('data-sa-tab') === id;
      if (b.classList) { if (on) b.classList.add('on'); else b.classList.remove('on'); }
      if (b.setAttribute) b.setAttribute('aria-selected', on ? 'true' : 'false');
    }
  }
  /* Riporta la pagina in cima: senza questo, cambiando sezione su una pagina
     già scrollata si restava a metà del nuovo contenuto (sembrava "morto"). */
  function scrollTopSa() {
    try {
      var cont = document.querySelector('.cont');
      if (cont && 'scrollTop' in cont) cont.scrollTop = 0;
      if (window.scrollTo) window.scrollTo(0, 0);
    } catch (e) {}
  }

  function render() {
    var nav = byId('sa-nav');
    if (nav) {
      nav.innerHTML = navHtml();
      if (nav.setAttribute) nav.setAttribute('role', 'tablist');
    }
    var host = byId('sa-content');
    if (!host) return;
    if (S.loading && !S.users.length) {
      host.innerHTML = '<div class="sa-group"><div class="sa-empty">⏳ Caricamento dati Firebase…</div></div>';
      return;
    }
    host.innerHTML = sectionHtml();
  }

  /* Router di sezione: pillola attiva subito, spinner, load async, render.
     Qualunque errore viene catturato e mostrato con toast (mai pagina morta). */
  function go(sec) {
    var target = String(sec || 'home');
    S.section = target;
    S.tEdit = ''; S.tForm = false; S.repForm = false; S.bkEdit = '';
    haptic('light');
    try { markActiveTab(target); } catch (e) {}
    try { scrollTopSa(); } catch (e) {}
    try { showSpinner('Apertura ' + (sectionTitle(target)) + '…'); } catch (e) {}

    var jobs = [];
    try {
      if (target === 'push') jobs.push(loadPush());
      else if (target === 'diag') jobs.push(loadLog());
      else if (target === 'reset') jobs.push(loadReset());
      else if (target === 'segnalazioni') jobs.push(loadSegnalazioni());
      else if (target === 'remote') jobs.push(loadCfg());
      else if (target === 'turni' && S.tRep) {
        jobs.push(loadTurni(S.tRep));
        jobs.push(loadPersone(S.tRep));
      }
    } catch (e) { console.warn('[SA] go load', e); }

    Promise.all(jobs).catch(function (e) { console.warn('[SA] go', e); })
      .then(function () {
        if (S.section !== target) return;      // tap più recente ha vinto
        try { render(); }
        catch (e) {
          console.error('[SA] render', e);
          toast('Errore sezione: ' + (e && e.message ? e.message : e), 'err');
        }
      });
  }
  function sectionTitle(id) {
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === id) return SECTIONS[i].tit;
    return 'Panoramica';
  }
  function open() {
    if (!fbReady()) { toast('Firebase non disponibile', 'err'); return; }
    bindDelegation();
    S.booted = true;
    if (!S.users.length && !S.loading) {
      loadCore();
    } else {
      render();
      /* §56 — aggiorna sempre il badge/alert delle richieste di reset */
      loadReset().then(function () {
        if (S.section === 'home' || S.section === 'reset') render();
      });
    }
    logAction('Apertura Console Superadmin', 'UID ' + SA_UID);
  }

  /* ══════════════════════════════════════════════════════════════════
     DELEGAZIONE EVENTI (fase di CATTURA sul document)
     ------------------------------------------------------------------
     Perché: gli handler inline degli elementi rigenerati via innerHTML non
     sono affidabili (e possono essere intercettati da layer sovrapposti).
     Un solo listener in capture su document, limitato a #subpag-superadmin:
       · [data-sa-tab]  → cambio sezione (pillole)
       · [data-sa-act]  → azione con data-a1/a2/a3
       · onclick="CTSsuperadmin.f(...)" (fallback legacy) → azione
       · onchange / oninput="CTSsuperadmin.f(this.value)" → azione
     Ogni chiamata è protetta da try/catch + toast: la pagina non muore mai.
     ══════════════════════════════════════════════════════════════════ */
  var _delegated = false;

  function bindDelegation() {
    if (_delegated) return;
    if (!document || !document.addEventListener) return;
    _delegated = true;
    document.addEventListener('click', _onClickCapture, true);
    document.addEventListener('change', _onValueCapture, true);
    document.addEventListener('input', _onValueCapture, true);
  }
  function _saRoot() { return byId('subpag-superadmin'); }
  function _saInside(el) {
    var root = _saRoot();
    if (!root || !el) return false;
    if (!root.contains) return false;
    return root.contains(el);
  }
  function _closest(el, sel) {
    if (!el) return null;
    if (el.closest) return el.closest(sel);
    var node = el;
    while (node && node !== document) {
      if (node.matches && node.matches(sel)) return node;
      node = node.parentNode;
    }
    return null;
  }
  function _onClickCapture(e) {
    try {
      var t = e.target;
      if (!t || !_saInside(t)) return;

      /* 1 · pillole di navigazione */
      var tab = _closest(t, '[data-sa-tab]');
      if (tab) {
        if (e.preventDefault) e.preventDefault();
        if (e.stopPropagation) e.stopPropagation();
        go(tab.getAttribute('data-sa-tab'));
        return;
      }
      /* 2 · azioni esplicite con data-sa-act */
      var actEl = _closest(t, '[data-sa-act]');
      if (actEl) {
        if (e.preventDefault) e.preventDefault();
        if (e.stopPropagation) e.stopPropagation();
        _runAction(actEl.getAttribute('data-sa-act'),
          [actEl.getAttribute('data-a1') || '',
           actEl.getAttribute('data-a2') || '',
           actEl.getAttribute('data-a3') || '']);
        return;
      }
      /* 3 · fallback: onclick="CTSsuperadmin.f(...)" già presente nell'HTML */
      var inline = _closest(t, '[onclick]');
      if (inline) {
        var call = _parseCall(inline.getAttribute('onclick'));
        if (call) {
          if (e.preventDefault) e.preventDefault();
          if (e.stopPropagation) e.stopPropagation();
          _runAction(call.name, call.args);
        }
      }
    } catch (err) {
      console.error('[SA] click', err);
    }
  }
  function _onValueCapture(e) {
    try {
      var t = e.target;
      if (!t || !_saInside(t)) return;
      var code = t.getAttribute ? (t.getAttribute('onchange') || t.getAttribute('oninput')) : '';
      if (!code) return;
      var call = _parseCall(code);
      if (!call) return;
      if (e.stopPropagation) e.stopPropagation();
      var args = call.args.map(function (a) {
        return a === 'this.value' ? String(t.value == null ? '' : t.value) : a;
      });
      _runAction(call.name, args);
    } catch (err) {
      console.error('[SA] change', err);
    }
  }
  /* "CTSsuperadmin.setStato('uid','approved')" → { name, args } */
  function _parseCall(code) {
    var s = String(code == null ? '' : code).trim();
    var m = /^(?:window\.)?(?:cts?superadmin|cts|sa)\s*\.\s*([A-Za-z0-9_]+)\s*\(([\s\S]*)\)\s*;?$/i.exec(s);
    if (!m) return null;
    return { name: m[1], args: _parseArgs(m[2]) };
  }
  function _parseArgs(raw) {
    var s = String(raw == null ? '' : raw).trim();
    var out = [], cur = '', q = null, hadToken = false;
    if (!s) return out;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (q) {
        if (ch === '\\') { cur += s.charAt(++i); continue; }
        if (ch === q) { q = null; continue; }
        cur += ch;
        continue;
      }
      if (ch === '"' || ch === "'") { q = ch; hadToken = true; continue; }
      if (ch === ',') { out.push(cur.trim()); cur = ''; hadToken = false; continue; }
      cur += ch;
    }
    if (cur.trim() !== '' || hadToken) out.push(cur.trim());
    return out;
  }
  function _runAction(name, args) {
    if (!name) return;
    var api = window.CTSuperadmin || {};
    var fn = api[name];
    if (typeof fn !== 'function') {
      console.warn('[SA] azione non disponibile: ' + name);
      toast('Azione non disponibile: ' + name, 'err');
      return;
    }
    try {
      fn.apply(api, args || []);
    } catch (err) {
      console.error('[SA] ' + name, err);
      toast('Errore: ' + (err && err.message ? err.message : err), 'err');
    }
  }

  /* ══════════════════════════════════════════════════════════════════
     1 · PANORAMICA + COPERTURA FESTIVI
     ══════════════════════════════════════════════════════════════════ */
  function statCard(n, label) {
    return '<div class="sa-stat"><div class="sa-stat-n">' + esc(n) + '</div>'
      + '<div class="sa-stat-l">' + esc(label) + '</div></div>';
  }
  function mesiDisponibili() {
    var set = {}; set[thisMonth()] = 1;
    Object.keys(S.turni).forEach(function (rep) {
      (S.turni[rep] || []).forEach(function (t) {
        var m = isoDate(t.data).slice(0, 7);
        if (m && /^\d{4}-\d{2}$/.test(m)) set[m] = 1;
      });
    });
    return Object.keys(set).sort().reverse();
  }
  function coperturaGiorni(rep, mese) {
    var out = [];
    if (!rep || !/^\d{4}-\d{2}$/.test(mese || '')) return out;
    var y = parseInt(mese.slice(0, 4), 10);
    var m = parseInt(mese.slice(5, 7), 10);
    var giorni = new Date(y, m, 0).getDate();
    var fest = festiviAnno(y);
    var turni = S.turni[rep] || [];
    for (var d = 1; d <= giorni; d++) {
      var iso = y + '-' + pad2(m) + '-' + pad2(d);
      var nome = fest[iso] || '';
      if (!nome) {
        var dt = new Date(y, m - 1, d);
        if (dt.getDay() === 0) nome = 'Domenica';
      }
      if (!nome) continue;
      var n = turni.filter(function (t) {
        return isoDate(t.data) === iso && isLavorativo(t);
      }).length;
      out.push({ iso: iso, nome: nome, n: n });
    }
    return out;
  }
  function covBadge(n) {
    if (n >= 2) return '<span class="sa-bdg ok">✓ Coperto</span>';
    if (n === 1) return '<span class="sa-bdg warn">⚠ Sotto fabbisogno</span>';
    return '<span class="sa-bdg err">✕ Scoperto</span>';
  }
  function coverageHtml() {
    var reps = allReparti().map(function (r) { return r.id; });
    if (!S.covRep || reps.indexOf(S.covRep) === -1) S.covRep = reps[0] || '';
    var mesi = mesiDisponibili();
    if (!S.covMese || mesi.indexOf(S.covMese) === -1) S.covMese = mesi[0] || thisMonth();
    var h = '<div class="sa-group-title">Copertura domeniche &amp; festivi</div><div class="sa-group">';
    if (!reps.length) return h + '<div class="sa-empty">Nessun reparto disponibile.</div></div>';
    h += '<div class="sa-line2">'
      + '<div class="sa-field"><label class="sa-lbl">Reparto</label>'
      + '<select class="sa-sel" onchange="CTSsuperadmin.setCovRep(this.value)">'
      + reps.map(function (r) {
          return '<option value="' + esc(r) + '"' + (r === S.covRep ? ' selected' : '') + '>'
            + esc(r) + '</option>';
        }).join('')
      + '</select></div>'
      + '<div class="sa-field"><label class="sa-lbl">Mese</label>'
      + '<select class="sa-sel" onchange="CTSsuperadmin.setCovMese(this.value)">'
      + mesi.map(function (m) {
          return '<option value="' + esc(m) + '"' + (m === S.covMese ? ' selected' : '') + '>'
            + esc(monthLabel(m)) + '</option>';
        }).join('')
      + '</select></div></div>';
    var list = coperturaGiorni(S.covRep, S.covMese);
    if (!list.length) {
      return h + '<div class="sa-empty">Nessuna domenica o festività nel mese scelto.</div></div>';
    }
    var coperti = list.filter(function (x) { return x.n >= 2; }).length;
    var scoperti = list.filter(function (x) { return x.n === 0; }).length;
    h += '<div class="sa-sub" style="margin-bottom:8px">' + list.length + ' ricorrenze · '
      + coperti + ' coperte · ' + scoperti + ' scoperte</div>';
    h += list.map(function (x) {
      return '<div class="sa-row"><div class="sa-ico">' + (x.n === 0 ? '🚨' : '📅') + '</div>'
        + '<div class="sa-row-main"><div class="sa-row-t">' + esc(x.nome) + '</div>'
        + '<div class="sa-row-s">' + esc(x.iso.split('-').reverse().join('/')) + ' · '
        + x.n + ' in servizio</div></div>' + covBadge(x.n) + '</div>';
    }).join('');
    h += '<div class="sa-note">Regola Console: ≥ 2 operatori in servizio = <strong>Coperto</strong>, '
      + '1 = <strong>Sotto fabbisogno</strong>, 0 = <strong>Scoperto</strong>. Festività fisse, '
      + "Pasqua e Lunedì dell'Angelo calcolati automaticamente.</div></div>";
    return h;
  }
  function setCovRep(v) { S.covRep = String(v || ''); render(); }
  function setCovMese(v) { S.covMese = String(v || ''); render(); }

  function viewHome() {
    var pending = S.users.filter(function (u) {
      var s = String(u.stato || '');
      return s === 'pending' || s === 'pending_com';
    }).length;
    var totTurni = 0, oggi = todayIso(), turniOggi = 0;
    Object.keys(S.turni).forEach(function (rep) {
      (S.turni[rep] || []).forEach(function (t) {
        totTurni++;
        if (isoDate(t.data) === oggi) turniOggi++;
      });
    });
    var h = '<div class="sa-group">'
      + '<div class="sa-h">🏠 Panoramica</div>'
      + '<div class="sa-sub">Stato globale Firebase in tempo reale.</div>'
      + '<div class="sa-stats" style="margin-top:10px">'
      + statCard(S.users.length, 'Utenti')
      + statCard(allReparti().length, 'Reparti')
      + statCard(pending, 'In attesa')
      + statCard(totTurni, 'Turni')
      + statCard(turniOggi, 'Turni oggi')
      + '</div>'
      + '<div class="sa-actions">'
      + '<button type="button" class="sa-btn" onclick="CTSsuperadmin.refresh()">⟳ Aggiorna dati</button>'
      + '</div></div>';
    /* §56 — alert in cima alla Panoramica se ci sono richieste di reset */
    if (S.resetPending > 0) {
      h += '<div class="sa-alert">'
        + '<div class="sa-alert-ico">🔑</div>'
        + '<div class="sa-alert-main">'
        + '<div class="sa-alert-t">' + S.resetPending + ' richiesta/e di reset password</div>'
        + '<div class="sa-alert-s">Approva l\'invio dell\'email di reset dalla sezione dedicata.</div>'
        + '</div>'
        + '<button type="button" class="sa-btn sm pri" onclick="CTSsuperadmin.go(\'reset\')">Apri</button>'
        + '</div>';
    }
    /* §64 — alert segnalazioni bug/consigli aperte */
    if (S.segPending > 0) {
      h += '<div class="sa-alert">'
        + '<div class="sa-alert-ico">🐛</div>'
        + '<div class="sa-alert-main">'
        + '<div class="sa-alert-t">' + S.segPending + ' segnalazione/i aperte</div>'
        + '<div class="sa-alert-s">Bug o consigli inviati dagli utenti.</div>'
        + '</div>'
        + '<button type="button" class="sa-btn sm pri" onclick="CTSsuperadmin.go(\'segnalazioni\')">Apri</button>'
        + '</div>';
    }
    var recenti = S.users.slice().sort(function (a, b) {
      return String(b.registratoIl || b.creatoIl || '')
        .localeCompare(String(a.registratoIl || a.creatoIl || ''));
    }).slice(0, 5);
    h += '<div class="sa-group-title">Ultimi 5 iscritti</div><div class="sa-group">';
    h += recenti.length ? recenti.map(function (u) {
      var data = String(u.registratoIl || u.creatoIl || '').slice(0, 10);
      return '<div class="sa-row"><div class="sa-ico">👤</div>'
        + '<div class="sa-row-main"><div class="sa-row-t">' + esc(nomeUtente(u)) + '</div>'
        + '<div class="sa-row-s">' + esc(repIdOf(u) || '—') + (data ? ' · ' + esc(data) : '')
        + '</div></div>' + statoBadge(u.stato) + '</div>';
    }).join('') : '<div class="sa-empty">Nessun utente registrato.</div>';
    h += '</div>';
    h += coverageHtml();
    return h;
  }

  /* ══════════════════════════════════════════════════════════════════
     2 · UTENTI & SALDI GUIDATI
     ══════════════════════════════════════════════════════════════════ */
  var U_CHIPS = [
    { id: 'all', label: 'Tutti' },
    { id: 'approved', label: 'Approvati' },
    { id: 'pending', label: 'In attesa' },
    { id: 'rejected', label: 'Rifiutati' },
    { id: 'sospeso', label: 'Sospesi' }
  ];
  function filteredUsers() {
    var q = String(S.uQuery || '').toLowerCase().trim();
    return S.users.filter(function (u) {
      var st = String(u.stato || '').toLowerCase();
      if (S.uFilter === 'pending') {
        if (st !== 'pending' && st !== 'pending_com') return false;
      } else if (S.uFilter !== 'all') {
        if (st !== S.uFilter) return false;
      }
      if (!q) return true;
      var hay = (nomeUtente(u) + ' ' + String(u.email || '') + ' ' + repIdOf(u)).toLowerCase();
      return hay.indexOf(q) !== -1;
    }).sort(function (a, b) { return nomeUtente(a).localeCompare(nomeUtente(b)); });
  }
  function avatarHtml(u) {
    var ava = String((u && u.ava) || '');
    if (/^https?:/i.test(ava)) {
      return '<div class="sa-ico" style="padding:0;overflow:hidden">'
        + '<img src="' + esc(ava) + '" alt="" style="width:100%;height:100%;object-fit:cover"></div>';
    }
    return '<div class="sa-ico">👤</div>';
  }
  function userRow(u) {
    var uid = String(u.uid || u.__id);
    var open = S.openUser === uid;
    var h = '<div class="sa-row" style="cursor:pointer" onclick="CTSsuperadmin.toggleUser(\'' + esc(uid) + '\')">'
      + avatarHtml(u)
      + '<div class="sa-row-main"><div class="sa-row-t">' + esc(nomeUtente(u)) + '</div>'
      + '<div class="sa-row-s">' + esc(String(u.email || '—')) + ' · ' + esc(repIdOf(u) || 'privato')
      + ' · ' + esc(String(u.ruolo || 'addetto')) + '</div></div>'
      + statoBadge(u.stato)
      + '<div style="font-size:15px;opacity:.5">' + (open ? '⌃' : '⌄') + '</div></div>';
    if (open) h += userPanel(u);
    return h;
  }
  function viewUsers() {
    var h = '<div class="sa-group">'
      + '<div class="sa-h">👥 Utenti &amp; Saldi</div>'
      + '<div class="sa-sub">' + S.users.length + ' profili · '
      + S.users.filter(function (u) {
          var s = String(u.stato || '');
          return s === 'pending' || s === 'pending_com';
        }).length + ' in attesa di approvazione</div>'
      + '<div class="sa-field" style="margin-top:10px"><label class="sa-lbl">Cerca</label>'
      + '<input class="sa-in" type="search" placeholder="Nome, email o reparto…" value="' + esc(S.uQuery) + '"'
      + ' oninput="CTSsuperadmin.setUQuery(this.value)"></div>'
      + '<div class="sa-nav" style="position:static;padding-bottom:4px;background:none">'
      + U_CHIPS.map(function (c) {
          return '<button type="button" class="sa-pill' + (S.uFilter === c.id ? ' on' : '') + '"'
            + ' onclick="CTSsuperadmin.setUFilter(\'' + c.id + '\')">' + esc(c.label) + '</button>';
        }).join('')
      + '</div>'
      + '<div class="sa-actions">'
      + '<button type="button" class="sa-btn ok" onclick="CTSsuperadmin.approvaTutti()">✅ Approva tutti i pending</button>'
      + '</div></div>';
    var list = filteredUsers();
    h += '<div id="sa-users-list">' + userListHtml() + '</div>';
    return h;
  }
  function userListHtml() {
    var list = filteredUsers();
    return '<div class="sa-group-title">' + list.length + ' utenti</div><div class="sa-group">'
      + (list.length ? list.map(userRow).join('')
        : '<div class="sa-empty">Nessun utente con questi filtri.</div>')
      + '</div>';
  }
  function renderUserList() {
    var host = byId('sa-users-list');
    if (host) host.innerHTML = userListHtml();
    else render();
  }
  function patchLocalUser(uid, patch) {
    var u = userById(uid);
    if (!u) return;
    Object.keys(patch).forEach(function (k) { u[k] = patch[k]; });
  }
  function setUQuery(v) { S.uQuery = String(v || ''); renderUserList(); }
  function setUFilter(f) { S.uFilter = String(f || 'all'); S.openUser = ''; render(); }
  function toggleUser(uid) { S.openUser = (S.openUser === uid) ? '' : String(uid); renderUserList(); }
  function toggleInspect(uid) { S.inspectUser = (S.inspectUser === uid) ? '' : String(uid); renderUserList(); }
  function toggleEdit(uid) { S.editUser = (S.editUser === uid) ? '' : String(uid); renderUserList(); }
  function refresh() { loadCore(); }

  function setStato(uid, stato) {
    var u = userById(uid);
    if (!u) return;
    var rep = repIdOf(u);
    confirmIos('Impostare <strong>' + esc(stato) + '</strong> per ' + esc(nomeUtente(u)) + '?',
      { title: 'Cambio stato', ico: '🛡️', ok: 'Conferma' }).then(function (ok) {
      if (!ok) return;
      var ops = [saveOne({ stato: stato }, true, 'utenti', uid)];
      if (rep && rep.indexOf('privato_') !== 0) {
        ops.push(saveOne({ stato: stato }, true, 'reparti', rep, 'utenti', uid).catch(function () {}));
      }
      Promise.all(ops).then(function () {
        patchLocalUser(uid, { stato: stato });
        logAction('Stato utente → ' + stato, nomeUtente(u) + ' (' + uid + ')');
        toast('Stato aggiornato: ' + stato, 'ok'); haptic('success'); render();
      }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
    });
  }
  function approvaTutti() {
    var pending = S.users.filter(function (u) {
      var s = String(u.stato || '');
      return s === 'pending' || s === 'pending_com';
    });
    if (!pending.length) { toast('Nessun utente in attesa', 'ok'); return; }
    confirmIos('Approvare <strong>' + pending.length + '</strong> utenti in attesa?',
      { title: 'Approva tutti', ico: '✅', ok: 'Approva tutti' }).then(function (ok) {
      if (!ok) return;
      var ops = [];
      pending.forEach(function (u) {
        var uid = String(u.uid || u.__id);
        var rep = repIdOf(u);
        ops.push(saveOne({ stato: 'approved' }, true, 'utenti', uid));
        if (rep && rep.indexOf('privato_') !== 0) {
          ops.push(saveOne({ stato: 'approved' }, true, 'reparti', rep, 'utenti', uid).catch(function () {}));
        }
        u.stato = 'approved';
      });
      return Promise.all(ops).then(function () {
        logAction('Approvazione massiva', pending.length + ' utenti approvati');
        toast(pending.length + ' utenti approvati', 'ok'); haptic('success'); render();
      });
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function applyRuolo(uid) {
    var u = userById(uid);
    var el = byId('sa-role-' + uid);
    var ruolo = el ? String(el.value || '') : '';
    if (!u || !ruolo) return;
    var rep = repIdOf(u);
    confirmIos('Cambiare il ruolo di ' + esc(nomeUtente(u)) + ' in <strong>' + esc(ruolo) + '</strong>?',
      { title: 'Cambio ruolo', ico: '🎖️', ok: 'Applica' }).then(function (ok) {
      if (!ok) return;
      var ops = [saveOne({ ruolo: ruolo }, true, 'utenti', uid)];
      if (rep && rep.indexOf('privato_') !== 0) {
        ops.push(saveOne({ ruolo: ruolo }, true, 'reparti', rep, 'utenti', uid).catch(function () {}));
      }
      return Promise.all(ops).then(function () {
        patchLocalUser(uid, { ruolo: ruolo });
        logAction('Cambio ruolo → ' + ruolo, nomeUtente(u) + ' (' + uid + ')');
        toast('Ruolo aggiornato: ' + ruolo, 'ok'); render();
      });
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function applyReparto(uid) {
    var u = userById(uid);
    var el = byId('sa-rep-' + uid);
    var nuovo = el ? String(el.value || '') : '';
    if (!u || !nuovo) return;
    var vecchio = repIdOf(u);
    if (nuovo === vecchio) { toast('Reparto invariato', 'ok'); return; }
    confirmIos('Trasferire ' + esc(nomeUtente(u)) + ' da <strong>' + esc(vecchio || '—')
      + '</strong> a <strong>' + esc(nuovo) + '</strong>?',
      { title: 'Trasferimento', ico: '🔀', ok: 'Trasferisci' }).then(function (ok) {
      if (!ok) return;
      var ops = [saveOne({ reparto: nuovo }, true, 'utenti', uid)];
      if (nuovo.indexOf('privato_') !== 0) {
        ops.push(saveOne({
          uid: uid, email: u.email || '', nome: u.nome || '', cognome: u.cognome || '',
          grado: u.grado || '', ruolo: u.ruolo || 'addetto', stato: 'approved',
          reparto: nuovo
        }, true, 'reparti', nuovo, 'utenti', uid).catch(function () {}));
      }
      if (vecchio && vecchio !== nuovo && vecchio.indexOf('privato_') !== 0) {
        ops.push(deleteOne('reparti', vecchio, 'utenti', uid).catch(function () {}));
      }
      return Promise.all(ops).then(function () {
        patchLocalUser(uid, { reparto: nuovo });
        logAction('Trasferimento reparto', nomeUtente(u) + ': ' + (vecchio || '—') + ' → ' + nuovo);
        toast('Utente trasferito in ' + nuovo, 'ok'); render();
      });
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }

  function eliminaUtente(uid) {
    var u = userById(uid);
    if (!u) return;
    confirmIos('Eliminare definitivamente <strong>' + esc(nomeUtente(u)) + '</strong>?<br>'
      + '<small>Verranno rimossi il profilo globale e la scheda membro del reparto.</small>',
      { title: 'Elimina utente', ico: '🗑', ok: 'Elimina', danger: true }).then(function (ok) {
      if (!ok) return;
      var rep = repIdOf(u);
      var ops = [];
      if (rep && rep.indexOf('privato_') !== 0) {
        ops.push(deleteOne('reparti', rep, 'utenti', uid).catch(function () {}));
      }
      ops.push(deleteOne('utenti', uid));
      return Promise.all(ops).then(function () {
        S.users = S.users.filter(function (x) { return String(x.uid || x.__id) !== String(uid); });
        S.openUser = ''; S.inspectUser = ''; S.editUser = '';
        logAction('Eliminazione utente', nomeUtente(u) + ' (' + uid + ')');
        toast('Utente eliminato', 'ok'); haptic('success'); render();
      }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
    });
  }

  function salvaFerie(uid) {
    var u = userById(uid);
    if (!u) return;
    var anno = new Date().getFullYear();
    var giorni = num('sa-f-monte', -1);
    if (giorni < 0) { toast('Inserisci un monte giorni valido', 'err'); return; }
    var refDate = val('sa-f-ref');
    var pool = Array.isArray(u.licenzePool) ? u.licenzePool.slice() : [];
    var trovato = false;
    pool = pool.map(function (e) {
      if (Number(e && e.anno) === anno) { trovato = true; return { anno: anno, giorni: giorni }; }
      return e;
    });
    if (!trovato) pool.push({ anno: anno, giorni: giorni });
    pool.sort(function (a, b) { return (Number(a.anno) || 0) - (Number(b.anno) || 0); });
    var totGg = pool.reduce(function (s, x) { return s + (Number(x && x.giorni) || 0); }, 0);
    var patch = { licenzePool: pool, ferie: totGg, ferieRes: totGg };
    if (refDate) { patch.ferieRefDate = refDate; patch.ferieRefAnno = anno; }
    saveOne(patch, true, 'utenti', uid).then(function () {
      patchLocalUser(uid, patch);
      logAction('Saldi ferie ' + anno, nomeUtente(u) + ': ' + giorni + ' gg'
        + (refDate ? ' · ref ' + refDate : ''));
      toast('Ferie ' + anno + ' salvate: ' + giorni + ' gg', 'ok'); haptic('success'); render();
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }

  function salvaStudio(uid) {
    var u = userById(uid);
    if (!u) return;
    var anno = new Date().getFullYear();
    var ore = num('sa-s-ore', -1);
    if (ore < 0) { toast('Inserisci un monte ore valido', 'err'); return; }
    var map = {};
    var old = u.permessiStudioMonte || {};
    Object.keys(old).forEach(function (k) { map[k] = old[k]; });
    map[String(anno)] = ore;
    saveOne({ permessiStudioMonte: map }, true, 'utenti', uid).then(function () {
      patchLocalUser(uid, { permessiStudioMonte: map });
      logAction('Monte studio ' + anno, nomeUtente(u) + ': ' + ore + 'h');
      toast('Monte studio ' + anno + ': ' + ore + 'h', 'ok'); haptic('success'); render();
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }

  function addStraordinario(uid) {
    var u = userById(uid);
    if (!u) return;
    var data = isoDate(val('sa-st-data')) || todayIso();
    var ore = num('sa-st-ore', 0);
    var min = num('sa-st-min', 0);
    var note = val('sa-st-note').trim();
    if (ore <= 0 && min <= 0) { toast('Indica ore o minuti', 'err'); return; }
    var arr = Array.isArray(u.straordinari) ? u.straordinari.slice() : [];
    arr.push({
      id: 'sa' + Date.now().toString(36),
      data: data, ore: ore, min: min,
      tipo: 'straordinario', note: note || 'Inserito da Console Superadmin'
    });
    saveOne({ straordinari: arr }, true, 'utenti', uid).then(function () {
      patchLocalUser(uid, { straordinari: arr });
      logAction('Voce straordinario', nomeUtente(u) + ': ' + data + ' · ' + minLabel(ore * 60 + min));
      toast('Voce straordinario aggiunta', 'ok'); render();
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }

  function addPermesso(uid) {
    var u = userById(uid);
    if (!u) return;
    var data = isoDate(val('sa-p-data')) || todayIso();
    var min = num('sa-p-ore', 0) * 60 + num('sa-p-min', 0);
    var note = val('sa-p-note').trim();
    if (min <= 0) { toast('Indica almeno 15 minuti', 'err'); return; }
    var arr = Array.isArray(u.straordinari) ? u.straordinari.slice() : [];
    arr.push({
      id: 'p' + Date.now().toString(36),
      kind: 'consumo', permessoOrario: true, min: Math.round(min),
      mese: data.slice(0, 7), data: data,
      note: note || 'Permesso orario da Console', creatoIl: new Date().toISOString()
    });
    saveOne({ straordinari: arr }, true, 'utenti', uid).then(function () {
      patchLocalUser(uid, { straordinari: arr });
      logAction('Permesso orario', nomeUtente(u) + ': ' + data + ' · ' + minLabel(min));
      toast('Permesso orario registrato', 'ok'); render();
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }

  function delVoce(uid, id) {
    var u = userById(uid);
    if (!u) return;
    confirmIos('Eliminare questa voce dal profilo di <strong>' + esc(nomeUtente(u)) + '</strong>?',
      { title: 'Elimina voce', ico: '🗑', ok: 'Elimina', danger: true }).then(function (ok) {
      if (!ok) return;
      var arr = (Array.isArray(u.straordinari) ? u.straordinari : [])
        .filter(function (v) { return !v || String(v.id) !== String(id); });
      return saveOne({ straordinari: arr }, true, 'utenti', uid).then(function () {
        patchLocalUser(uid, { straordinari: arr });
        logAction('Eliminazione voce saldi', nomeUtente(u) + ' · id ' + id);
        toast('Voce eliminata', 'ok'); render();
      }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
    });
  }

  /* ══════════════════════════════════════════════════════════════════
     3 · REPARTI, BACHECA & RICHIESTE
     ══════════════════════════════════════════════════════════════════ */
  function turniUtente(u) {
    var rep = repIdOf(u);
    var list = (rep && S.turni[rep]) ? S.turni[rep] : [];
    var uid = String(u.uid || u.__id || '');
    var pid = String(u.id == null ? '' : u.id);
    return list.filter(function (t) {
      if (!t) return false;
      if (String(t.pid || '') === uid) return true;
      if (String(t.pid || '') === pid && pid) return true;
      if (String(t.uid || '') === uid) return true;
      if (String(t.ownerUid || '') === uid) return true;
      return false;
    });
  }
  function inspectHtml(u) {
    var uid = String(u.uid || u.__id);
    var turni = turniUtente(u);
    var mese = thisMonth();
    var delMese = turni.filter(function (t) { return isoDate(t.data).slice(0, 7) === mese; });
    var pool = Array.isArray(u.licenzePool) ? u.licenzePool : [];
    var ggTot = pool.reduce(function (s, x) { return s + (Number(x && x.giorni) || 0); }, 0);
    var anno = new Date().getFullYear();
    var monteStudio = Number((u.permessiStudioMonte || {})[String(anno)] || 0);
    var sal = salvCalc(u.straordinari);
    var token = String(u.fcmToken || '') || ((Array.isArray(u.fcmTokens) && u.fcmTokens[0]) || '');
    var h = '<div class="sa-group-title">Ispezione (sola lettura)</div><div class="sa-group">';
    h += '<div class="sa-stats">'
      + statCard(delMese.length, 'Turni mese')
      + statCard(ggTot, 'Ferie gg')
      + statCard(monteStudio + 'h', 'Studio ' + anno)
      + statCard(minLabel(sal.minSaldo), 'Saldo straord.')
      + '</div>';
    h += '<div class="sa-note" style="margin-top:8px">'
      + 'Reparto: <strong>' + esc(repIdOf(u) || '—') + '</strong> · Ruolo: <strong>'
      + esc(String(u.ruolo || 'addetto')) + '</strong> · Turni totali nel reparto: <strong>'
      + turni.length + '</strong></div>';
    if (delMese.length) {
      h += '<div class="sa-group-title">Turni del mese (' + esc(monthLabel(mese)) + ')</div>';
      h += delMese.slice(0, 20).map(function (t) {
        return '<div class="sa-row"><div class="sa-ico">📅</div>'
          + '<div class="sa-row-main"><div class="sa-row-t">'
          + esc(String(t.codice || t.tipo || '').toUpperCase()) + ' · '
          + esc(isoDate(t.data).split('-').reverse().join('/')) + '</div>'
          + '<div class="sa-row-s">' + esc(String(t.orario || '—'))
          + (t.consorziataCaserma ? ' · 🏛 ' + esc(t.consorziataCaserma) : '') + '</div></div></div>';
      }).join('');
      if (delMese.length > 20) h += '<div class="sa-note">… e altri ' + (delMese.length - 20) + ' turni.</div>';
    }
    h += '<div class="sa-group-title">Token FCM (assistenza)</div>';
    h += '<div class="sa-row"><div class="sa-ico">🔔</div><div class="sa-row-main">'
      + '<div class="sa-row-t">' + (token ? 'Token attivo' : 'Nessun token') + '</div>'
      + '<div class="sa-row-s" style="white-space:normal;word-break:break-all">'
      + esc(token ? token.slice(0, 96) + (token.length > 96 ? '…' : '') : '—') + '</div></div></div>';
    h += '</div>';
    return h;
  }
  function userPanel(u) {
    var uid = String(u.uid || u.__id);
    var ruolo = String(u.ruolo || 'addetto');
    var reps = allReparti().map(function (r) { return r.id; });
    var curRep = repIdOf(u);
    if (curRep && reps.indexOf(curRep) === -1) reps.unshift(curRep);
    var h = '<div class="sa-group" style="margin-top:2px">';
    h += '<div class="sa-actions">'
      + '<button type="button" class="sa-btn ok" onclick="CTSsuperadmin.setStato(\'' + esc(uid) + '\',\'approved\')">✅ Approva</button>'
      + '<button type="button" class="sa-btn warn" onclick="CTSsuperadmin.setStato(\'' + esc(uid) + '\',\'rejected\')">✕ Rifiuta</button>'
      + '<button type="button" class="sa-btn warn" onclick="CTSsuperadmin.setStato(\'' + esc(uid) + '\',\'sospeso\')">⏸ Sospendi</button>'
      + '</div>';
    h += '<div class="sa-line2" style="margin-top:10px">'
      + '<div class="sa-field"><label class="sa-lbl">Cambio ruolo</label>'
      + '<select class="sa-sel" id="sa-role-' + esc(uid) + '">'
      + ['addetto','vice','comandante'].map(function (r) {
          return '<option value="' + r + '"' + (r === ruolo ? ' selected' : '') + '>' + r + '</option>';
        }).join('')
      + '</select><button type="button" class="sa-btn sm" style="margin-top:6px;width:100%"'
      + ' onclick="CTSsuperadmin.applyRuolo(\'' + esc(uid) + '\')">Applica ruolo</button></div>'
      + '<div class="sa-field"><label class="sa-lbl">Trasferisci reparto</label>'
      + '<select class="sa-sel" id="sa-rep-' + esc(uid) + '">'
      + reps.concat(['privato_' + uid]).map(function (r) {
          return '<option value="' + esc(r) + '"' + (r === curRep ? ' selected' : '') + '>' + esc(r) + '</option>';
        }).join('')
      + '</select><button type="button" class="sa-btn sm" style="margin-top:6px;width:100%"'
      + ' onclick="CTSsuperadmin.applyReparto(\'' + esc(uid) + '\')">Trasferisci</button></div>'
      + '</div>';
    h += '<div class="sa-actions">'
      + '<button type="button" class="sa-btn" onclick="CTSsuperadmin.toggleInspect(\'' + esc(uid) + '\')">🔍 Ispeziona</button>'
      + '<button type="button" class="sa-btn" onclick="CTSsuperadmin.toggleEdit(\'' + esc(uid) + '\')">⚖️ Saldi</button>'
      + '<button type="button" class="sa-btn dgr" onclick="CTSsuperadmin.eliminaUtente(\'' + esc(uid) + '\')">🗑 Elimina</button>'
      + '</div>';
    if (S.inspectUser === uid) h += inspectHtml(u);
    if (S.editUser === uid) h += saldiHtml(u);
    h += '</div>';
    return h;
  }

  /* Editor saldi "guidato": nessun JSON obbligatorio, JSON solo avanzato */
  function saldiHtml(u) {
    var uid = String(u.uid || u.__id);
    var anno = new Date().getFullYear();
    var pool = Array.isArray(u.licenzePool) ? u.licenzePool : [];
    var cur = null;
    pool.forEach(function (e) { if (e && Number(e.anno) === anno) cur = e; });
    var monteFerie = cur ? (Number(cur.giorni) || 0) : 0;
    var refDate = String(u.ferieRefDate || '');
    var monteStudio = Number((u.permessiStudioMonte || {})[String(anno)] || 0);
    var stra = Array.isArray(u.straordinari) ? u.straordinari : [];
    var sal = salvCalc(stra);
    var voci = stra.filter(function (v) { return v && !v.kind && v.data; });
    var perm = stra.filter(function (v) { return v && v.kind === 'consumo' && v.permessoOrario === true; });
    var h = '<div class="sa-group-title">Saldi guidati · ' + anno + '</div><div class="sa-group">';
    /* Ferie / licenze */
    h += '<div class="sa-h">🏖️ Ferie &amp; licenze</div>'
      + '<div class="sa-sub">Modifica il monte dell\'anno ' + anno + ': gli altri anni del pool '
      + 'restano intatti (nessuna sovrascrittura di <code>licenzePool</code>).</div>'
      + '<div class="sa-line2" style="margin-top:8px">'
      + '<div class="sa-field"><label class="sa-lbl">Monte giorni ' + anno + '</label>'
      + '<input class="sa-in" type="number" step="0.5" min="0" id="sa-f-monte" value="' + esc(monteFerie) + '"></div>'
      + '<div class="sa-field"><label class="sa-lbl">Data riferimento</label>'
      + '<input class="sa-in" type="date" id="sa-f-ref" value="' + esc(refDate.slice(0, 10)) + '"></div>'
      + '</div>'
      + '<div class="sa-note">Pool attuale: '
      + (pool.length ? pool.map(function (e) {
          return esc(String(e && e.anno)) + ' → ' + esc(String(e && e.giorni)) + ' gg';
        }).join(' · ') : 'nessun anno configurato')
      + '</div>'
      + '<div class="sa-actions"><button type="button" class="sa-btn pri"'
      + ' onclick="CTSsuperadmin.salvaFerie(\'' + esc(uid) + '\')">💾 Salva ferie</button></div>';
    /* Monte 150h studio */
    h += '<div class="sa-group-title">🎓 Monte 150h studio · ' + anno + '</div>'
      + '<div class="sa-field"><label class="sa-lbl">Ore disponibili</label>'
      + '<input class="sa-in" type="number" step="1" min="0" id="sa-s-ore" value="' + esc(monteStudio) + '"></div>'
      + '<div class="sa-actions"><button type="button" class="sa-btn pri"'
      + ' onclick="CTSsuperadmin.salvaStudio(\'' + esc(uid) + '\')">💾 Salva monte ore</button></div>';
    /* Salvadanaio straordinari (voci ore lavorate) */
    h += '<div class="sa-group-title">🐖 Salvadanaio straordinari</div>'
      + '<div class="sa-note">Ore lavorate ' + minLabel(sal.minLavorate) + ' · recuperate '
      + minLabel(sal.minRecupero) + ' · spese ' + minLabel(sal.minConsumati)
      + ' · <strong>saldo ' + minLabel(sal.minSaldo) + '</strong></div>'
      + '<div class="sa-line3" style="margin-top:8px">'
      + '<div class="sa-field"><label class="sa-lbl">Data</label>'
      + '<input class="sa-in" type="date" id="sa-st-data" value="' + esc(todayIso()) + '"></div>'
      + '<div class="sa-field"><label class="sa-lbl">Ore</label>'
      + '<input class="sa-in" type="number" min="0" step="1" id="sa-st-ore" value="0"></div>'
      + '<div class="sa-field"><label class="sa-lbl">Minuti</label>'
      + '<input class="sa-in" type="number" min="0" max="59" step="5" id="sa-st-min" value="0"></div>'
      + '</div>'
      + '<div class="sa-field"><label class="sa-lbl">Nota</label>'
      + '<input class="sa-in" type="text" id="sa-st-note" placeholder="es. servizio straordinario"></div>'
      + '<div class="sa-actions"><button type="button" class="sa-btn ok"'
      + ' onclick="CTSsuperadmin.addStraordinario(\'' + esc(uid) + '\')">＋ Aggiungi voce</button></div>'
      + (voci.length ? voci.slice(-6).reverse().map(function (v) {
          return '<div class="sa-row" style="margin-top:6px"><div class="sa-ico">⏱️</div>'
            + '<div class="sa-row-main"><div class="sa-row-t">' + esc(isoDate(v.data)) + '</div>'
            + '<div class="sa-row-s">' + minLabel((Number(v.ore) || 0) * 60 + (Number(v.min) || 0))
            + (v.note ? ' · ' + esc(v.note) : '') + '</div></div>'
            + '<button type="button" class="sa-btn dgr sm"'
            + ' onclick="CTSsuperadmin.delVoce(\'' + esc(uid) + '\',\'' + esc(String(v.id)) + '\')">🗑</button></div>';
        }).join('') : '<div class="sa-note">Nessuna voce registrata.</div>');
    /* Permessi orari (consumi con flag permessoOrario) */
    h += '<div class="sa-group-title">⏱️ Permessi orari</div>'
      + '<div class="sa-line3">'
      + '<div class="sa-field"><label class="sa-lbl">Data</label>'
      + '<input class="sa-in" type="date" id="sa-p-data" value="' + esc(todayIso()) + '"></div>'
      + '<div class="sa-field"><label class="sa-lbl">Ore</label>'
      + '<input class="sa-in" type="number" min="0" max="8" step="1" id="sa-p-ore" value="0"></div>'
      + '<div class="sa-field"><label class="sa-lbl">Minuti</label>'
      + '<input class="sa-in" type="number" min="0" max="59" step="15" id="sa-p-min" value="0"></div>'
      + '</div>'
      + '<div class="sa-actions"><button type="button" class="sa-btn ok"'
      + ' onclick="CTSsuperadmin.addPermesso(\'' + esc(uid) + '\')">＋ Registra permesso</button></div>'
      + (perm.length ? perm.slice(-6).reverse().map(function (v) {
          return '<div class="sa-row" style="margin-top:6px"><div class="sa-ico">⏱️</div>'
            + '<div class="sa-row-main"><div class="sa-row-t">' + esc(isoDate(v.data)) + '</div>'
            + '<div class="sa-row-s">' + minLabel(v.min) + (v.note ? ' · ' + esc(v.note) : '') + '</div></div>'
            + '<button type="button" class="sa-btn dgr sm"'
            + ' onclick="CTSsuperadmin.delVoce(\'' + esc(uid) + '\',\'' + esc(String(v.id)) + '\')">🗑</button></div>';
        }).join('') : '<div class="sa-note">Nessun permesso orario.</div>');
    /* Vista JSON avanzata (opzionale, collassata) */
    h += '<details class="sa-json"><summary>🧩 Vista JSON avanzata (opzionale)</summary><pre>'
      + esc(JSON.stringify({
          licenzePool: pool,
          ferieRefDate: u.ferieRefDate || null,
          permessiStudioMonte: u.permessiStudioMonte || {},
          straordinari: stra
        }, null, 2))
      + '</pre></details>';
    h += '</div>';
    return h;
  }

  function loadRepData(rep) {
    if (!rep) return Promise.resolve();
    S.repData = S.repData || {};
    var d = S.repData[rep] || (S.repData[rep] = { bacheca: [], richieste: [], todo: [], agenda: [] });
    return Promise.all([
      listColl('reparti', rep, 'bacheca').then(function (l) { d.bacheca = l || []; }).catch(function () {}),
      listColl('reparti', rep, 'richieste').then(function (l) { d.richieste = l || []; }).catch(function () {}),
      listColl('reparti', rep, 'todo_condivisi').then(function (l) { d.todo = l || []; }).catch(function () {}),
      listColl('reparti', rep, 'agenda_condivisa').then(function (l) { d.agenda = l || []; }).catch(function () {}),
      loadMembri(rep)
    ]).then(function () { if (S.section === 'reparti') render(); });
  }
  function membriCount(rep) {
    return S.users.filter(function (u) { return repIdOf(u) === rep; }).length;
  }
  function viewReparti() {
    var reps = allReparti();
    var h = '<div class="sa-group">'
      + '<div class="sa-h">🏛️ Reparti</div>'
      + '<div class="sa-sub">' + reps.length + ' reparti · bacheca, richieste e agenda condivisa.</div>'
      + '<div class="sa-actions">'
      + '<button type="button" class="sa-btn pri" onclick="CTSsuperadmin.toggleRepForm()">＋ Nuovo reparto</button>'
      + '</div>';
    if (S.repForm) h += repFormHtml();
    h += '</div>';
    h += '<div class="sa-group-title">Elenco</div><div class="sa-group">';
    h += reps.length ? reps.map(function (r) {
      var doc = r.doc;
      var sel = S.repSel === r.id;
      return '<div class="sa-row" style="cursor:pointer" onclick="CTSsuperadmin.selRep(\'' + esc(r.id) + '\')">'
        + '<div class="sa-ico">' + (doc ? '🏛️' : '⚠️') + '</div>'
        + '<div class="sa-row-main"><div class="sa-row-t">' + esc(r.id) + '</div>'
        + '<div class="sa-row-s">' + membriCount(r.id) + ' utenti'
        + (doc && doc.createdBy ? ' · createdBy ' + esc(String(doc.createdBy).slice(0, 8)) + '…' : '')
        + (doc ? '' : ' · documento reparto MANCANTE') + '</div></div>'
        + '<div style="font-size:15px;opacity:.5">' + (sel ? '⌃' : '⌄') + '</div></div>';
    }).join('') : '<div class="sa-empty">Nessun reparto.</div>';
    h += '</div>';
    if (S.repSel) h += repPanelHtml(S.repSel);
    return h;
  }
  function repFormHtml() {
    return '<div style="margin-top:12px">'
      + '<div class="sa-line3">'
      + '<div class="sa-field"><label class="sa-lbl">Tipo struttura</label>'
      + '<input class="sa-in" type="text" id="sa-rep-tipo" placeholder="stazione"></div>'
      + '<div class="sa-field"><label class="sa-lbl">Specialità</label>'
      + '<input class="sa-in" type="text" id="sa-rep-spec" placeholder="cc"></div>'
      + '<div class="sa-field"><label class="sa-lbl">Sede</label>'
      + '<input class="sa-in" type="text" id="sa-rep-sede" placeholder="cogoleto"></div>'
      + '</div>'
      + '<div class="sa-field"><label class="sa-lbl">Nome visualizzato (facoltativo)</label>'
      + '<input class="sa-in" type="text" id="sa-rep-nome" placeholder="Stazione CC Cogoleto"></div>'
      + '<div class="sa-note">ID normalizzato: <code>tipo_specialita_sede</code> (minuscolo, underscore).</div>'
      + '<div class="sa-actions"><button type="button" class="sa-btn pri"'
      + ' onclick="CTSsuperadmin.creaReparto()">＋ Crea reparto</button></div></div>';
  }
  function toggleRepForm() { S.repForm = !S.repForm; render(); }
  function selRep(rep) {
    S.repSel = (S.repSel === rep) ? '' : String(rep);
    if (S.repSel && !(S.repData && S.repData[S.repSel])) loadRepData(S.repSel);
    render();
  }
  function normRep(v) {
    return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  }
  function creaReparto() {
    var tipo = normRep(val('sa-rep-tipo'));
    var spec = normRep(val('sa-rep-spec'));
    var sede = normRep(val('sa-rep-sede'));
    var nome = val('sa-rep-nome').trim();
    var id = [tipo, spec, sede].filter(Boolean).join('_');
    if (!id) { toast('Compila tipo, specialità e sede', 'err'); return; }
    if (S.reparti.some(function (r) { return String(r.__id) === id; })) {
      toast('Esiste già un reparto con questo ID', 'err'); return;
    }
    var docData = {
      nome: nome || id, tipoStruttura: tipo, specialita: spec, sede: sede,
      createdBy: SA_UID, creatoIl: new Date().toISOString(), creatoDaConsole: true
    };
    saveOne(docData, false, 'reparti', id).then(function () {
      docData.__id = id;
      S.reparti.push(docData);
      S.repForm = false; S.repSel = id;
      logAction('Creazione reparto', id);
      toast('Reparto creato: ' + id, 'ok'); haptic('success');
      loadRepData(id);
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function rinominaReparto(rep) {
    var nuovo = val('sa-rep-nome2').trim();
    if (!nuovo) { toast('Inserisci un nome', 'err'); return; }
    saveOne({ nome: nuovo }, true, 'reparti', rep).then(function () {
      logAction('Rinomina reparto', rep + ' → ' + nuovo);
      toast('Reparto rinominato', 'ok'); loadCore();
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function eliminaReparto(rep) {
    confirmIos('Eliminare il reparto <strong>' + esc(rep) + '</strong>?<br>'
      + '<small>Tutte le sottocollezioni (turni, membri, bacheca, richieste…) verranno rimosse.</small>',
      { title: 'Elimina reparto', ico: '⚠️', ok: 'Continua', danger: true }).then(function (ok) {
      if (!ok) return null;
      return confirmIos('CONFERMA DEFINITIVA: eliminare <strong>' + esc(rep)
        + '</strong> e tutti i suoi dati?', { title: 'Doppia conferma', ico: '🚨', ok: 'Elimina tutto', danger: true });
    }).then(function (ok2) {
      if (!ok2) return;
      var subs = ['utenti','turni','bacheca','richieste','todo_condivisi','agenda_condivisa',
                  'personale','persone','config','link_utenti'];
      var jobs = subs.map(function (sub) {
        return listColl('reparti', rep, sub).then(function (list) {
          return Promise.all(list.map(function (d) {
            return deleteOne('reparti', rep, sub, d.__id).catch(function () {});
          }));
        }).catch(function () {});
      });
      Promise.all(jobs).then(function () {
        return deleteOne('reparti', rep);
      }).then(function () {
        S.reparti = S.reparti.filter(function (r) { return String(r.__id) !== rep; });
        if (S.repData) delete S.repData[rep];
        if (S.turni) delete S.turni[rep];
        S.repSel = '';
        logAction('Eliminazione reparto', rep + ' (cascata)');
        toast('Reparto eliminato', 'ok'); haptic('success'); render();
      }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
    });
  }

  function repPanelHtml(rep) {
    var d = (S.repData && S.repData[rep]) || { bacheca: [], richieste: [], todo: [], agenda: [] };
    var membri = (S.membri && S.membri[rep]) ? S.membri[rep]
      : S.users.filter(function (u) { return repIdOf(u) === rep; });
    var repDoc = null;
    S.reparti.forEach(function (r) { if (String(r.__id) === rep) repDoc = r; });
    var h = '<div class="sa-group"><div class="sa-h">🏛️ ' + esc(rep) + '</div>'
      + '<div class="sa-sub">' + membri.length + ' membri · '
      + (repDoc ? esc(String(repDoc.nome || rep)) : 'documento reparto MANCANTE') + '</div>'
      + '<div class="sa-field" style="margin-top:10px"><label class="sa-lbl">Nome reparto</label>'
      + '<input class="sa-in" type="text" id="sa-rep-nome2" value="'
      + esc(String((repDoc && repDoc.nome) || rep)) + '"></div>'
      + '<div class="sa-actions">'
      + '<button type="button" class="sa-btn" onclick="CTSsuperadmin.rinominaReparto(\'' + esc(rep) + '\')">✏️ Rinomina</button>'
      + '<button type="button" class="sa-btn dgr" onclick="CTSsuperadmin.eliminaReparto(\'' + esc(rep) + '\')">🗑 Elimina reparto</button>'
      + '</div>';
    h += '<div class="sa-group-title">Membri del reparto</div>';
    h += membri.length ? membri.map(function (m) {
      var uid = String(m.uid || m.__id);
      return '<div class="sa-row"><div class="sa-ico">👤</div>'
        + '<div class="sa-row-main"><div class="sa-row-t">' + esc(nomeUtente(m)) + '</div>'
        + '<div class="sa-row-s">' + esc(String(m.ruolo || '—')) + ' · '
        + esc(String(m.email || '—')) + '</div></div>'
        + statoBadge(m.stato)
        + '<button type="button" class="sa-btn ok sm" title="Approva"'
        + ' onclick="CTSsuperadmin.membroStato(\'' + esc(rep) + '\',\'' + esc(uid) + '\',\'approved\')">✓</button>'
        + '<button type="button" class="sa-btn dgr sm" title="Rifiuta"'
        + ' onclick="CTSsuperadmin.membroStato(\'' + esc(rep) + '\',\'' + esc(uid) + '\',\'rejected\')">✕</button></div>';
    }).join('') : '<div class="sa-note">Nessun membro registrato nel documento del reparto.</div>';
    h += '</div>';
    h += bachecaHtml(rep, d.bacheca);
    h += richiesteHtml(rep, d.richieste);
    h += condivisiHtml(rep, d);
    return h;
  }

  /* Bacheca Comando — crea/modifica/elimina avvisi in QUALSIASI reparto */
  function bachecaHtml(rep, list) {
    list = list || [];
    var edit = null;
    if (S.bkEdit) {
      list.forEach(function (x) { if (String(x.__id) === S.bkEdit) edit = x; });
    }
    var h = '<div class="sa-group"><div class="sa-h">📢 Bacheca Comando</div>'
      + '<div class="sa-sub">' + (edit ? 'Modifica avviso esistente' : 'Nuovo avviso per il reparto') + '</div>'
      + '<div class="sa-field" style="margin-top:8px"><label class="sa-lbl">Titolo</label>'
      + '<input class="sa-in" type="text" id="sa-bk-tit" value="' + esc(edit ? edit.titolo : '') + '"></div>'
      + '<div class="sa-field"><label class="sa-lbl">Testo</label>'
      + '<textarea class="sa-ta" id="sa-bk-txt">' + esc(edit ? edit.testo : '') + '</textarea></div>'
      + '<div class="sa-actions"><label class="sa-bdg ' + (edit && edit.urgente ? 'warn' : 'info')
      + '" style="gap:6px"><input type="checkbox" id="sa-bk-urg"' + (edit && edit.urgente ? ' checked' : '')
      + '> Urgente</label></div>'
      + '<div class="sa-actions">'
      + '<button type="button" class="sa-btn pri" onclick="CTSsuperadmin.salvaAvviso(\'' + esc(rep) + '\')">💾 '
      + (edit ? 'Aggiorna' : 'Pubblica') + '</button>'
      + (edit ? '<button type="button" class="sa-btn" onclick="CTSsuperadmin.annullaAvviso()">Annulla</button>' : '')
      + '</div>';
    h += list.length ? list.map(function (a) {
      return '<div class="sa-row" style="margin-top:6px"><div class="sa-ico">'
        + (a.urgente ? '🚨' : '📢') + '</div>'
        + '<div class="sa-row-main"><div class="sa-row-t">' + esc(String(a.titolo || '—')) + '</div>'
        + '<div class="sa-row-s">' + esc(String(a.testo || '').slice(0, 70)) + '</div></div>'
        + '<button type="button" class="sa-btn sm" onclick="CTSsuperadmin.modificaAvviso(\''
        + esc(rep) + '\',\'' + esc(String(a.__id)) + '\')">✏️</button>'
        + '<button type="button" class="sa-btn dgr sm" onclick="CTSsuperadmin.eliminaAvviso(\''
        + esc(rep) + '\',\'' + esc(String(a.__id)) + '\')">🗑</button></div>';
    }).join('') : '<div class="sa-note">Nessun avviso pubblicato.</div>';
    h += '</div>';
    return h;
  }

  /* Richieste del reparto — approva / rifiuta */
  function richiestaStatoBadge(st) {
    var s = String(st || '');
    if (s === 'approvata') return '<span class="sa-bdg ok">✓ Approvata</span>';
    if (s === 'attesa_collega' || s === 'attesa_comando') {
      return '<span class="sa-bdg warn">⏳ ' + esc(s.replace('_', ' ')) + '</span>';
    }
    if (s === 'annullata' || s === 'scaduta') return '<span class="sa-bdg">' + esc(s) + '</span>';
    return '<span class="sa-bdg err">✕ ' + esc(s.replace('_', ' ')) + '</span>';
  }
  function richiesteHtml(rep, list) {
    list = (list || []).slice().sort(function (a, b) {
      return String(b.creatoIl || '').localeCompare(String(a.creatoIl || ''));
    });
    var h = '<div class="sa-group"><div class="sa-h">🔁 Richieste</div>'
      + '<div class="sa-sub">Scambi turno e richieste del reparto (' + list.length + ').</div>';
    h += list.length ? list.slice(0, 20).map(function (r) {
      var chi = String(r.richiedenteUid || '');
      var verso = String(r.versoUid || '');
      var u1 = userById(chi), u2 = userById(verso);
      return '<div class="sa-row" style="margin-top:6px"><div class="sa-ico">🔁</div>'
        + '<div class="sa-row-main"><div class="sa-row-t">'
        + esc(u1 ? nomeUtente(u1) : chi.slice(0, 8)) + ' → '
        + esc(u2 ? nomeUtente(u2) : verso.slice(0, 8)) + '</div>'
        + '<div class="sa-row-s">' + esc(String(r.tipo || 'cambio turno')) + ' · '
        + esc(String(r.creatoIl || '').slice(0, 10)) + '</div></div>'
        + richiestaStatoBadge(r.stato)
        + '<button type="button" class="sa-btn ok sm" onclick="CTSsuperadmin.richiestaStato(\''
        + esc(rep) + '\',\'' + esc(String(r.__id)) + '\',\'approvata\')">✓</button>'
        + '<button type="button" class="sa-btn dgr sm" onclick="CTSsuperadmin.richiestaStato(\''
        + esc(rep) + '\',\'' + esc(String(r.__id)) + '\',\'rifiutata_comando\')">✕</button></div>';
    }).join('') : '<div class="sa-note">Nessuna richiesta.</div>';
    h += '</div>';
    return h;
  }

  /* Agenda / Todo condivisi */
  function condivisiHtml(rep, d) {
    var todo = d.todo || [], agenda = d.agenda || [];
    var h = '<div class="sa-group"><div class="sa-h">✅ Agenda &amp; Todo condivisi</div>';
    h += '<div class="sa-field" style="margin-top:8px"><label class="sa-lbl">Nuovo todo condiviso</label>'
      + '<input class="sa-in" type="text" id="sa-td-tit" placeholder="Titolo attività"></div>'
      + '<div class="sa-actions"><button type="button" class="sa-btn ok"'
      + ' onclick="CTSsuperadmin.addCondiviso(\'' + esc(rep) + '\',\'todo_condivisi\')">＋ Todo</button></div>';
    h += todo.length ? todo.slice(0, 12).map(function (t) {
      return '<div class="sa-row" style="margin-top:6px"><div class="sa-ico">✅</div>'
        + '<div class="sa-row-main"><div class="sa-row-t">' + esc(String(t.tit || t.titolo || '—')) + '</div>'
        + '<div class="sa-row-s">' + esc(String(t.data || '')) + '</div></div>'
        + '<button type="button" class="sa-btn dgr sm" onclick="CTSsuperadmin.delCondiviso(\''
        + esc(rep) + '\',\'todo_condivisi\',\'' + esc(String(t.__id)) + '\')">🗑</button></div>';
    }).join('') : '<div class="sa-note">Nessun todo condiviso.</div>';
    h += '<div class="sa-field" style="margin-top:10px"><label class="sa-lbl">Nuovo evento agenda</label>'
      + '<input class="sa-in" type="text" id="sa-ag-tit" placeholder="Titolo evento"></div>'
      + '<div class="sa-actions"><button type="button" class="sa-btn ok"'
      + ' onclick="CTSsuperadmin.addCondiviso(\'' + esc(rep) + '\',\'agenda_condivisa\')">＋ Evento</button></div>';
    h += agenda.length ? agenda.slice(0, 12).map(function (a) {
      return '<div class="sa-row" style="margin-top:6px"><div class="sa-ico">📅</div>'
        + '<div class="sa-row-main"><div class="sa-row-t">' + esc(String(a.tit || a.titolo || '—')) + '</div>'
        + '<div class="sa-row-s">' + esc(String(a.data || '')) + '</div></div>'
        + '<button type="button" class="sa-btn dgr sm" onclick="CTSsuperadmin.delCondiviso(\''
        + esc(rep) + '\',\'agenda_condivisa\',\'' + esc(String(a.__id)) + '\')">🗑</button></div>';
    }).join('') : '<div class="sa-note">Nessun evento condiviso.</div>';
    h += '</div>';
    return h;
  }

  /* ── Handler reparti / bacheca / richieste / condivisi ───────────── */
  function membroStato(rep, uid, stato) {
    saveOne({ stato: stato }, true, 'reparti', rep, 'utenti', uid).then(function () {
      logAction('Membro reparto → ' + stato, rep + ' · ' + uid);
      toast('Membro aggiornato: ' + stato, 'ok');
      return loadRepData(rep);
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function salvaAvviso(rep) {
    var tit = val('sa-bk-tit').trim();
    var txt = val('sa-bk-txt').trim();
    var urgEl = byId('sa-bk-urg');
    var urg = urgEl ? !!urgEl.checked : false;
    if (!tit) { toast('Inserisci un titolo', 'err'); return; }
    var id = S.bkEdit || ('avv_' + Date.now().toString(36));
    var data = {
      id: id, titolo: tit, testo: txt, urgente: urg,
      daUid: SA_UID, daNome: 'Console Superadmin',
      creatoIl: new Date().toISOString()
    };
    if (S.bkEdit) data.modificatoIl = new Date().toISOString();
    saveOne(data, true, 'reparti', rep, 'bacheca', id).then(function () {
      logAction(S.bkEdit ? 'Modifica avviso' : 'Nuovo avviso', rep + ' · ' + tit);
      S.bkEdit = '';
      toast('Avviso salvato', 'ok'); haptic('success');
      loadRepData(rep);
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function modificaAvviso(rep, id) { S.bkEdit = String(id); render(); }
  function annullaAvviso() { S.bkEdit = ''; render(); }
  function eliminaAvviso(rep, id) {
    confirmIos('Eliminare questo avviso dalla bacheca?',
      { title: 'Elimina avviso', ico: '🗑', ok: 'Elimina', danger: true }).then(function (ok) {
      if (!ok) return;
      return deleteOne('reparti', rep, 'bacheca', id).then(function () {
        logAction('Eliminazione avviso', rep + ' · ' + id);
        toast('Avviso eliminato', 'ok'); loadRepData(rep);
      });
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function richiestaStato(rep, id, stato) {
    var patch = { stato: stato };
    if (stato === 'approvata') {
      patch.rispostaComando = { esito: 'approvata', da: SA_UID, il: new Date().toISOString() };
    }
    if (stato === 'rifiutata_comando') {
      patch.rispostaComando = { esito: 'rifiutata', da: SA_UID, il: new Date().toISOString() };
    }
    saveOne(patch, true, 'reparti', rep, 'richieste', id).then(function () {
      logAction('Richiesta → ' + stato, rep + ' · ' + id);
      toast('Richiesta aggiornata: ' + stato, 'ok'); loadRepData(rep);
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function addCondiviso(rep, coll) {
    var isTodo = coll === 'todo_condivisi';
    var tit = val(isTodo ? 'sa-td-tit' : 'sa-ag-tit').trim();
    if (!tit) { toast('Inserisci un titolo', 'err'); return; }
    var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    saveOne({
      id: id, tit: tit, data: todayIso(), da: 'Console Superadmin',
      creatoIl: new Date().toISOString()
    }, false, 'reparti', rep, coll, id).then(function () {
      logAction(isTodo ? 'Todo condiviso' : 'Evento condiviso', rep + ' · ' + tit);
      toast('Elemento aggiunto', 'ok'); loadRepData(rep);
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function delCondiviso(rep, coll, id) {
    return deleteOne('reparti', rep, coll, id).then(function () {
      logAction('Rimozione elemento condiviso', rep + ' · ' + coll + ' · ' + id);
      toast('Elemento rimosso', 'ok'); loadRepData(rep);
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }

  /* ══════════════════════════════════════════════════════════════════
     4 · TURNI (allineati alla nuova C-Turni)
     ══════════════════════════════════════════════════════════════════ */
  function loadPersone(rep) {
    S.persone = S.persone || {};
    return listColl('reparti', rep, 'persone').then(function (l) { S.persone[rep] = l || []; })
      .catch(function () { S.persone[rep] = []; });
  }
  function personeRep(rep) {
    var out = [];
    ((S.persone && S.persone[rep]) || []).forEach(function (p) {
      out.push({
        pid: String(p.id != null ? p.id : (p.uid || p.__id)),
        uid: String(p.uid || ''), nome: String(p.nome || p.__id || '') || '—',
        grado: String(p.grado || '')
      });
    });
    S.users.filter(function (u) { return repIdOf(u) === rep; }).forEach(function (u) {
      var uid = String(u.uid || u.__id);
      var pid = (u.id != null && u.id !== '') ? String(u.id) : uid;
      var dup = out.some(function (x) { return (uid && x.uid === uid) || (pid && x.pid === pid); });
      if (dup) return;
      out.push({ pid: pid, uid: uid, nome: nomeUtente(u), grado: String(u.grado || '') });
    });
    return out.sort(function (a, b) { return a.nome.localeCompare(b.nome); });
  }
  function setTRep(v) {
    S.tRep = String(v || ''); S.tPersona = ''; S.tForm = false; S.tEdit = '';
    Promise.all([loadTurni(S.tRep), loadPersone(S.tRep)]).then(render);
    render();
  }
  function setTMese(v) { S.tMese = String(v || ''); S.tForm = false; S.tEdit = ''; render(); }
  function setTPersona(v) { S.tPersona = String(v || ''); S.tEdit = ''; render(); }
  function toggleTForm() { S.tForm = !S.tForm; S.tEdit = ''; render(); }
  function editTurno(id) { S.tEdit = String(id); S.tForm = false; render(); }
  function annullaTurno() { S.tEdit = ''; S.tForm = false; render(); }
  function turniFiltered() {
    var mese = S.tMese || thisMonth();
    var per = String(S.tPersona || '');
    var u = per ? userById(per) : null;
    return (S.turni[S.tRep] || []).filter(function (t) {
      if (isoDate(t.data).slice(0, 7) !== mese) return false;
      if (!per) return true;
      if (String(t.pid || '') === per) return true;
      if (String(t.uid || '') === per) return true;
      if (String(t.ownerUid || '') === per) return true;
      if (u && String(t.pid || '') === String(u.id == null ? '' : u.id)) return true;
      return false;
    }).sort(function (a, b) { return isoDate(a.data).localeCompare(isoDate(b.data)); });
  }
  function turnoRow(t) {
    var cod = String(t.codice || t.tipo || '').toUpperCase();
    var extra = '';
    if (t.consorziataCaserma) extra += ' · 🏛 ' + esc(t.consorziataCaserma);
    if (t.consorziataCollega) extra += ' · 👮 ' + esc(t.consorziataCollega);
    return '<div class="sa-row"><div class="sa-ico">' + (isLavorativo(t) ? '🕐' : '🛋️') + '</div>'
      + '<div class="sa-row-main"><div class="sa-row-t">' + esc(cod) + ' · '
      + esc(isoDate(t.data).split('-').reverse().join('/')) + '</div>'
      + '<div class="sa-row-s">' + esc(String(t.pnome || t.pid || '—')) + ' · '
      + esc(String(t.orario || '—')) + extra + '</div></div>'
      + '<button type="button" class="sa-btn sm" onclick="CTSsuperadmin.editTurno(\''
      + esc(String(t.__id)) + '\')">✏️</button>'
      + '<button type="button" class="sa-btn dgr sm" onclick="CTSsuperadmin.eliminaTurno(\''
      + esc(String(t.__id)) + '\')">🗑</button></div>';
  }
  function viewTurni() {
    var reps = allReparti().map(function (r) { return r.id; });
    if (!S.tRep || reps.indexOf(S.tRep) === -1) {
      S.tRep = reps[0] || '';
      if (S.tRep) {
        Promise.all([loadTurni(S.tRep), loadPersone(S.tRep)]).then(function () {
          if (S.section === 'turni') render();
        });
      }
    }
    var mesi = mesiDisponibili();
    if (!S.tMese || mesi.indexOf(S.tMese) === -1) S.tMese = mesi[0] || thisMonth();
    var h = '<div class="sa-group"><div class="sa-h">📅 Turni</div>'
      + '<div class="sa-sub">Filtro per reparto, mese e persona · CRUD completo + CSV.</div>'
      + '<div class="sa-field" style="margin-top:10px"><label class="sa-lbl">Reparto</label>'
      + '<select class="sa-sel" onchange="CTSsuperadmin.setTRep(this.value)">'
      + (reps.length ? reps.map(function (r) {
          return '<option value="' + esc(r) + '"' + (r === S.tRep ? ' selected' : '') + '>'
            + esc(r) + '</option>';
        }).join('') : '<option value="">Nessun reparto</option>')
      + '</select></div>'
      + '<div class="sa-line2">'
      + '<div class="sa-field"><label class="sa-lbl">Mese</label>'
      + '<select class="sa-sel" onchange="CTSsuperadmin.setTMese(this.value)">'
      + mesi.map(function (m) {
          return '<option value="' + esc(m) + '"' + (m === S.tMese ? ' selected' : '') + '>'
            + esc(monthLabel(m)) + '</option>';
        }).join('')
      + '</select></div>'
      + '<div class="sa-field"><label class="sa-lbl">Persona</label>'
      + '<select class="sa-sel" onchange="CTSsuperadmin.setTPersona(this.value)">'
      + '<option value="">Tutti</option>'
      + personeRep(S.tRep).map(function (p) {
          var v = p.uid || p.pid;
          return '<option value="' + esc(v) + '"' + (v === S.tPersona ? ' selected' : '') + '>'
            + esc(p.nome) + '</option>';
        }).join('')
      + '</select></div></div>'
      + '<div class="sa-actions">'
      + '<button type="button" class="sa-btn pri" onclick="CTSsuperadmin.toggleTForm()">＋ Nuovo turno</button>'
      + '<button type="button" class="sa-btn" onclick="CTSsuperadmin.exportTurniCsv()">⬇ CSV</button>'
      + '</div></div>';
    if (S.tForm || S.tEdit) h += turnoFormHtml();
    var list = turniFiltered();
    h += '<div class="sa-group-title">' + list.length + ' turni · ' + esc(monthLabel(S.tMese)) + '</div>'
      + '<div class="sa-group">'
      + (list.length ? list.slice(0, 200).map(turnoRow).join('')
        : '<div class="sa-empty">Nessun turno con questi filtri.</div>')
      + '</div>';
    return h;
  }

  var TURNI_SELECT = [
    ['M', 'M — Mattina'], ['ML', 'ML — Mattina lunga'],
    ['P', 'P — Pomeriggio'], ['PL', 'PL — Pomeriggio lungo'],
    ['N', 'N — Notte'], ['S', 'S — Sera'],
    ['OBBM', 'OBBM — Obbligo mattina'], ['OBBP', 'OBBP — Obbligo pomeriggio'],
    ['CM', 'CM — Consorziato mattina'], ['CML', 'CML — Consorziato mattina lungo'],
    ['CP', 'CP — Consorziato pomeriggio'], ['CPL', 'CPL — Consorziato pomeriggio lungo'],
    ['R', 'R — Riposo'], ['L', 'L — Ferie / Licenza'],
    ['PSTUDIO', 'PSTUDIO — Permesso studio'],
    ['RECUPERO ORE', 'RECUPERO ORE — Recupero ore'],
    ['CUSTOM', 'Personalizzato (sigla libera)']
  ];
  function turnoFormHtml() {
    var t = null;
    if (S.tEdit) {
      (S.turni[S.tRep] || []).forEach(function (x) { if (String(x.__id) === S.tEdit) t = x; });
    }
    var pers = personeRep(S.tRep);
    var cod = t ? String(t.codice || t.tipo || '').toUpperCase() : 'M';
    var known = TURNI_SELECT.some(function (x) { return x[0] === cod; });
    var tipoSel = known ? cod : 'CUSTOM';
    var curPid = t ? String(t.pid || '') : (S.tPersona || '');
    var orario = String((t && t.orario) || '');
    var inQ = '', outQ = '';
    if (orario.indexOf('-') > 0) {
      inQ = orario.split('-')[0].trim();
      outQ = orario.split('-')[1].trim();
    }
    var h = '<div class="sa-group"><div class="sa-h">' + (t ? '✏️ Modifica turno' : '＋ Nuovo turno') + '</div>';
    h += '<div class="sa-field" style="margin-top:8px"><label class="sa-lbl">Persona</label>'
      + '<select class="sa-sel" id="sa-t-pers">'
      + pers.map(function (p) {
          var selAttrs = (curPid && (curPid === p.pid || curPid === p.uid)) ? ' selected' : '';
          return '<option value="' + esc(p.pid) + '" data-uid="' + esc(p.uid) + '" data-nome="'
            + esc(p.nome) + '"' + selAttrs + '>' + esc((p.grado ? p.grado + ' ' : '') + p.nome) + '</option>';
        }).join('')
      + '</select></div>'
      + '<div class="sa-line2">'
      + '<div class="sa-field"><label class="sa-lbl">Data</label>'
      + '<input class="sa-in" type="date" id="sa-t-data" value="'
      + esc(isoDate(t && t.data) || (S.tMese ? S.tMese + '-01' : todayIso())) + '"></div>'
      + '<div class="sa-field"><label class="sa-lbl">Tipo turno</label>'
      + '<select class="sa-sel" id="sa-t-tipo">'
      + TURNI_SELECT.map(function (x) {
          return '<option value="' + esc(x[0]) + '"' + (x[0] === tipoSel ? ' selected' : '') + '>'
            + esc(x[1]) + '</option>';
        }).join('')
      + '</select></div></div>'
      + '<div class="sa-line3">'
      + '<div class="sa-field"><label class="sa-lbl">Entrata</label>'
      + '<input class="sa-in" type="time" id="sa-t-in" value="' + esc(inQ) + '"></div>'
      + '<div class="sa-field"><label class="sa-lbl">Uscita</label>'
      + '<input class="sa-in" type="time" id="sa-t-out" value="' + esc(outQ) + '"></div>'
      + '<div class="sa-field"><label class="sa-lbl">Sigla custom</label>'
      + '<input class="sa-in" type="text" id="sa-t-cod" maxlength="14" placeholder="es. SERVIZIO"'
      + ' value="' + esc(tipoSel === 'CUSTOM' ? cod : '') + '"></div>'
      + '</div>'
      + '<div class="sa-line2">'
      + '<div class="sa-field"><label class="sa-lbl">Caserma consorziata</label>'
      + '<input class="sa-in" type="text" id="sa-t-cas" placeholder="solo CM/CML/CP/CPL"'
      + ' value="' + esc((t && t.consorziataCaserma) || '') + '"></div>'
      + '<div class="sa-field"><label class="sa-lbl">Collega consorziato</label>'
      + '<input class="sa-in" type="text" id="sa-t-col" placeholder="solo CM/CML/CP/CPL"'
      + ' value="' + esc((t && t.consorziataCollega) || '') + '"></div>'
      + '</div>'
      + '<div class="sa-field"><label class="sa-lbl">Note</label>'
      + '<input class="sa-in" type="text" id="sa-t-note" value="' + esc((t && t.note) || '') + '"></div>'
      + '<div class="sa-actions">'
      + '<button type="button" class="sa-btn pri" onclick="CTSsuperadmin.salvaTurno()">💾 Salva turno</button>'
      + '<button type="button" class="sa-btn" onclick="CTSsuperadmin.annullaTurno()">Annulla</button>'
      + '</div></div>';
    return h;
  }
  function salvaTurno() {
    var rep = S.tRep;
    if (!rep) { toast('Seleziona un reparto', 'err'); return; }
    var sel = byId('sa-t-pers');
    if (!sel || !sel.value) { toast('Seleziona una persona', 'err'); return; }
    var opt = sel.options[sel.selectedIndex];
    var pid = String(sel.value);
    var uid = opt ? String(opt.getAttribute('data-uid') || '') : '';
    var pnome = opt ? String(opt.getAttribute('data-nome') || '') : '';
    var dataIso = isoDate(val('sa-t-data'));
    if (!dataIso) { toast('Inserisci la data del turno', 'err'); return; }
    var selTipo = val('sa-t-tipo');
    var cod = selTipo === 'CUSTOM' ? String(val('sa-t-cod')).trim().toUpperCase() : selTipo;
    if (!cod) { toast('Inserisci la sigla del turno', 'err'); return; }
    var inQ = val('sa-t-in'), outQ = val('sa-t-out');
    var preset = ORARI_PRESET[cod] || ['', ''];
    if (!inQ) inQ = preset[0];
    if (!outQ) outQ = preset[1];
    var orario = (inQ && outQ) ? (inQ + '-' + outQ) : cod;
    var lav = isLavorativo({ codice: cod });
    var existing = null;
    (S.turni[rep] || []).forEach(function (x) {
      if (S.tEdit && String(x.__id) === S.tEdit) existing = x;
    });
    var body = {
      id: (existing && existing.id != null) ? existing.id : Date.now(),
      pid: pid, pnome: pnome, data: dataIso,
      tipo: TIPO_CANON[cod] || 'custom', codice: cod, orario: orario,
      note: val('sa-t-note').trim(),
      categoria_evento: lav ? 'servizio' : 'personale',
      lavorativo: lav
    };
    if (uid) { body.uid = uid; body.ownerUid = uid; }
    if (['CM','CML','CP','CPL'].indexOf(cod) !== -1) {
      var cas = val('sa-t-cas').trim(), col = val('sa-t-col').trim();
      if (cas) body.consorziataCaserma = cas;
      if (col) body.consorziataCollega = col;
    }
    if (cod === 'RECUPERO ORE') {
      body.tipo = 'licenza'; body.recuperoOre = true;
      body.categoria_evento = 'personale'; body.lavorativo = false;
    }
    var docId = (existing && existing.__id) ? String(existing.__id) : String(body.id);
    saveOne(body, false, 'reparti', rep, 'turni', docId).then(function () {
      logAction(existing ? 'Modifica turno' : 'Nuovo turno',
        rep + ' · ' + dataIso + ' · ' + cod + ' · ' + (pnome || pid));
      S.tEdit = ''; S.tForm = false;
      toast('Turno salvato', 'ok'); haptic('success');
      return loadTurni(rep).then(render);
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function eliminaTurno(id) {
    var rep = S.tRep;
    confirmIos('Eliminare questo turno?',
      { title: 'Elimina turno', ico: '🗑', ok: 'Elimina', danger: true }).then(function (ok) {
      if (!ok) return;
      return deleteOne('reparti', rep, 'turni', id).then(function () {
        logAction('Eliminazione turno', rep + ' · ' + id);
        toast('Turno eliminato', 'ok');
        S.tEdit = '';
        return loadTurni(rep).then(render);
      });
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }

  /* ── Utility export (CSV / JSON) ────────────────────────────────── */
  function downloadText(filename, mime, text) {
    try {
      var blob = new Blob([text], { type: mime + ';charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click();
      setTimeout(function () {
        try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {}
      }, 1200);
      return true;
    } catch (e) {
      console.error('[SA] download', e);
      toast('Download non disponibile su questo dispositivo', 'err');
      return false;
    }
  }
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function toCsv(rows) {
    return rows.map(function (r) {
      return r.map(csvCell).join(';');
    }).join('\r\n');
  }
  function exportTurniCsv() {
    var list = turniFiltered();
    if (!list.length) { toast('Nessun turno da esportare', 'err'); return; }
    var rows = [['Data', 'Codice', 'Persona', 'Orario', 'Note', 'Caserma consorziata', 'Collega consorziato']];
    list.forEach(function (t) {
      rows.push([isoDate(t.data), String(t.codice || t.tipo || '').toUpperCase(),
        t.pnome || t.pid || '', t.orario || '', t.note || '',
        t.consorziataCaserma || '', t.consorziataCollega || '']);
    });
    var name = 'turni_' + (S.tRep || 'reparto') + '_' + (S.tMese || thisMonth()) + '.csv';
    if (downloadText(name, 'text/csv', toCsv(rows))) {
      logAction('Export CSV turni', S.tRep + ' · ' + S.tMese + ' · ' + list.length + ' righe');
      toast('CSV esportato', 'ok');
    }
  }

  /* ══════════════════════════════════════════════════════════════════
     5 · NOTIFICHE PUSH & CODA
     ══════════════════════════════════════════════════════════════════ */
  function hasToken(u) {
    if (!u) return false;
    if (Array.isArray(u.fcmTokens) && u.fcmTokens.length) return true;
    return !!String(u.fcmToken || '');
  }
  function pushTargets() {
    if (S.pushDest === 'rep' && S.pushRep) {
      return S.users.filter(function (u) { return repIdOf(u) === S.pushRep; });
    }
    if (S.pushDest === 'user' && S.pushUid) {
      return S.users.filter(function (u) { return String(u.uid || u.__id) === S.pushUid; });
    }
    return S.users.filter(function (u) {
      return String(u.uid || u.__id) !== '' && String(u.stato || '') !== 'rejected';
    });
  }
  function pushStatus(p) {
    if (p && (p.errore || p.error)) return 'error';
    if (p && p.inviata === true) return 'sent';
    var at = Date.parse(String((p && (p.scheduleAt || p.creatoIl)) || ''));
    if (!isNaN(at) && at <= Date.now()) return 'sent';
    return 'queue';
  }
  function pushBadge(st) {
    if (st === 'error') return '<span class="sa-bdg err">✕ Errore</span>';
    if (st === 'sent') return '<span class="sa-bdg ok">✓ Inviata</span>';
    return '<span class="sa-bdg warn">⏳ In coda</span>';
  }
  function setPushDest(v) { S.pushDest = String(v || ''); render(); }
  function setPushRep(v) { S.pushRep = String(v || ''); render(); }
  function setPushUid(v) { S.pushUid = String(v || ''); render(); }
  function setPushFilter(v) {
    S.pushFilter = String(v || 'all');
    loadPush().then(function () { if (S.section === 'push') render(); });
  }
  function viewPush() {
    var withToken = S.users.filter(hasToken).length;
    var reps = allReparti().map(function (r) { return r.id; });
    var h = '<div class="sa-group">'
      + '<div class="sa-h">🔔 Notifiche push</div>'
      + '<div class="sa-sub">' + withToken + ' utenti con token FCM attivo · '
      + S.push.length + ' documenti in coda</div>'
      + '<div class="sa-field" style="margin-top:10px"><label class="sa-lbl">Destinatari</label>'
      + '<select class="sa-sel" onchange="CTSsuperadmin.setPushDest(this.value)">'
      + '<option value=""' + (S.pushDest === '' ? ' selected' : '') + '>Tutti gli utenti</option>'
      + '<option value="rep"' + (S.pushDest === 'rep' ? ' selected' : '') + '>Reparto</option>'
      + '<option value="user"' + (S.pushDest === 'user' ? ' selected' : '') + '>Singolo utente</option>'
      + '</select></div>';
    if (S.pushDest === 'rep') {
      if (!S.pushRep) S.pushRep = reps[0] || '';
      h += '<div class="sa-field"><label class="sa-lbl">Reparto</label>'
        + '<select class="sa-sel" onchange="CTSsuperadmin.setPushRep(this.value)">'
        + reps.map(function (r) {
            return '<option value="' + esc(r) + '"' + (r === S.pushRep ? ' selected' : '') + '>'
              + esc(r) + '</option>';
          }).join('')
        + '</select></div>';
    }
    if (S.pushDest === 'user') {
      if (!S.pushUid && S.users.length) S.pushUid = String(S.users[0].uid || S.users[0].__id);
      h += '<div class="sa-field"><label class="sa-lbl">Utente</label>'
        + '<select class="sa-sel" onchange="CTSsuperadmin.setPushUid(this.value)">'
        + S.users.map(function (u) {
            var uid = String(u.uid || u.__id);
            return '<option value="' + esc(uid) + '"' + (uid === S.pushUid ? ' selected' : '') + '>'
              + esc(nomeUtente(u)) + '</option>';
          }).join('')
        + '</select></div>';
    }
    h += '<div class="sa-field"><label class="sa-lbl">Titolo</label>'
      + '<input class="sa-in" type="text" id="sa-pu-tit" placeholder="Titolo notifica"></div>'
      + '<div class="sa-field"><label class="sa-lbl">Messaggio</label>'
      + '<textarea class="sa-ta" id="sa-pu-txt" placeholder="Testo della notifica"></textarea></div>'
      + '<div class="sa-actions"><label class="sa-bdg info" style="gap:6px">'
      + '<input type="checkbox" id="sa-pu-inapp"> Anche notifica in-app</label></div>'
      + '<div class="sa-actions">'
      + '<button type="button" class="sa-btn pri" onclick="CTSsuperadmin.inviaPush()">📤 Invia</button>'
      + '<button type="button" class="sa-btn" onclick="CTSsuperadmin.broadcastTest()">🧪 Broadcast di test</button>'
      + '</div></div>';
    var chips = [
      { id: 'all', label: 'Tutte' }, { id: 'queue', label: 'In coda' },
      { id: 'sent', label: 'Inviate' }, { id: 'error', label: 'Errore' }
    ];
    h += '<div class="sa-group"><div class="sa-h">📥 Coda notifiche</div>'
      + '<div class="sa-nav" style="position:static;padding:6px 0;background:none">'
      + chips.map(function (c) {
          return '<button type="button" class="sa-pill' + (S.pushFilter === c.id ? ' on' : '') + '"'
            + ' onclick="CTSsuperadmin.setPushFilter(\'' + c.id + '\')">' + esc(c.label) + '</button>';
        }).join('')
      + '</div>';
    var list = S.push.filter(function (p) {
      return S.pushFilter === 'all' ? true : pushStatus(p) === S.pushFilter;
    });
    h += list.length ? list.slice(0, 60).map(function (p) {
      var st = pushStatus(p);
      return '<div class="sa-row"><div class="sa-ico">🔔</div>'
        + '<div class="sa-row-main"><div class="sa-row-t">' + esc(String(p.title || '—')) + '</div>'
        + '<div class="sa-row-s">' + esc(String(p.uid || '').slice(0, 10)) + ' · '
        + esc(String(p.scheduleAt || p.creatoIl || '').slice(0, 16).replace('T', ' ')) + '</div></div>'
        + pushBadge(st)
        + (st === 'error'
          ? '<button type="button" class="sa-btn warn sm" onclick="CTSsuperadmin.riaccodaPush(\''
            + esc(String(p.__id)) + '\')">↻</button>' : '')
        + '<button type="button" class="sa-btn dgr sm" onclick="CTSsuperadmin.eliminaPush(\''
        + esc(String(p.__id)) + '\')">🗑</button></div>';
    }).join('') : '<div class="sa-empty">Nessuna notifica con questo filtro.</div>';
    h += '</div>';
    /* §64 — controllo totale della coda + riprogrammazione su tutti i device */
    h += '<div class="sa-group"><div class="sa-h">🧹 Coda &amp; Riprogrammazione</div>'
      + '<div class="sa-sub">Operazioni globali: svuota la coda su Firestore oppure forza '
      + 'tutti i dispositivi a rigenerare le notifiche locali.</div>'
      + '<div class="sa-actions">'
      + '<button type="button" class="sa-btn dgr" onclick="CTSsuperadmin.svuotaCodaPush()">'
      + '🗑 Svuota tutte le notifiche in coda</button>'
      + '<button type="button" class="sa-btn pri" onclick="CTSsuperadmin.forzaResyncNotif()">'
      + '🔄 Forza riprogrammazione su tutti i dispositivi</button>'
      + '</div>'
      + '<div class="sa-note" id="sa-push-info">In coda: <strong>' + S.push.filter(function (p) {
          return pushStatus(p) === 'queue';
        }).length + '</strong> · inviate: <strong>' + S.push.filter(function (p) {
          return pushStatus(p) === 'sent';
        }).length + '</strong> · errori: <strong>' + S.push.filter(function (p) {
          return pushStatus(p) === 'error';
        }).length + '</strong></div></div>';
    return h;
  }

  /* Svuota l'intera collezione notifiche_push (doppia conferma implicita) */
  function svuotaCodaPush() {
    confirmIos('Eliminare TUTTE le notifiche presenti in coda (notifiche_push)? L\'operazione è irreversibile.',
      { title: 'Svuota coda push', ico: '🗑', ok: 'Svuota', danger: true }).then(function (ok) {
      if (!ok) return;
      return listColl('notifiche_push').then(function (l) {
        var jobs = l.map(function (p) {
          return deleteOne('notifiche_push', String(p.__id)).catch(function () {});
        });
        return Promise.all(jobs).then(function () {
          S.push = [];
          logAction('Svuota coda notifiche_push', l.length + ' documenti eliminati');
          toast('🗑 Coda svuotata (' + l.length + ')', 'ok');
          if (S.section === 'push') render();
          loadPush().then(function () { if (S.section === 'push') render(); });
        });
      });
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }

  /* Forza tutti i client a rigenerare le notifiche locali */
  function forzaResyncNotif() {
    confirmIos('Forzare tutti i dispositivi a rigenerare le notifiche locali (turni + agenda)?',
      { title: 'Riprogramma notifiche', ico: '🔄', ok: 'Riprogramma' }).then(function (ok) {
      if (!ok) return;
      return saveOne({ forceNotifResyncTs: Date.now() }, true, 'config', 'app').then(function () {
        logAction('Forza riprogrammazione notifiche', 'forceNotifResyncTs aggiornato');
        toast('🔄 Riprogrammazione inviata a tutti i dispositivi', 'ok');
        if (S.section === 'push') render();
      });
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }

  function sendPushTo(targets, tit, txt, inApp, repScope) {
    var jobs = targets.map(function (u) {
      var uid = String(u.uid || u.__id || '');
      if (!uid) return Promise.resolve();
      var seed = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      var docId = 'sa_' + uid.slice(0, 8) + '_' + seed;
      var body = {
        uid: uid, title: tit, body: txt,
        scheduleAt: new Date().toISOString(),
        inviata: false, creatoIl: new Date().toISOString(),
        da: 'Console Superadmin'
      };
      if (repScope) body.reparto = repScope;
      var ops = [saveOne(body, false, 'notifiche_push', docId).catch(function () {})];
      if (inApp) {
        var nid = String(Date.now() + Math.random());
        ops.push(saveOne({
          id: nid, tipo: 'sistema', titolo: tit, sub: txt, ico: '📢',
          colore: 'var(--blue)', ts: new Date().toISOString(), letta: false
        }, false, 'utenti', uid, 'notifiche', nid).catch(function () {}));
      }
      return Promise.all(ops);
    });
    return Promise.all(jobs);
  }
  function inviaPush() {
    var tit = val('sa-pu-tit').trim();
    var txt = val('sa-pu-txt').trim();
    if (!tit) { toast('Inserisci un titolo', 'err'); return; }
    var targets = pushTargets();
    if (!targets.length) { toast('Nessun destinatario', 'err'); return; }
    var el = byId('sa-pu-inapp');
    var inApp = el ? !!el.checked : false;
    var repScope = (S.pushDest === 'rep') ? S.pushRep : '';
    confirmIos('Inviare la notifica a <strong>' + targets.length + '</strong> utenti?',
      { title: 'Invio notifica', ico: '🔔', ok: 'Invia' }).then(function (ok) {
      if (!ok) return;
      return sendPushTo(targets, tit, txt, inApp, repScope).then(function () {
        logAction('Invio notifica push', targets.length + ' destinatari · ' + tit);
        toast('Notifica inviata a ' + targets.length + ' utenti', 'ok'); haptic('success');
        return loadPush().then(render);
      });
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function broadcastTest() {
    var me = userById(SA_UID) || { uid: SA_UID };
    sendPushTo([me], '🧪 Test Console Superadmin', 'Broadcast di test ricevuto correttamente.', true, '')
      .then(function () {
        logAction('Broadcast di test', 'UID ' + SA_UID);
        toast('Broadcast di test inviato', 'ok');
        return loadPush().then(render);
      }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function riaccodaPush(id) {
    var patch = {
      inviata: false, errore: null, error: null,
      scheduleAt: new Date().toISOString(), riaccodataIl: new Date().toISOString()
    };
    saveOne(patch, true, 'notifiche_push', id).then(function () {
      logAction('Riaccoda notifica', id);
      toast('Notifica riaccodata', 'ok');
      return loadPush().then(render);
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function eliminaPush(id) {
    deleteOne('notifiche_push', id).then(function () {
      S.push = S.push.filter(function (p) { return String(p.__id) !== String(id); });
      logAction('Elimina notifica', id);
      toast('Notifica eliminata', 'ok'); render();
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }

  /* ══════════════════════════════════════════════════════════════════
     5b · RICHIESTE RESET PASSWORD (§56)
     Approva → sendPasswordResetEmail (Firebase) + stato 'inviata'
     Ignora  → archivia (stato 'ignorata'), eliminabile dallo storico
     ══════════════════════════════════════════════════════════════════ */
  function resetBadgeStato(st) {
    var s = String(st || 'pending');
    if (s === 'inviata') return '<span class="sa-bdg ok">✓ Inviata</span>';
    if (s === 'ignorata') return '<span class="sa-bdg">archiviata</span>';
    return '<span class="sa-bdg err">⏳ In attesa</span>';
  }
  function viewReset() {
    var pend = S.reset.filter(function (x) { return String(x.stato || '') === 'pending'; });
    var altri = S.reset.filter(function (x) { return String(x.stato || '') !== 'pending'; });
    var h = '<div class="sa-group"><div class="sa-h">🔑 Richieste Reset Password</div>'
      + '<div class="sa-sub">' + pend.length + ' in attesa · ' + altri.length + ' gestite. '
      + "L'approvazione invia l'email ufficiale Firebase: l'utente imposta e conferma la nuova password.</div>"
      + '<div class="sa-actions"><button type="button" class="sa-btn"'
      + ' onclick="CTSsuperadmin.refreshReset()">⟳ Aggiorna</button></div>';
    h += '<div class="sa-group-title">In attesa</div>';
    h += pend.length ? pend.map(function (r) {
      var quando = String(r.ts || '').replace('T', ' ').slice(0, 16);
      return '<div class="sa-row" style="flex-wrap:wrap"><div class="sa-ico">🔑</div>'
        + '<div class="sa-row-main"><div class="sa-row-t">' + esc(String(r.email || '—')) + '</div>'
        + '<div class="sa-row-s">' + esc(String(r.nomeRichiedente || '—'))
        + (quando ? ' · ' + esc(quando) : '') + '</div></div>'
        + resetBadgeStato(r.stato)
        + '<div class="sa-actions" style="width:100%;margin-top:6px">'
        + '<button type="button" class="sa-btn ok" onclick="CTSsuperadmin.resetApprova(\''
        + esc(String(r.__id)) + '\')">🔑 Approva e invia reset</button>'
        + '<button type="button" class="sa-btn dgr" onclick="CTSsuperadmin.resetIgnora(\''
        + esc(String(r.__id)) + '\')">🗑 Ignora</button>'
        + '</div></div>';
    }).join('') : '<div class="sa-empty">Nessuna richiesta in attesa.</div>';
    h += '<div class="sa-group-title">Storico</div>';
    h += altri.length ? altri.slice(0, 30).map(function (r) {
      var quando = String(r.inviatoIl || r.ignorataIl || r.ts || '').replace('T', ' ').slice(0, 16);
      return '<div class="sa-row"><div class="sa-ico">🗂️</div>'
        + '<div class="sa-row-main"><div class="sa-row-t">' + esc(String(r.email || '—')) + '</div>'
        + '<div class="sa-row-s">' + esc(quando) + '</div></div>'
        + resetBadgeStato(r.stato)
        + '<button type="button" class="sa-btn dgr sm" onclick="CTSsuperadmin.resetElimina(\''
        + esc(String(r.__id)) + '\')">🗑</button></div>';
    }).join('') : '<div class="sa-note">Nessuna richiesta gestita.</div>';
    h += '</div>';
    return h;
  }
  function refreshReset() {
    loadReset().then(function () { if (S.section === 'reset') render(); });
  }
  function resetApprova(id) {
    var req = null;
    S.reset.forEach(function (x) { if (String(x.__id) === String(id)) req = x; });
    if (!req) return;
    var email = String(req.email || '').trim();
    if (!email) { toast('Email mancante nella richiesta', 'err'); return; }
    confirmIos("Inviare l'email di reset password a <strong>" + esc(email) + '</strong>?',
      { title: 'Invia reset', ico: '🔑', ok: 'Invia' }).then(function (ok) {
      if (!ok) return;
      return import('https://www.gstatic.com/firebasejs/11.8.1/firebase-auth.js')
        .then(function (m) {
          if (!window._fbAuth) throw new Error('Auth non disponibile');
          return m.sendPasswordResetEmail(window._fbAuth, email);
        })
        .then(function () {
          return saveOne({
            stato: 'inviata',
            inviatoIl: new Date().toISOString(),
            inviatoDa: SA_UID
          }, true, 'richieste_reset', id);
        })
        .then(function () {
          logAction('Reset password inviato', email);
          toast('Email di reset inviata a ' + email, 'ok');
          haptic('success');
          return loadReset();
        })
        .then(function () { if (S.section === 'reset') render(); });
    }).catch(function (e) {
      console.error('[SA] reset', e);
      var msg = (e && e.message) ? e.message : 'Invio non riuscito';
      if (e && e.code === 'auth/user-not-found') msg = 'Nessun account Firebase con questa email.';
      if (e && e.code === 'auth/invalid-email') msg = 'Email non valida.';
      toast('Reset non inviato: ' + msg, 'err');
    });
  }
  function resetIgnora(id) {
    confirmIos('Archiviare questa richiesta senza inviare l\'email?',
      { title: 'Ignora richiesta', ico: '🗑', ok: 'Archivia' }).then(function (ok) {
      if (!ok) return;
      return saveOne({ stato: 'ignorata', ignorataIl: new Date().toISOString() }, true, 'richieste_reset', id)
        .then(function () {
          logAction('Richiesta reset archiviata', String(id));
          toast('Richiesta archiviata', 'ok');
          return loadReset();
        }).then(function () { if (S.section === 'reset') render(); });
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function resetElimina(id) {
    confirmIos('Eliminare definitivamente questa richiesta?',
      { title: 'Elimina richiesta', ico: '🗑', ok: 'Elimina', danger: true }).then(function (ok) {
      if (!ok) return;
      return deleteOne('richieste_reset', id).then(function () {
        S.reset = S.reset.filter(function (x) { return String(x.__id) !== String(id); });
        logAction('Richiesta reset eliminata', String(id));
        toast('Richiesta eliminata', 'ok');
        return loadReset();
      }).then(function () { if (S.section === 'reset') render(); });
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }

  /* ══════════════════════════════════════════════════════════════════
     5c · SEGNALAZIONI BUG / CONSIGLI (§64)
     ══════════════════════════════════════════════════════════════════ */
  function segBadge(st) {
    return String(st || 'aperta') === 'aperta'
      ? '<span class="sa-bdg warn">🐛 Aperta</span>'
      : '<span class="sa-bdg ok">✓ Risolta</span>';
  }
  function segTipoLabel(t) {
    var k = String(t || 'bug');
    if (k === 'consiglio') return '💡 Consiglio / Idea';
    if (k === 'altro') return '💬 Altro';
    return '🐛 Bug / Problema';
  }
  function viewSegnalazioni() {
    var f = S.segFilter || 'aperta';
    var list = S.segnalazioni.filter(function (x) {
      var st = String(x.stato || 'aperta');
      if (f === 'all') return true;
      return f === 'aperta' ? st === 'aperta' : st !== 'aperta';
    });
    var h = '<div class="sa-group"><div class="sa-h">🐛 Segnalazioni &amp; Consigli</div>'
      + '<div class="sa-sub">' + S.segPending + ' aperte · ' + S.segnalazioni.length + ' totali. '
      + 'Inviate dagli utenti da Impostazioni → Info.</div>'
      + '<div class="sa-nav" style="position:static;padding:8px 0 0;background:none">'
      + [['aperta', 'Aperte'], ['risolta', 'Risolte'], ['all', 'Tutte']].map(function (c) {
          return '<button type="button" class="sa-pill' + (f === c[0] ? ' on' : '') + '"'
            + ' onclick="CTSsuperadmin.segFiltro(\'' + c[0] + '\')">' + esc(c[1]) + '</button>';
        }).join('')
      + '</div>'
      + '<div class="sa-actions"><button type="button" class="sa-btn"'
      + ' onclick="CTSsuperadmin.refreshSeg()">⟳ Aggiorna</button></div></div>';
    h += '<div class="sa-group-title">' + list.length + ' segnalazioni</div>';
    h += list.length ? list.map(function (r) {
      var quando = String(r.ts || '').replace('T', ' ').slice(0, 16);
      var chi = String(r.nome || '').trim() || String(r.uid || '').slice(0, 10);
      var tp = String(r.tipo || 'bug');
      var ico = tp === 'consiglio' ? '💡' : (tp === 'altro' ? '💬' : '🐛');
      var aperta = String(r.stato || 'aperta') === 'aperta';
      return '<div class="sa-group" style="margin-bottom:12px">'
        + '<div class="sa-row" style="border:0;background:transparent;padding:0 0 8px">'
        + '<div class="sa-ico">' + ico + '</div>'
        + '<div class="sa-row-main"><div class="sa-row-t">' + esc(segTipoLabel(tp)) + '</div>'
        + '<div class="sa-row-s">' + esc(chi)
        + (r.grado ? ' · ' + esc(String(r.grado)) : '')
        + (r.reparto ? ' · ' + esc(String(r.reparto)) : '')
        + (quando ? ' · ' + esc(quando) : '') + '</div></div>'
        + segBadge(r.stato) + '</div>'
        + '<div class="sa-note" style="white-space:pre-wrap">' + esc(String(r.messaggio || '')) + '</div>'
        + '<div class="sa-note">Versione app: <strong>' + esc(String(r.versioneApp || '—')) + '</strong>'
        + (r.userAgent ? '<br>Dispositivo: ' + esc(String(r.userAgent)) : '') + '</div>'
        + '<div class="sa-actions">'
        + (aperta
            ? '<button type="button" class="sa-btn ok" onclick="CTSsuperadmin.segRisolvi(\''
              + esc(String(r.__id)) + '\')">✅ Segna come risolta</button>'
            : '<button type="button" class="sa-btn" onclick="CTSsuperadmin.segRiapri(\''
              + esc(String(r.__id)) + '\')">↩ Riapri</button>')
        + '<button type="button" class="sa-btn dgr" onclick="CTSsuperadmin.segElimina(\''
        + esc(String(r.__id)) + '\')">🗑 Elimina</button>'
        + '</div></div>';
    }).join('') : '<div class="sa-group"><div class="sa-empty">Nessuna segnalazione con questo filtro.</div></div>';
    return h;
  }
  function segFiltro(f) { S.segFilter = String(f || 'aperta'); render(); }
  function refreshSeg() {
    loadSegnalazioni().then(function () { if (S.section === 'segnalazioni') render(); });
  }
  function segSetStato(id, stato) {
    return saveOne({ stato: stato, risoltaIl: new Date().toISOString() }, true, 'segnalazioni', id)
      .then(function () {
        logAction('Segnalazione → ' + stato, String(id));
        toast(stato === 'risolta' ? '✅ Segnalazione risolta' : '↩ Segnalazione riaperta', 'ok');
        return loadSegnalazioni();
      }).then(function () {
        if (S.section === 'segnalazioni') render();
      }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function segRisolvi(id) { segSetStato(id, 'risolta'); }
  function segRiapri(id) { segSetStato(id, 'aperta'); }
  function segElimina(id) {
    confirmIos('Eliminare definitivamente questa segnalazione?',
      { title: 'Elimina segnalazione', ico: '🗑', ok: 'Elimina', danger: true }).then(function (ok) {
      if (!ok) return;
      return deleteOne('segnalazioni', id).then(function () {
        S.segnalazioni = S.segnalazioni.filter(function (x) { return String(x.__id) !== String(id); });
        logAction('Segnalazione eliminata', String(id));
        toast('Segnalazione eliminata', 'ok');
        return loadSegnalazioni();
      }).then(function () {
        if (S.section === 'segnalazioni') render();
      });
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }

  /* ══════════════════════════════════════════════════════════════════
     6 · TELECOMANDO GLOBALE (config/app)
     ══════════════════════════════════════════════════════════════════ */
  function viewRemote() {
    var r = S.remote || {};
    var h = '<div class="sa-group">'
      + '<div class="sa-h">🎛️ Telecomando globale</div>'
      + '<div class="sa-sub">Documento <code>config/app</code> · effetto immediato su tutti i client.</div>'
      + '<div class="sa-group-title">📣 Banner globale</div>'
      + '<div class="sa-field"><label class="sa-lbl">Testo del banner</label>'
      + '<textarea class="sa-ta" id="sa-rc-btxt" placeholder="es. Nuova circolare disponibile">'
      + esc(r.bannerTesto || '') + '</textarea></div>'
      + '<div class="sa-line2">'
      + '<div class="sa-field"><label class="sa-lbl">Tipo</label>'
      + '<select class="sa-sel" id="sa-rc-btipo">'
      + ['info', 'warn', 'danger'].map(function (t) {
          return '<option value="' + t + '"' + ((r.bannerTipo || 'info') === t ? ' selected' : '') + '>'
            + t + '</option>';
        }).join('')
      + '</select></div>'
      + '<div class="sa-field"><label class="sa-lbl">Stato</label>'
      + '<label class="sa-bdg ' + (r.bannerAttivo ? 'ok' : '') + '" style="gap:6px;min-height:44px">'
      + '<input type="checkbox" id="sa-rc-batt"' + (r.bannerAttivo ? ' checked' : '') + '> Attivo</label>'
      + '</div></div>'
      + '<div class="sa-actions"><button type="button" class="sa-btn pri"'
      + ' onclick="CTSsuperadmin.salvaBanner()">💾 Salva banner</button></div>';
    h += '<div class="sa-group-title">🚧 Modalità manutenzione</div>'
      + '<div class="sa-sub">Blocca tutti gli utenti con una schermata pulita. Il Superadmin continua a entrare.</div>'
      + '<div class="sa-field"><label class="sa-lbl">Messaggio</label>'
      + '<input class="sa-in" type="text" id="sa-rc-mmsg" value="' + esc(r.manutenzioneMsg || '')
      + '" placeholder="Stiamo aggiornando C-Turni…"></div>'
      + '<div class="sa-actions"><label class="sa-bdg ' + (r.manutenzione ? 'err' : '') + '" style="gap:6px">'
      + '<input type="checkbox" id="sa-rc-maint"' + (r.manutenzione ? ' checked' : '') + '> Manutenzione attiva</label></div>'
      + '<div class="sa-actions"><button type="button" class="sa-btn warn"'
      + ' onclick="CTSsuperadmin.salvaManutenzione()">💾 Salva manutenzione</button></div>';
    h += '<div class="sa-group-title">⟳ Forza ricarica client</div>'
      + '<div class="sa-sub">I client con una copia vecchia si ricaricano una sola volta (anti-loop).</div>'
      + '<div class="sa-note">Ultimo timestamp: <strong>'
      + esc(r.forceReloadTs ? new Date(Number(r.forceReloadTs)).toLocaleString('it-IT') : 'mai inviato')
      + '</strong></div>'
      + '<div class="sa-actions"><button type="button" class="sa-btn pri"'
      + ' onclick="CTSsuperadmin.forzaRicarica()">⟳ Forza ricarica ora</button></div>';
    /* §61 — simulatore festività (solo su questo dispositivo) */
    var festOpts = [
      ['', 'Automatico (data reale)'],
      ['natale', 'Natale'],
      ['capodanno', 'Capodanno (23:59)'],
      ['pasqua', 'Pasqua'],
      ['liberazione', '🇮🇹 25 Aprile (Liberazione)'],
      ['5giu', "5 Giugno (Festa dell'Arma)"],
      ['san_giovanni_gualberto', '🌲 San Giovanni Gualberto (12 Lug)'],
      ['ferragosto', 'Ferragosto'],
      ['halloween', 'Halloween'],
      ['festa_albero', "🌳 Festa dell'Albero (21 Nov)"]
    ];
    var curPrev = '';
    var curName = '—';
    var festOn = true;
    try {
      curPrev = (window.ctFestivita && window.ctFestivita.getPreview()) || '';
      var st = window.ctFestivita ? window.ctFestivita.getActive() : null;
      curName = (st && st.name) ? st.name : 'nessuna';
      festOn = window.ctFestivita ? window.ctFestivita.isEnabled() : true;
    } catch (e) {}
    h += '<div class="sa-group-title">🎭 Simula Festività (solo sul mio dispositivo)</div>'
      + '<div class="sa-sub">Aggiorna subito Dashboard e Carabiniere Runner per testare skin ed effetti.</div>'
      + '<div class="sa-field" style="margin-top:8px"><label class="sa-lbl">Festività</label>'
      + '<select class="sa-sel" onchange="CTSsuperadmin.setFestPreview(this.value)">'
      + festOpts.map(function (o) {
          return '<option value="' + esc(o[0]) + '"' + (o[0] === curPrev ? ' selected' : '') + '>'
            + esc(o[1]) + '</option>';
        }).join('')
      + '</select></div>'
      + '<div class="sa-note">Rilevata ora: <strong>' + esc(curName) + '</strong>'
      + (festOn ? '' : ' · effetti disattivati dal toggle utente') + '</div>';
    h += '</div>';
    return h;
  }
  function setFestPreview(v) {
    var CF = window.ctFestivita;
    if (!CF) { toast('Motore festività non disponibile', 'err'); return; }
    try { CF.setPreview(v || 'auto'); } catch (e) {}
    var st = null;
    try { st = CF.getActive(); } catch (e) {}
    var label = v ? ((st && st.name) || v) : 'data reale';
    logAction('Simulazione festività', (v || 'auto') + ' → ' + label);
    /* §64 — aggiorna SUBITO Dashboard (badge, accessorio, accenti) e Runner */
    try { if (typeof aggiornaHeroCard === 'function') aggiornaHeroCard(); } catch (e) {}
    try { if (typeof _festAggiornaHero === 'function') _festAggiornaHero(); } catch (e) {}
    try { if (typeof _festAvaApply === 'function') _festAvaApply(); } catch (e) {}
    toast(v ? ('🎭 Festività simulata: ' + label) : '🎭 Festività automatica (data reale)', 'ok');
    haptic('light');
    if (S.section === 'remote') render();
  }
  function afterConfigSave(msg, azione, dettaglio) {
    logAction(azione, dettaglio || '');
    toast(msg, 'ok'); haptic('success');
    if (typeof window._saBoot === 'function') { try { window._saBoot(); } catch (e) {} }
    return loadCfg().then(function () { if (S.section === 'remote') render(); });
  }
  function salvaBanner() {
    var testo = val('sa-rc-btxt').trim();
    var tipo = val('sa-rc-btipo') || 'info';
    var el = byId('sa-rc-batt');
    var attivo = el ? !!el.checked : false;
    if (attivo && !testo) { toast('Scrivi il testo del banner', 'err'); return; }
    saveOne({
      bannerAttivo: attivo && !!testo, bannerTesto: testo, bannerTipo: tipo,
      bannerAggiornatoIl: new Date().toISOString()
    }, true, 'config', 'app').then(function () {
      S.remote.bannerTesto = testo; S.remote.bannerTipo = tipo; S.remote.bannerAttivo = attivo && !!testo;
      afterConfigSave('Banner aggiornato', 'Telecomando: banner',
        (attivo ? 'ON' : 'OFF') + ' · ' + tipo + ' · ' + testo.slice(0, 60));
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function salvaManutenzione() {
    var el = byId('sa-rc-maint');
    var on = el ? !!el.checked : false;
    var msg = val('sa-rc-mmsg').trim();
    saveOne({
      manutenzione: on, manutenzioneMsg: msg,
      manutenzioneAggiornataIl: new Date().toISOString()
    }, true, 'config', 'app').then(function () {
      S.remote.manutenzione = on; S.remote.manutenzioneMsg = msg;
      afterConfigSave(on ? 'Manutenzione ATTIVA' : 'Manutenzione disattivata',
        'Telecomando: manutenzione', (on ? 'ON' : 'OFF') + ' · ' + msg.slice(0, 60));
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function forzaRicarica() {
    var ts = Date.now();
    confirmIos('Forzare la ricarica di tutti i client?<br><small>Ogni dispositivo si ricaricherà una volta.</small>',
      { title: 'Forza ricarica', ico: '⟳', ok: 'Forza' }).then(function (ok) {
      if (!ok) return;
      return saveOne({ forceReloadTs: ts, forceReloadIl: new Date(ts).toISOString() }, true, 'config', 'app')
        .then(function () {
          S.remote.forceReloadTs = ts;
          afterConfigSave('Forza ricarica inviata', 'Telecomando: forceReload', String(ts));
        });
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }

  /* ══════════════════════════════════════════════════════════════════
     7 · DIAGNOSTICA, MANUTENZIONE & AUDIT LOG
     ══════════════════════════════════════════════════════════════════ */
  function orfani() {
    var out = [];
    S.users.forEach(function (u) {
      var st = String(u.stato || '');
      if (st !== 'pending' && st !== 'pending_com') return;
      var rep = repIdOf(u);
      if (!rep || rep.indexOf('privato_') === 0) return;
      var docEsiste = S.reparti.some(function (r) { return String(r.__id) === rep; });
      var comandoOk = S.users.some(function (x) {
        return String(x.uid || x.__id) !== String(u.uid || u.__id) && repIdOf(x) === rep &&
          String(x.stato || '') === 'approved' &&
          (String(x.ruolo || '') === 'comandante' || String(x.ruolo || '') === 'vice');
      });
      if (!docEsiste || !comandoOk) out.push(u);
    });
    return out;
  }
  function viewDiag() {
    var orf = orfani();
    var h = '<div class="sa-group"><div class="sa-h">🔧 Diagnostica</div>'
      + '<div class="sa-sub">Riparazioni rapide, pulizie programmate, export e audit log.</div>';
    h += '<div class="sa-group-title">🚑 Reparti orfani (1-Click)</div>';
    h += orf.length ? orf.slice(0, 12).map(function (u) {
      var rep = repIdOf(u);
      var docEsiste = S.reparti.some(function (r) { return String(r.__id) === rep; });
      return '<div class="sa-row"><div class="sa-ico">🚑</div><div class="sa-row-main">'
        + '<div class="sa-row-t">' + esc(nomeUtente(u)) + '</div>'
        + '<div class="sa-row-s">' + esc(rep) + ' · ' + esc(String(u.stato || ''))
        + (docEsiste ? '' : ' · documento reparto assente') + '</div></div>'
        + '<button type="button" class="sa-btn ok sm" onclick="CTSsuperadmin.riparaOrfano(\''
        + esc(String(u.uid || u.__id)) + '\')">🔧 Ripara</button></div>';
    }).join('') : '<div class="sa-note">Nessun reparto orfano rilevato.</div>';
    h += '<div class="sa-group-title">🧹 Manutenzione</div>'
      + '<div class="sa-actions">'
      + '<button type="button" class="sa-btn warn" onclick="CTSsuperadmin.puliziaTurniVecchi()">🗓 Turni &gt; 6 mesi</button>'
      + '<button type="button" class="sa-btn warn" onclick="CTSsuperadmin.puliziaPushVecchie()">🔔 Push &gt; 7 giorni</button>'
      + '</div>'
      + '<div class="sa-group-title">⬇ Export &amp; backup</div>'
      + '<div class="sa-actions">'
      + '<button type="button" class="sa-btn" onclick="CTSsuperadmin.exportUtentiCsv()">👥 Utenti CSV</button>'
      + '<button type="button" class="sa-btn" onclick="CTSsuperadmin.exportSensibiliCsv()">🔐 Dati sensibili CSV</button>'
      + '<button type="button" class="sa-btn pri" onclick="CTSsuperadmin.backupJson()">💾 Backup JSON</button>'
      + '</div></div>';
    h += '<div class="sa-group"><div class="sa-h">🧾 Audit log</div>'
      + '<div class="sa-sub">Ultime azioni eseguite dalla Console (' + S.log.length + ').</div>'
      + '<div class="sa-actions"><button type="button" class="sa-btn sm"'
      + ' onclick="CTSsuperadmin.aggiornaLog()">⟳ Aggiorna log</button></div>';
    h += S.log.length ? S.log.slice(0, 40).map(function (l) {
      var ts = String(l.ts || '').replace('T', ' ').slice(0, 16);
      return '<div class="sa-row" style="margin-top:6px"><div class="sa-ico">🧾</div>'
        + '<div class="sa-row-main"><div class="sa-row-t">' + esc(String(l.azione || '—')) + '</div>'
        + '<div class="sa-row-s">' + esc(ts) + ' · ' + esc(String(l.dettaglio || '')) + '</div></div></div>';
    }).join('') : '<div class="sa-note">Nessuna azione registrata.</div>';
    h += '</div>';
    return h;
  }
  function aggiornaLog() {
    loadLog().then(function () { if (S.section === 'diag') render(); });
  }
  function riparaOrfano(uid) {
    var u = userById(uid);
    if (!u) return;
    var rep = repIdOf(u);
    if (!rep) { toast('Utente senza reparto', 'err'); return; }
    confirmIos('Riparare <strong>' + esc(nomeUtente(u)) + '</strong> come primo comandante di <strong>'
      + esc(rep) + '</strong>?<br><small>Il documento reparto viene creato se assente.</small>',
      { title: 'Ripara reparto orfano', ico: '🔧', ok: 'Ripara' }).then(function (ok) {
      if (!ok) return;
      var existDoc = null;
      S.reparti.forEach(function (r) { if (String(r.__id) === rep) existDoc = r; });
      var ops = [
        saveOne({ stato: 'approved', ruolo: 'comandante' }, true, 'utenti', uid),
        saveOne({
          uid: uid, email: u.email || '', nome: u.nome || '', cognome: u.cognome || '',
          grado: u.grado || '', ruolo: 'comandante', stato: 'approved', reparto: rep
        }, true, 'reparti', rep, 'utenti', uid)
      ];
      if (!existDoc) {
        ops.push(saveOne({
          nome: rep, createdBy: uid, creatoIl: new Date().toISOString(),
          creatoDaConsole: true, riparatoDaSuperadmin: true
        }, true, 'reparti', rep));
      }
      return Promise.all(ops).then(function () {
        patchLocalUser(uid, { stato: 'approved', ruolo: 'comandante' });
        logAction('Riparazione reparto orfano', rep + ' · ' + nomeUtente(u));
        toast('Reparto riparato: ' + rep, 'ok'); haptic('success');
        return loadCore();
      });
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function puliziaTurniVecchi() {
    var cut = new Date();
    cut.setMonth(cut.getMonth() - 6);
    var cutIso = cut.getFullYear() + '-' + pad2(cut.getMonth() + 1) + '-' + pad2(cut.getDate());
    var reps = allReparti().map(function (r) { return r.id; });
    confirmIos('Eliminare i turni precedenti al <strong>' + esc(cutIso) + '</strong> in '
      + reps.length + ' reparti?', { title: 'Pulizia turni', ico: '🗓', ok: 'Elimina', danger: true })
      .then(function (ok) {
        if (!ok) return null;
        var jobs = reps.map(function (rep) {
          return listColl('reparti', rep, 'turni').then(function (list) {
            var old = list.filter(function (t) { return isoDate(t.data) && isoDate(t.data) < cutIso; });
            return Promise.all(old.map(function (t) {
              return deleteOne('reparti', rep, 'turni', t.__id).catch(function () {});
            })).then(function () { return old.length; });
          }).catch(function () { return 0; });
        });
        return Promise.all(jobs).then(function (counts) {
          var tot = counts.reduce(function (a, b) { return a + b; }, 0);
          logAction('Pulizia turni > 6 mesi', tot + ' turni eliminati (prima del ' + cutIso + ')');
          toast(tot + ' turni eliminati', 'ok'); haptic('success');
          return loadCore();
        });
      }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }
  function puliziaPushVecchie() {
    var cut = Date.now() - 7 * 86400000;
    var old = S.push.filter(function (p) {
      var t = Date.parse(String(p.scheduleAt || p.creatoIl || ''));
      return !isNaN(t) && t < cut;
    });
    if (!old.length) { toast('Nessuna notifica più vecchia di 7 giorni', 'ok'); return; }
    confirmIos('Eliminare <strong>' + old.length + '</strong> notifiche in coda più vecchie di 7 giorni?',
      { title: 'Pulizia notifiche', ico: '🔔', ok: 'Elimina', danger: true }).then(function (ok) {
      if (!ok) return null;
      return Promise.all(old.map(function (p) {
        return deleteOne('notifiche_push', p.__id).catch(function () {});
      })).then(function () {
        logAction('Pulizia notifiche > 7 giorni', old.length + ' documenti eliminati');
        toast(old.length + ' notifiche eliminate', 'ok'); haptic('success');
        return loadPush().then(render);
      });
    }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
  }

  function exportUtentiCsv() {
    if (!S.users.length) { toast('Nessun utente da esportare', 'err'); return; }
    var rows = [['UID', 'Nome', 'Cognome', 'Email', 'Reparto', 'Ruolo', 'Stato', 'Registrato il']];
    S.users.forEach(function (u) {
      rows.push([
        String(u.uid || u.__id), u.nome || '', u.cognome || '', u.email || '',
        repIdOf(u), u.ruolo || '', u.stato || '', String(u.registratoIl || '').slice(0, 10)
      ]);
    });
    if (downloadText('utenti_' + todayIso() + '.csv', 'text/csv', toCsv(rows))) {
      logAction('Export utenti CSV', S.users.length + ' righe');
      toast('Utenti esportati', 'ok');
    }
  }
  function exportSensibiliCsv() {
    if (!S.users.length) { toast('Nessun utente da esportare', 'err'); return; }
    var rows = [['UID', 'Nome', 'Email', 'Reparto', 'Ferie gg', 'Studio h',
                 'Saldo straordinari', 'Permessi orari', 'Token FCM']];
    S.users.forEach(function (u) {
      var pool = Array.isArray(u.licenzePool) ? u.licenzePool : [];
      var gg = pool.reduce(function (s, x) { return s + (Number(x && x.giorni) || 0); }, 0);
      var anno = new Date().getFullYear();
      var studio = Number((u.permessiStudioMonte || {})[String(anno)] || 0);
      var sal = salvCalc(u.straordinari);
      var perm = (u.straordinari || []).filter(function (v) {
        return v && v.kind === 'consumo' && v.permessoOrario === true;
      }).reduce(function (s, v) { return s + (Number(v.min) || 0); }, 0);
      rows.push([
        String(u.uid || u.__id), nomeUtente(u), u.email || '', repIdOf(u),
        gg, studio, minLabel(sal.minSaldo), minLabel(perm), hasToken(u) ? 'attivo' : 'assente'
      ]);
    });
    if (downloadText('dati_sensibili_' + todayIso() + '.csv', 'text/csv', toCsv(rows))) {
      logAction('Export dati sensibili CSV', S.users.length + ' righe');
      toast('Dati sensibili esportati', 'ok');
    }
  }
  function backupJson() {
    confirmIos('Generare un backup JSON completo?<br><small>Utenti + tutte le sottocollezioni dei reparti + '
      + 'notifiche_push.</small>', { title: 'Backup JSON', ico: '💾', ok: 'Genera' }).then(function (ok) {
      if (!ok) return;
      var payload = {
        generatoIl: new Date().toISOString(),
        da: 'Console Superadmin',
        uidSuperadmin: SA_UID,
        utenti: S.users,
        reparti: {},
        notifiche_push: S.push
      };
      var reps = allReparti().map(function (r) { return r.id; });
      var subs = ['utenti','turni','bacheca','richieste','todo_condivisi','agenda_condivisa',
                  'personale','persone','config'];
      var jobs = reps.map(function (rep) {
        var entry = (payload.reparti[rep] = { doc: null });
        S.reparti.forEach(function (r) { if (String(r.__id) === rep) entry.doc = r; });
        return Promise.all(subs.map(function (sub) {
          return listColl('reparti', rep, sub).then(function (l) { entry[sub] = l; })
            .catch(function () { entry[sub] = []; });
        }));
      });
      Promise.all(jobs).then(function () {
        var json = JSON.stringify(payload, null, 2);
        if (downloadText('backup_cturni_' + todayIso() + '.json', 'application/json', json)) {
          logAction('Backup JSON completo', S.users.length + ' utenti · ' + reps.length + ' reparti');
          toast('Backup generato', 'ok'); haptic('success');
        }
      }).catch(function (e) { toast('Errore: ' + (e && e.message ? e.message : e), 'err'); });
    });
  }

  /* ══════════════════════════════════════════════════════════════════
     API pubblica — usata dagli attributi onclick generati dalla Console
     ══════════════════════════════════════════════════════════════════ */
  window.CTSuperadmin = {
    open: open,
    go: go,
    refresh: refresh,
    bind: bindDelegation,
    /* 1 · Panoramica */
    setCovRep: setCovRep,
    setCovMese: setCovMese,
    /* 2 · Utenti & saldi */
    setUQuery: setUQuery,
    setUFilter: setUFilter,
    toggleUser: toggleUser,
    toggleInspect: toggleInspect,
    toggleEdit: toggleEdit,
    setStato: setStato,
    approvaTutti: approvaTutti,
    applyRuolo: applyRuolo,
    applyReparto: applyReparto,
    eliminaUtente: eliminaUtente,
    salvaFerie: salvaFerie,
    salvaStudio: salvaStudio,
    addStraordinario: addStraordinario,
    addPermesso: addPermesso,
    delVoce: delVoce,
    /* 3 · Reparti, bacheca, richieste */
    toggleRepForm: toggleRepForm,
    selRep: selRep,
    creaReparto: creaReparto,
    rinominaReparto: rinominaReparto,
    eliminaReparto: eliminaReparto,
    membroStato: membroStato,
    salvaAvviso: salvaAvviso,
    modificaAvviso: modificaAvviso,
    annullaAvviso: annullaAvviso,
    eliminaAvviso: eliminaAvviso,
    richiestaStato: richiestaStato,
    addCondiviso: addCondiviso,
    delCondiviso: delCondiviso,
    /* 4 · Turni */
    setTRep: setTRep,
    setTMese: setTMese,
    setTPersona: setTPersona,
    toggleTForm: toggleTForm,
    editTurno: editTurno,
    annullaTurno: annullaTurno,
    salvaTurno: salvaTurno,
    eliminaTurno: eliminaTurno,
    exportTurniCsv: exportTurniCsv,
    /* 5 · Notifiche */
    setPushDest: setPushDest,
    setPushRep: setPushRep,
    setPushUid: setPushUid,
    setPushFilter: setPushFilter,
    inviaPush: inviaPush,
    broadcastTest: broadcastTest,
    riaccodaPush: riaccodaPush,
    eliminaPush: eliminaPush,
    /* 5b · Richieste reset password */
    refreshReset: refreshReset,
    resetApprova: resetApprova,
    resetIgnora: resetIgnora,
    resetElimina: resetElimina,
    /* 6 · Telecomando */
    salvaBanner: salvaBanner,
    salvaManutenzione: salvaManutenzione,
    forzaRicarica: forzaRicarica,
    setFestPreview: setFestPreview,
    /* 5c · Segnalazioni bug/consigli */
    segFiltro: segFiltro,
    refreshSeg: refreshSeg,
    segRisolvi: segRisolvi,
    segRiapri: segRiapri,
    segElimina: segElimina,
    /* 5 · Coda push globale */
    svuotaCodaPush: svuotaCodaPush,
    forzaResyncNotif: forzaResyncNotif,
    /* 7 · Diagnostica */
    aggiornaLog: aggiornaLog,
    riparaOrfano: riparaOrfano,
    puliziaTurniVecchi: puliziaTurniVecchi,
    puliziaPushVecchie: puliziaPushVecchie,
    exportUtentiCsv: exportUtentiCsv,
    exportSensibiliCsv: exportSensibiliCsv,
    backupJson: backupJson
  };

  /* Inizializzazione lazy: nessuna richiesta di rete finché la Console non si apre */
  S.repData = {};
  S.persone = {};
  S.bkEdit = '';
  /* Alias breve + esposizione esplicita di TUTTE le azioni su window:
     ogni markup (anche rigenerato via innerHTML) può richiamare
     CTSuperadmin.<azione> oppure SA.<azione>. */
  window.SA = window.CTSuperadmin;
  window.CTSuperadmin.openConsole = open;
  window.CTSuperadmin.goSection = go;
  /* Delegazione già attiva: i tap rispondono anche prima del primo render. */
  try { bindDelegation(); } catch (e) { console.warn('[SA] bind:', e); }
  console.log('[superadmin] Console Superadmin pronta (UID-locked, lazy-loaded).');
})();
