import { initializeApp }          from "https://www.gstatic.com/firebasejs/11.8.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword,
         signOut, onAuthStateChanged, deleteUser,
         setPersistence, browserLocalPersistence }
                                  from "https://www.gstatic.com/firebasejs/11.8.1/firebase-auth.js";
import { getFirestore, doc, collection, setDoc, getDoc, getDocs, deleteDoc,
         onSnapshot, query, where, orderBy, limit, serverTimestamp, arrayUnion, updateDoc, writeBatch }
                                  from "https://www.gstatic.com/firebasejs/11.8.1/firebase-firestore.js";
import { getMessaging, getToken, onMessage }
                                  from "https://www.gstatic.com/firebasejs/11.8.1/firebase-messaging.js";
import { getStorage, ref as storageRef, uploadString, getDownloadURL, deleteObject }
                                  from "https://www.gstatic.com/firebasejs/11.8.1/firebase-storage.js";

// ── Configurazione ──────────────────────────────────────────────
const firebaseConfig = {
  apiKey:            "AIzaSyCKwzJACHHoWqqsqA9s_fGsajIdVJgZ5n4",
  authDomain:        "c-turni.firebaseapp.com",
  databaseURL:       "https://c-turni-default-rtdb.europe-west1.firebasedatabase.app",
  projectId:         "c-turni",
  storageBucket:     "c-turni.firebasestorage.app",
  messagingSenderId: "1085494457115",
  appId:             "1:1085494457115:web:bff6e0174afa4d7c3d99be",
  measurementId:     "G-3H53Z47TX9"
};

const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
// § Sicurezza — persistenza ESPLICITA della sessione (localStorage gestito da
// Firebase: token + refresh). Consapevole: su questo dispositivo l'utente resta
// loggato finché non esegue il logout, che ne cancella ogni traccia.
try {
  setPersistence(auth, browserLocalPersistence).catch(function(e){
    console.warn('[auth] setPersistence:', e && e.message);
  });
} catch(e) { console.warn('[auth] setPersistence sync:', e && e.message); }
const db   = getFirestore(app);
const storage = getStorage(app);

// FCM — solo se il browser supporta service worker
let messaging = null;
try { messaging = getMessaging(app); } catch(e) { console.warn('FCM non supportato:', e.message); }

// VAPID key pubblica — SOSTITUISCI con la tua dalla Firebase Console
// Project Settings → Cloud Messaging → Web Push certificates → Genera coppia di chiavi
const VAPID_KEY = 'BKgPA4D4Bt32xzKutxhNG_r2jv7eR-Ad6hw_7GXAbEdm3KQFbRTZRXuazshlVt2MqAMS_61dUzek_RyD6FBdbAY';


// ── Esponi funzioni Firebase Auth su window (accessibili da script non-module) ──

window._fbAuth       = auth;

window._fbSignIn     = signInWithEmailAndPassword;

window._fbCreateUser = createUserWithEmailAndPassword;

window._fbSignOut    = signOut;

window._fbDeleteUser = deleteUser;

window._fbDoc        = doc;

window._fbCollection = collection;

window._fbSetDoc     = setDoc;

window._fbGetDoc     = getDoc;

window._fbDeleteDoc  = deleteDoc;

window._fbGetDocs    = getDocs;

window._fbDb         = db;

// ── Splash screen: definita subito così funziona anche senza sessione ──
window._hideSplash = function() {
  var s = document.getElementById('splash-screen');
  if(!s) return;
  var bar = document.getElementById('splash-bar');
  if(bar) bar.style.width = '100%';
  setTimeout(function(){
    s.style.opacity = '0';
    s.style.visibility = 'hidden';
    setTimeout(function(){ if(s.parentNode) s.parentNode.removeChild(s); }, 500);
  }, 300);
};
window._splashProgress = function(pct) {
  var bar = document.getElementById('splash-bar');
  if(bar) bar.style.width = pct + '%';
};

// ── Listener onSnapshot attivi (per cleanup) ─────────────────────
const _unsubscribers = [];
// Listener notifiche separato per evitare duplicati
var _unsubNotifiche = null;

// ── Helper: reparto corrente dalla sessione ──────────────────────
function _reparto() {
  try {
    var s = JSON.parse(localStorage.getItem('ct_session') || 'null');
    if(s && s.reparto) return s.reparto.toLowerCase().replace(/\s+/g,'_');
    // Fallback: leggi da ct_me (aggiornato da Firestore)
    var me = JSON.parse(localStorage.getItem('ct_me') || 'null');
    if(me && me.reparto) return me.reparto.toLowerCase().replace(/\s+/g,'_');
    return null;
  } catch(e) { return null; }
}

// ── Helper: toast (usa quello dell'app se disponibile) ───────────
function _toast(msg, type) {
  if(typeof window.toast === 'function') window.toast(msg, type || 'ok');
  else console.log('[Firebase]', msg);
}

// ── Ferma tutti gli onSnapshot attivi ───────────────────────────
function _stopListeners() {
  _unsubscribers.forEach(function(u){ try{ u(); }catch(e){} });
  _unsubscribers.length = 0;
  // Ferma anche il listener notifiche separato
  if(_unsubNotifiche){ try{ _unsubNotifiche(); }catch(e){} _unsubNotifiche = null; }
}

// ── Preserva i dati personali che il documento di reparto NON contiene ──────
// (pool ferie/licenze, monte permessi studio). Evita che un profilo cloud
// incompleto o una sincronizzazione fallita li cancellino da ct_me.
function _datiPersonaliLocali(uid, id, oldMe){
  var res = { licenzePool: null, ferieRes: null, permessiStudioMonte: null };
  function prendi(obj){
    if(!obj) return;
    if(!res.licenzePool && obj.licenzePool && obj.licenzePool.length) res.licenzePool = obj.licenzePool;
    if(res.ferieRes == null && obj.ferieRes != null && obj.ferieRes !== '') res.ferieRes = obj.ferieRes;
    if(obj.permessiStudioMonte){
      res.permessiStudioMonte = res.permessiStudioMonte || {};
      for(var k in obj.permessiStudioMonte){
        if(obj.permessiStudioMonte[k] && !Number(res.permessiStudioMonte[k]))
          res.permessiStudioMonte[k] = obj.permessiStudioMonte[k];
      }
    }
  }
  // 1) Copia locale esplicita passata dal chiamante — è la fonte più affidabile,
  //    perché viene catturata PRIMA di sovrascrivere ct_me con i dati Firestore.
  //    Senza questa precedenza, un listener che clobbera ct_me fa perdere il pool.
  if(oldMe) prendi(oldMe);
  try { prendi(JSON.parse(localStorage.getItem('ct_me') || 'null')); } catch(e){}
  try {
    var P = JSON.parse(localStorage.getItem('ct_p') || '[]') || [];
    for(var i=0;i<P.length;i++){ if(String(P[i].id)===String(id)||(P[i].uid&&String(P[i].uid)===String(uid))){ prendi(P[i]); break; } }
  } catch(e){}
  try {
    var U = JSON.parse(localStorage.getItem('ct_u') || '[]') || [];
    for(var j=0;j<U.length;j++){ if(String(U[j].id)===String(id)||(U[j].uid&&String(U[j].uid)===String(uid))){ prendi(U[j]); break; } }
  } catch(e){}
  return res;
}

// Rispecchia pool ferie/licenze e monte studio su ct_p, ct_u e ct_me.
function _rispecchiaDatiPersonali(prof, uid, id){
  if(!prof) return;
  var match = function(o){ return o && (o.uid===prof.uid || o.id===prof.id || String(o.id)===String(id) || (uid && o.uid===uid)); };
  try {
    var P = lsG('ct_p', []);
    P.forEach(function(p){ if(match(p)){ if(prof.licenzePool) p.licenzePool = prof.licenzePool; if(prof.ferieRes != null) p.ferieRes = prof.ferieRes; if(prof.permessiStudioMonte) p.permessiStudioMonte = prof.permessiStudioMonte; } });
    lsS('ct_p', P);
    var U = lsG('ct_u', []);
    U.forEach(function(u){ if(match(u)){ if(prof.licenzePool) u.licenzePool = prof.licenzePool; if(prof.ferieRes != null) u.ferieRes = prof.ferieRes; if(prof.permessiStudioMonte) u.permessiStudioMonte = prof.permessiStudioMonte; } });
    lsS('ct_u', U);
  } catch(e){}
}

// Unisce nel profilo i dati personali presenti in locale. Restituisce true se
// qualcosa è stato recuperato (così si può ri-sincronizzare su Firestore).
function _ripristinaDatiPersonali(prof, uid, id, oldMe){
  if(!prof) return false;
  var loc = _datiPersonaliLocali(uid, id, oldMe), recuperato = false;
  if((!prof.licenzePool || !prof.licenzePool.length) && loc.licenzePool){
    prof.licenzePool = loc.licenzePool;
    if(!prof.ferieRes) prof.ferieRes = loc.ferieRes || 30;
    recuperato = true;
  }
  if(loc.permessiStudioMonte){
    prof.permessiStudioMonte = prof.permessiStudioMonte || {};
    for(var k in loc.permessiStudioMonte){
      if(!Number(prof.permessiStudioMonte[k]) && Number(loc.permessiStudioMonte[k])){
        prof.permessiStudioMonte[k] = loc.permessiStudioMonte[k];
        recuperato = true;
      }
    }
  }
  if(recuperato) _rispecchiaDatiPersonali(prof, uid, id);
  return recuperato;
}

// ── Avvia onSnapshot per turni, todo, personale, utenti ─────────
// §26 — Scrive il profilo e riallinea SUBITO l'identità (ct_my_pid/me.myPid)
// alla persona collegata all'uid: un pid sporco non deve sopravvivere al sync.
function _setMeSanitized(me){
  try{
    localStorage.setItem('ct_me', JSON.stringify(me));
    if(me && typeof window._sanitizeMyPid === 'function'){
      window._sanitizeMyPid(me);
      localStorage.setItem('ct_me', JSON.stringify(me));   // myPid corretto persistito
    }
  }catch(e){ try{ localStorage.setItem('ct_me', JSON.stringify(me)); }catch(e2){} }
}

function _startListeners(reparto) {
  _stopListeners();
  if(!reparto) return;
  console.log('[Firebase] Avvio listener real-time per reparto:', reparto);

  // Turni — sovrascrittura diretta come v3.5.0 (Firestore è la fonte di verità)
  var turniRef = collection(db, 'reparti', reparto, 'turni');
  _unsubscribers.push(onSnapshot(turniRef, function(snap) {
    var arr = [];
    snap.forEach(function(d){ arr.push(d.data()); });
    // Salva su IndexedDB (con fallback localStorage via CDB)
    var _saveAndRender = function() {
      if(typeof window.renderTurni === 'function') window.renderTurni();
      if(typeof window.renderOggi  === 'function') window.renderOggi();
      if(typeof window.stats       === 'function') window.stats();
      if(typeof window.aggiornaWidget === 'function') window.aggiornaWidget();
      if(typeof window.renderDash  === 'function') window.renderDash();
      var calPag = document.getElementById('pag-cal');
      if(calPag && calPag.classList.contains('on') && typeof window.renderCal === 'function') window.renderCal();
    };
    if(window.CDB) {
      CDB.set('ct_t', arr).then(_saveAndRender);
    } else {
      localStorage.setItem('ct_t', JSON.stringify(arr));
      _saveAndRender();
    }
  }, function(e){ console.warn('onSnapshot turni:', e.message); }));

  // Todo e Agenda (personali per utente, non per reparto)
  var session = JSON.parse(localStorage.getItem('ct_session') || 'null');
  if(session && session.userId) {
    var _uid = session.userId;
    var todoRef = collection(db, 'utenti', _uid, 'todo');
    _unsubscribers.push(onSnapshot(todoRef, function(snap) {
      var arr = [];
      snap.forEach(function(d){ arr.push(d.data()); });
      // Merge intelligente: non sovrascrivere todo locali recenti (ultimi 10s)
      var localTd = [];
      try { localTd = (window.CDB ? CDB.getSync('ct_td', []) : JSON.parse(localStorage.getItem('ct_td') || '[]')) || []; } catch(e) {}
      var now10s2 = Date.now() - 10000;
      var tdRecenti = localTd.filter(function(t){
        return t.id > now10s2 && !arr.some(function(fb){ return String(fb.id) === String(t.id); });
      });
      var mergedTd = arr.concat(tdRecenti);
      if(window.CDB) { CDB.set('ct_td', mergedTd); } else { localStorage.setItem('ct_td', JSON.stringify(mergedTd)); }
      if(typeof window.renderTodo === 'function') window.renderTodo();
      if(typeof window.renderWidgetTodo === 'function') window.renderWidgetTodo();
    }, function(e){ console.warn('onSnapshot todo:', e.message); }));

    var agendaRef = collection(db, 'utenti', _uid, 'agenda');
    _unsubscribers.push(onSnapshot(agendaRef, function(snap) {
      var arr = [];
      snap.forEach(function(d){ arr.push(d.data()); });
      // Merge intelligente: non sovrascrivere appuntamenti locali recenti (ultimi 10s)
      var localAg = [];
      try { localAg = (window.CDB ? CDB.getSync('ct_ag', []) : JSON.parse(localStorage.getItem('ct_ag') || '[]')) || []; } catch(e) {}
      var now10s = Date.now() - 10000;
      var agRecenti = localAg.filter(function(a){
        return a.id > now10s && !arr.some(function(fb){ return String(fb.id) === String(a.id); });
      });
      var merged = arr.concat(agRecenti);
      merged.sort(function(a,b){ return a.data > b.data ? 1 : -1; });
      if(window.CDB) { CDB.set('ct_ag', merged); } else { localStorage.setItem('ct_ag', JSON.stringify(merged)); }
      if(typeof window.renderAgenda === 'function') window.renderAgenda();
      if(typeof window.renderWidgetAgenda === 'function') window.renderWidgetAgenda();
      if(typeof window.renderAgendaPg === 'function') {
        var pagAg = document.getElementById('pag-ag');
        if(pagAg && pagAg.classList.contains('on')) window.renderAgendaPg();
      }
    }, function(e){ console.warn('onSnapshot agenda:', e.message); }));
  }

  // Profilo utente corrente — ascolta su /utenti/{uid} (aggiornato da admin e da saveUserProfile)
  if(session && session.userId) {
    var meRef = doc(db, 'utenti', session.userId);
    _unsubscribers.push(onSnapshot(meRef, function(snap) {
      if(snap.exists()) {
        var prof = snap.data();
        if(!prof.id) prof.id = prof.uid || session.userId;
        if(!prof.uid) prof.uid = session.userId;
        var oldMe = JSON.parse(localStorage.getItem('ct_me') || 'null');
        // Salva le licenze locali PRIMA di sovrascrivere ct_me
        var _licenzeOld = (oldMe && oldMe.licenzePool && oldMe.licenzePool.length) ? oldMe.licenzePool : null;
        var _ferieOld   = (oldMe && oldMe.ferieRes) ? oldMe.ferieRes : null;
        // Preserva ava locale
        var firestoreAva = prof.ava || '';
        var localAva = (oldMe && oldMe.ava) ? oldMe.ava : '';
        if(!firestoreAva && localAva) {
          prof.ava = localAva;
        }
        // ── Preserva SEMPRE privacy locale — è l'utente che la controlla, non Firestore
        // Il listener onSnapshot può arrivare prima che Firestore abbia propagato l'aggiornamento
        if(oldMe && oldMe.privacy) {
          // Mantieni sempre il valore locale di condividiTurni (più aggiornato)
          if(!prof.privacy) {
            prof.privacy = oldMe.privacy;
          } else {
            // Sovrascrivi condividiTurni con il valore locale — è la fonte di verità
            prof.privacy.condividiTurni = oldMe.privacy.condividiTurni;
            // Preserva tosAccepted locale se Firestore non ce l'ha
            if(!prof.privacy.tosAccepted && oldMe.privacy.tosAccepted) {
              prof.privacy.tosAccepted = oldMe.privacy.tosAccepted;
            }
          }
        }
        // ── Preserva nome e cognome locali se già impostati dall'utente
        // Firestore /utenti/{uid} può contenere il nome in formato Excel (es. "ROSSI MARIO")
        // mentre l'utente potrebbe aver salvato "Mario Rossi" nelle Impostazioni
        if(oldMe && oldMe.nome && prof.nome && oldMe.nome !== prof.nome) {
          // Mantieni il nome locale solo se non è vuoto e non è identico (case insensitive)
          if(oldMe.nome.toLowerCase().replace(/\s+/g,' ').trim() !== prof.nome.toLowerCase().replace(/\s+/g,' ').trim()) {
            prof.nome = oldMe.nome;
          }
        }
        if(oldMe && oldMe.cognome && prof.cognome && oldMe.cognome !== prof.cognome) {
          if(oldMe.cognome.toLowerCase().replace(/\s+/g,' ').trim() !== prof.cognome.toLowerCase().replace(/\s+/g,' ').trim()) {
            prof.cognome = oldMe.cognome;
          }
        }
        // Recupera i dati personali (pool ferie/licenze, monte permessi studio)
        // usando la copia locale catturata in `oldMe` PRIMA di sovrascrivere ct_me.
        // Senza questo ordine, un doc Firestore incompleto azzererebbe ferie/licenze.
        var _recuperatoPersonali = _ripristinaDatiPersonali(prof, prof.uid, prof.id, oldMe);
        _setMeSanitized(prof);
        // Straordinari dal cloud → salvadanaio disponibile anche sui nuovi dispositivi
        if (typeof window._straordLoadFirebase === 'function') {
          try { window._straordLoadFirebase(prof); } catch(e) { console.warn('straord load:', e.message); }
        }
        if (_recuperatoPersonali) {
          if(window.FirebaseModule && prof.uid) {
            window.FirebaseModule.saveUserProfile(prof.uid, prof, prof.reparto).catch(function(){});
          }
        }
        // Aggiorna ct_u e ct_p con le licenze
        if(prof.licenzePool && prof.licenzePool.length) {
          var _Uss = lsG('ct_u', []); var _fss = false;
          for(var _iss=0; _iss<_Uss.length; _iss++){
            if(_Uss[_iss].id===prof.id||_Uss[_iss].uid===prof.uid){ _Uss[_iss].licenzePool=prof.licenzePool; _Uss[_iss].ferieRes=prof.ferieRes||30; _fss=true; break; }
          }
          if(!_fss && prof.id) _Uss.push(prof);
          lsS('ct_u', _Uss);
          var _Pss = lsG('ct_p', []);
          _Pss.forEach(function(p){ if(p.uid===prof.uid||p.id===prof.id){ p.licenzePool=prof.licenzePool; p.ferieRes=prof.ferieRes||30; } });
          lsS('ct_p', _Pss);
        }
        // Aggiorna ct_p con il nuovo ava
        if(prof.ava) {
          try {
            var P = window.CDB ? (CDB.getSync('ct_p', []) || []) : JSON.parse(localStorage.getItem('ct_p') || '[]');
            var uid2 = prof.uid || (JSON.parse(localStorage.getItem('ct_session')||'null')||{}).userId;
            var aggiornato = false;
            for(var pi=0; pi<P.length; pi++){
              if(P[pi].uid === uid2 || P[pi].id === prof.id){
                P[pi].ava = prof.ava;
                aggiornato = true;
                break;
              }
            }
            if(aggiornato) { if(window.CDB) { CDB.set('ct_p', P); } else { localStorage.setItem('ct_p', JSON.stringify(P)); } }
          } catch(e3) {}
        }
        // Aggiorna ct_session con il nuovo ava
        try {
          var sess2 = JSON.parse(localStorage.getItem('ct_session') || 'null');
          if(sess2 && prof.ava && prof.ava.startsWith('https')) {
            sess2.ava = prof.ava;
            sess2.fotoURL = prof.ava;
            localStorage.setItem('ct_session', JSON.stringify(sess2));
          }
        } catch(e4) {}
        // Aggiorna ct_session e ct_me se ruolo/stato cambiato
        try {
          var sess = JSON.parse(localStorage.getItem('ct_session') || 'null');
          if(sess) {
            var changed = (prof.ruolo && prof.ruolo !== sess.ruolo) || (prof.stato && prof.stato !== sess.stato);
            if(changed) {
              sess.ruolo = prof.ruolo || sess.ruolo;
              sess.stato = prof.stato || sess.stato;
              localStorage.setItem('ct_session', JSON.stringify(sess));
              var ruoloLabel = prof.ruolo === 'comandante' ? 'Comandante' : prof.ruolo === 'vice' ? 'Vice Comandante' : 'Addetto';
              _toast('Ruolo aggiornato: ' + ruoloLabel, 'ok');
            }
          }
        } catch(e2) {}
        if(typeof window.aggUI === 'function') window.aggUI();
      } else {
        // Profilo eliminato o revocato: non lasciare attiva una sessione locale obsoleta.
        _stopListeners();
        localStorage.removeItem('ct_session');
        localStorage.removeItem('ct_me');
        signOut(auth).catch(function(){});
        if(window.AuthModule && typeof window.AuthModule.showLogin === 'function') window.AuthModule.showLogin();
        _toast('Account non più attivo. Effettua nuovamente l’accesso.', 'err');
      }
    }, function(e){ console.warn('onSnapshot profilo:', e.message); }));
  }

  // Utenti del reparto (per Gestione Membri)
  var usersRef = collection(db, 'reparti', reparto, 'utenti');
  _unsubscribers.push(onSnapshot(usersRef, function(snap) {
    var arr = [];
    snap.forEach(function(d){ arr.push(d.data()); });
    if(window.CDB) { CDB.set('ct_users', arr); } else { localStorage.setItem('ct_users', JSON.stringify(arr)); }

    // Non ricreare automaticamente profili rimossi: una rimozione effettuata dal
    // Comandante deve rimanere autorevole. L'eventuale rientro passa da una nuova richiesta.

    // Aggiorna ct_session e ct_me se il ruolo dell'utente corrente è cambiato
    try {
      var session = JSON.parse(localStorage.getItem('ct_session') || 'null');
      if(session && session.userId) {
        var myProfile = arr.find(function(u){
          return u.uid === session.userId || u.email === session.email || u.email === session.userId;
        });
        if(myProfile && myProfile.ruolo) {
          var oldMe = JSON.parse(localStorage.getItem('ct_me') || 'null');
          // Preserva ava da ct_me locale se myProfile non ce l'ha
          if(oldMe && oldMe.ava && oldMe.ava.startsWith('https') && (!myProfile.ava || !myProfile.ava.startsWith('https'))) {
            myProfile.ava = oldMe.ava;
            myProfile.fotoURL = oldMe.ava;
          }
          // Preserva nome e cognome locali — l'utente li imposta in Impostazioni,
          // non devono essere sovrascritti dal profilo del reparto (che potrebbe avere
          // il formato MAIUSCOLO dell'Excel o un valore vecchio)
          if(oldMe && oldMe.nome) myProfile.nome = oldMe.nome;
          if(oldMe && oldMe.cognome) myProfile.cognome = oldMe.cognome;
          // Aggiorna ct_me con il profilo aggiornato — preserva privacy locale se Firestore non ce l'ha
          var _oldMePrivacy = oldMe && oldMe.privacy ? oldMe.privacy : null;
          if(_oldMePrivacy && (!myProfile.privacy || !myProfile.privacy.tosAccepted)) {
            myProfile.privacy = _oldMePrivacy;
          }
          // IMPORTANTE: il documento di reparto NON contiene i dati personali
          // (pool ferie/licenze, monte permessi studio, straordinari, tema…).
          // Non deve quindi sostituire ct_me: uniamo i suoi campi al profilo locale
          // per non cancellare ciò che vive solo in /utenti/{uid}.
          var _mergedMe = {};
          if(oldMe){ for(var _mk in oldMe){ _mergedMe[_mk] = oldMe[_mk]; } }
          for(var _mk2 in myProfile){
            // Il documento di reparto NON contiene i dati personali: un valore
            // vuoto/assente non deve cancellare pool ferie, saldo o monte studio locali.
            if(_mk2 === 'licenzePool'){
              if((!myProfile[_mk2] || !myProfile[_mk2].length) &&
                 oldMe && oldMe.licenzePool && oldMe.licenzePool.length) continue;
            }
            if(_mk2 === 'ferieRes' || _mk2 === 'ferie'){
              if((myProfile[_mk2] === undefined || myProfile[_mk2] === null) &&
                 oldMe && oldMe[_mk2] != null) continue;
            }
            if(_mk2 === 'permessiStudioMonte'){
              var _nm = myProfile[_mk2];
              if((!_nm || !Object.keys(_nm).length) && oldMe && oldMe.permessiStudioMonte) continue;
              if(_nm && oldMe && oldMe.permessiStudioMonte){
                var _amm = {};
                for(var _pk in oldMe.permessiStudioMonte) _amm[_pk] = oldMe.permessiStudioMonte[_pk];
                for(var _pk2 in _nm){ if(Number(_nm[_pk2])) _amm[_pk2] = _nm[_pk2]; }
                _mergedMe[_mk2] = _amm;
                continue;
              }
            }
            _mergedMe[_mk2] = myProfile[_mk2];
          }
          localStorage.setItem('ct_me', JSON.stringify(_mergedMe));
          if(typeof window._sanitizeMyPid === 'function'){ window._sanitizeMyPid(_mergedMe); localStorage.setItem('ct_me', JSON.stringify(_mergedMe)); }
          if(myProfile.ruolo !== session.ruolo || myProfile.stato !== session.stato) {
            session.ruolo = myProfile.ruolo;
            session.stato = myProfile.stato || session.stato;
            localStorage.setItem('ct_session', JSON.stringify(session));
            if(typeof window.aggUI === 'function') window.aggUI();
            _toast('Ruolo aggiornato: ' + (myProfile.ruolo === 'comandante' ? 'Comandante' : myProfile.ruolo === 'vice' ? 'Vice Comandante' : 'Addetto'), 'ok');
          }
        }
      }
    } catch(e) { console.warn('onSnapshot ruolo sync:', e.message); }

    // Collega uid Firebase ai profili ct_p per nome (aggiorna foto/grado in calendario)
    try {
      var _P = lsG('ct_p', []);
      var _chg = false;
      arr.forEach(function(u) {
        if(!u.uid || !u.nome) return;
        var uN  = ((u.nome||'')+' '+(u.cognome||'')).replace(/\s+/g,' ').trim().toLowerCase();
        var uNi = ((u.cognome||'')+' '+(u.nome||'')).replace(/\s+/g,' ').trim().toLowerCase();
        if(!uN) return;
        // ANTI-OMONIMIA: aggancia la persona SOLO se un unico profilo candidato
        // corrisponde al nome completo (uguaglianza esatta, nei due versi).
        // Niente match parziali: con due omonimi si aggancerebbe quello sbagliato.
        var cand = _P.filter(function(p){
          if(p.uid) return false;
          var pn = (p.nome||'').replace(/\s+/g,' ').trim().toLowerCase();
          return pn && (pn === uN || pn === uNi);
        });
        if(cand.length !== 1) return;
        var p = cand[0];
        p.uid = u.uid;
        if(u.grado && !p.grado) p.grado = u.grado;
        // Aggiorna sempre ava se l'utente Firebase ha un URL https più recente
        if(u.ava && u.ava.startsWith('https')) p.ava = u.ava;
        else if(u.ava && !p.ava) p.ava = u.ava;
        _chg = true;
      });
      if(_chg) lsS('ct_p', _P);
    } catch(e2) {}

    if(typeof window.AuthModule !== 'undefined') window.AuthModule.renderGestioneMemebri();
    if(typeof window._renderStatoComando === 'function') window._renderStatoComando();
    if(typeof window.renderPers === 'function') window.renderPers();
  }, function(e){ console.warn('onSnapshot utenti:', e.message); }));

  // Persone (ct_p) — sincronizzazione real-time del personale del reparto
  var personeRef = collection(db, 'reparti', reparto, 'persone');
  _unsubscribers.push(onSnapshot(personeRef, function(snap) {
    // Se è in corso un import Excel, non sovrascrivere ct_p per evitare di perdere i nuovi nomi
    if(window._importPersoneLock && Date.now() < window._importPersoneLock) {
      console.log('[Firebase] onSnapshot persone ignorato — import in corso');
      return;
    }
    var arr = []; snap.forEach(function(d){ arr.push(Object.assign({id:d.id},d.data())); });
    if(arr.length > 0) {
      // Merge: mantieni voci locali non ancora su Firebase
      var localP = [];
      try { localP = (window.CDB ? CDB.getSync('ct_p', []) : JSON.parse(localStorage.getItem('ct_p') || '[]')) || []; } catch(e) {}
      var fbIds = arr.map(function(p){ return String(p.id); });
      var soloLocali = localP.filter(function(p){ return p.id && fbIds.indexOf(String(p.id)) === -1; });
      // Preserva licenzePool e ferieRes locali — Firebase non li salva nelle persone del reparto
      arr.forEach(function(fbP){
        var localMatch = localP.find(function(lp){
          return String(lp.id) === String(fbP.id) || (lp.uid && lp.uid === fbP.uid);
        });
        if(localMatch){
          if(localMatch.licenzePool && localMatch.licenzePool.length) fbP.licenzePool = localMatch.licenzePool;
          if(localMatch.ferieRes !== undefined && !fbP.ferieRes) fbP.ferieRes = localMatch.ferieRes;
        }
      });
      var merged=arr.concat(soloLocali);
      if(window.ctDedupPersone) merged=window.ctDedupPersone(merged);
      lsS('ct_p', merged);
      if(typeof window.renderPers === 'function') window.renderPers();
    }
  }, function(e){ console.warn('onSnapshot persone:', e.message); }));

  // Todo condivisi del reparto
  var todoCondRef = collection(db, 'reparti', reparto, 'todo_condivisi');
  _unsubscribers.push(onSnapshot(todoCondRef, function(snap) {
    var arr = []; snap.forEach(function(d){ arr.push(d.data()); });
    if(window.CDB) { CDB.set('ct_td_condivisi', arr); } else { localStorage.setItem('ct_td_condivisi', JSON.stringify(arr)); }
    if(typeof window.renderTodoCondivisi === 'function') window.renderTodoCondivisi();
    if(typeof window._renderCompitiComando === 'function') window._renderCompitiComando();
  }, function(e){ console.warn('onSnapshot todo_condivisi:', e.message); }));

  // Agenda condivisa del reparto
  var agCondRef = collection(db, 'reparti', reparto, 'agenda_condivisa');
  _unsubscribers.push(onSnapshot(agCondRef, function(snap) {
    var arr = []; snap.forEach(function(d){ arr.push(d.data()); });
    arr.sort(function(a,b){ return a.data>b.data?1:-1; });
    if(window.CDB) { CDB.set('ct_ag_condivisa', arr); } else { localStorage.setItem('ct_ag_condivisa', JSON.stringify(arr)); }
    if(typeof window.renderAgendaCondivisa === 'function') window.renderAgendaCondivisa();
    if(typeof window._renderCompitiComando === 'function') window._renderCompitiComando();
  }, function(e){ console.warn('onSnapshot agenda_condivisa:', e.message); }));

  // Bacheca del reparto (avvisi del Comando) — Menu Comando
  try {
    var bacheRef = collection(db, 'reparti', reparto, 'bacheca');
    _unsubscribers.push(onSnapshot(bacheRef, function(snap) {
      var arr = []; snap.forEach(function(d){ arr.push(Object.assign({id:d.id}, d.data())); });
      arr.sort(function(a,b){
        var ua = a.urgente ? 0 : 1, ub = b.urgente ? 0 : 1;
        if(ua !== ub) return ua - ub;
        return String(b.creataIl||'').localeCompare(String(a.creataIl||''));
      });
      if(window.CDB) { CDB.set('ct_bacheca', arr); } else { localStorage.setItem('ct_bacheca', JSON.stringify(arr)); }
      if(typeof window._renderBachecaComando === 'function') window._renderBachecaComando();
      if(typeof window.renderBachecaDash === 'function') window.renderBachecaDash();
      if(typeof window.renderAvvisiAgenda === 'function') window.renderAvvisiAgenda();
    }, function(e){ console.warn('onSnapshot bacheca:', e.message); }));
  } catch(e3) { console.warn('avvio listener bacheca:', e3.message); }

  // Richieste del reparto (cambio turno, ferie/permessi futuri) — Menu Comando
  try {
    var richRef = collection(db, 'reparti', reparto, 'richieste');
    _unsubscribers.push(onSnapshot(richRef, function(snap) {
      var arr = []; snap.forEach(function(d){ arr.push(Object.assign({id:d.id}, d.data())); });
      arr.sort(function(a,b){ return new Date(b.creataIl||0)-new Date(a.creataIl||0); });
      if(window.CDB) { CDB.set('ct_rich', arr); } else { localStorage.setItem('ct_rich', JSON.stringify(arr)); }
      window._richieste = arr;
      // Aggiorna badge + pagina Comando se visibile
      if(typeof window._aggiornaBadgeComando === 'function') window._aggiornaBadgeComando();
      var pagCmd = document.getElementById('pag-comando');
      if(pagCmd && pagCmd.classList.contains('on') && typeof window.renderComando === 'function') window.renderComando();
    }, function(e){ console.warn('onSnapshot richieste:', e.message); }));
  } catch(e2) { console.warn('avvio listener richieste:', e2.message); }

  // Orari preset del reparto (sync per tutti i membri)
  var orariRef = doc(db, 'reparti', reparto, 'config', 'orari');
  _unsubscribers.push(onSnapshot(orariRef, function(snap) {
    if(snap.exists()) {
      var orari = snap.data();
      localStorage.setItem('ct_orari', JSON.stringify(orari));
      if(typeof window.renderOrariPreset === 'function') window.renderOrariPreset();
    }
  }, function(e){ console.warn('onSnapshot orari:', e.message); }));

  // Notifiche personali da Firebase (per utente corrente)
  if(session && session.userId) {
    // Distruggi listener precedente per evitare duplicati
    if(_unsubNotifiche) { try { _unsubNotifiche(); } catch(e){} _unsubNotifiche = null; }
    var notifRef = query(
      collection(db, 'utenti', session.userId, 'notifiche'),
      orderBy('ts', 'desc'),
      limit(30)
    );
    _unsubNotifiche = onSnapshot(notifRef, function(snap) {
      var arr = [];
      snap.forEach(function(d){ arr.push(Object.assign({id: d.id}, d.data())); });
      arr.sort(function(a,b){ return new Date(b.ts||0)-new Date(a.ts||0); });
      localStorage.setItem('ct_notif_fb', JSON.stringify(arr));
      // Badge: conteggio sull'insieme UNIFICATO locale+cloud, così una notifica
      // presente in entrambe le liste non viene contata DUE volte (bug doppie).
      var localNL = JSON.parse(localStorage.getItem('ct_notifiche')||'[]');
      var _vistiN = {}, totNonLette = 0;
      arr.concat(localNL).forEach(function(n){
        if(!n) return;
        var k = String(n.id);
        if(_vistiN[k]) return;
        _vistiN[k] = 1;
        if(!n.letta) totNonLette++;
      });
      var b = document.getElementById('notif-badge');
      if(b){ b.style.display = totNonLette>0?'flex':'none'; b.textContent = totNonLette>9?'9+':String(totNonLette); }
      // Se il drawer è aperto, aggiorna la lista
      var dr = document.getElementById('notif-drawer');
      if(dr && dr.classList.contains('open')) renderNotifCenter();
    }, function(e){ console.warn('onSnapshot notifiche:', e.message); });
  }
}

// ════════════════════════════════════════════════════════════════
// FirebaseModule  API pubblica esposta su window
// ════════════════════════════════════════════════════════════════
window.FirebaseModule = {

  // ── Chiamato da AuthModule.login() dopo _saveSession ────────
  onLogin: async function(session) {
    if(!session) return;
    var rep = (session.reparto||'').toLowerCase().replace(/\s+/g,'_');
    try {
      var uid = session.userId;
      var profSnap = await getDoc(doc(db, 'utenti', uid));
      if(profSnap.exists()) {
        var prof = profSnap.data();
        if(!prof.id) prof.id = prof.uid || uid;
        prof.uid = uid;
        // Preserva ava locale se Firestore non ce l'ha
        var localMe = JSON.parse(localStorage.getItem('ct_me') || 'null');
        if(!prof.ava && localMe && localMe.ava) prof.ava = localMe.ava;
        // Preserva privacy locale
        if(localMe && localMe.privacy) {
          if(!prof.privacy) prof.privacy = localMe.privacy;
          else if(localMe.privacy.condividiTurni !== undefined) prof.privacy.condividiTurni = localMe.privacy.condividiTurni;
        }
        // Non perdere pool ferie/licenze e monte permessi studio già presenti in locale
        if(_ripristinaDatiPersonali(prof, uid, prof.id)) {
          if(window.FirebaseModule && prof.uid) window.FirebaseModule.saveUserProfile(prof.uid, prof, prof.reparto).catch(function(){});
        }
        _setMeSanitized(prof);
        // Verifica TOS
        await window.FirebaseModule.verificaEForzaPrivacy(uid, prof);
        if(typeof aggUI === 'function') aggUI();
      }
      // Carica turni (logica v3.5.0 — sovrascrittura diretta)
      if(rep && !rep.startsWith('privato_')) {
        var turniSnap = await getDocs(collection(db, 'reparti', rep, 'turni'));
        var turni = []; turniSnap.forEach(function(d){ turni.push(d.data()); });
        if(window.CDB) { await CDB.set('ct_t', turni); } else { localStorage.setItem('ct_t', JSON.stringify(turni)); }
      }
      await this.syncUsers();
      // Benvenuto essenziale al login: "Benvenuto, [Grado Nome]" (niente
      // messaggi tecnici sul cloud). Il nome arriva dal profilo appena salvato.
      var _mn = '';
      try {
        var _mep = JSON.parse(localStorage.getItem('ct_me') || 'null') || {};
        var _nomeB = (typeof window._getNomeCognomeUtente === 'function')
          ? window._getNomeCognomeUtente(_mep)
          : String(_mep.nickname || _mep.nome || '').trim();
        _mn = [String(_mep.grado || '').trim(), _nomeB].filter(Boolean).join(' ');
      } catch(e2) {}
      _toast('Benvenuto' + (_mn ? ', ' + _mn : ''), 'ok');
    } catch(e) {
      console.warn('FirebaseModule.onLogin:', e.message);
    }
    if(rep) _startListeners(rep);
    setTimeout(function(){ window.FirebaseModule.initFCM().catch(function(e){ console.warn('initFCM:', e.message); }); }, 2000);
  },

  // ── Chiamato da AuthModule.init() quando sessione gia' presente ─
  onSessionRestore: async function(session) {
    if(!session || session.isDebug) return;
    var repartoRaw = session.reparto || ('privato_' + session.userId);
    var rep = repartoRaw.toLowerCase().replace(/\s+/g,'_');
    var isPrivato = !repartoRaw || repartoRaw.startsWith('privato_');
    // Mostra banner "Sincronizzazione in corso..."
    var _showSyncBanner = function(msg) {
      var b = document.getElementById('sync-banner');
      if(!b) {
        b = document.createElement('div');
        b.id = 'sync-banner';
        b.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99998;background:rgba(91,159,255,.95);color:#fff;font-size:12px;font-weight:700;text-align:center;padding:8px;letter-spacing:.5px;transition:opacity .3s';
        document.body.appendChild(b);
      }
      b.textContent = msg; b.style.opacity = '1'; b.style.display = 'block';
    };
    var _hideSyncBanner = function() {
      var b = document.getElementById('sync-banner');
      if(b){ b.style.opacity='0'; setTimeout(function(){ b.style.display='none'; }, 400); }
    };
    _showSyncBanner('⟳ Sincronizzazione dati...');
    window._widgetSyncPending = true;
    _startListeners(rep);
    try {
      // ── Logica v3.5.0: sovrascrittura diretta, Firestore è la fonte di verità ──

      // Turni
      if(!isPrivato) {
        var turniSnap = await getDocs(collection(db, 'reparti', rep, 'turni'));
        var turni = []; turniSnap.forEach(function(d){ turni.push(d.data()); });
        if(window.CDB) { await CDB.set('ct_t', turni); } else { localStorage.setItem('ct_t', JSON.stringify(turni)); }
      }

      var uid = session.userId;

      // Todo personali
      var todoSnap = await getDocs(collection(db, 'utenti', uid, 'todo'));
      var todo = []; todoSnap.forEach(function(d){ todo.push(d.data()); });
      if(window.CDB) { await CDB.set('ct_td', todo); } else { localStorage.setItem('ct_td', JSON.stringify(todo)); }

      // Agenda personale
      var agendaSnap = await getDocs(collection(db, 'utenti', uid, 'agenda'));
      var agenda = []; agendaSnap.forEach(function(d){ agenda.push(d.data()); });
      if(window.CDB) { await CDB.set('ct_ag', agenda); } else { localStorage.setItem('ct_ag', JSON.stringify(agenda)); }

      // Profilo utente
      var profSnap = await getDoc(doc(db, 'utenti', uid));
      if(profSnap.exists()) {
        var prof = profSnap.data();
        // Leggi ct_me PRIMA di sovrascriverlo — serve per preservare licenze locali
        var _lm = JSON.parse(localStorage.getItem('ct_me') || 'null');
        var _licenzeLocali = (_lm && _lm.licenzePool && _lm.licenzePool.length) ? _lm.licenzePool : null;
        var _ferieLocali   = (_lm && _lm.ferieRes) ? _lm.ferieRes : null;
        // Preserva ava locale se Firestore non ce l'ha
        if(!prof.ava && _lm && _lm.ava) prof.ava = _lm.ava;
        // Preserva privacy locale (condividiTurni è controllato dall'utente)
        if(_lm && _lm.privacy) {
          if(!prof.privacy) prof.privacy = _lm.privacy;
          else if(_lm.privacy.condividiTurni !== undefined) prof.privacy.condividiTurni = _lm.privacy.condividiTurni;
        }
        // Ripristina pool ferie/licenze e monte permessi studio se Firestore non li ha
        var _recuperatoLocali = _ripristinaDatiPersonali(prof, uid, prof.id, _lm);
        _setMeSanitized(prof);
        // Verifica TOS
        await window.FirebaseModule.verificaEForzaPrivacy(uid, prof);
        if(_recuperatoLocali && prof.uid) window.FirebaseModule.saveUserProfile(prof.uid, prof, prof.reparto).catch(function(){});
        // Ripristina preferenze
        if(prof.myPid) localStorage.setItem('ct_my_pid', String(prof.myPid));
        if(typeof window._straordLoadFirebase === 'function') window._straordLoadFirebase(prof);
        if(prof.meteoCitta) lsS('ct_meteo_citta', prof.meteoCitta);
        // Tema: il valore locale ha sempre priorità su Firestore
        var _localTema = null;
        try { _localTema = localStorage.getItem('ct_tema'); } catch(e3){}
        if(_localTema !== null && _localTema !== undefined) {
          if(typeof window.caricaTema === 'function') window.caricaTema();
        } else if(prof.tema !== undefined) {
          lsS('ct_tema', prof.tema);
          if(typeof window.caricaTema === 'function') window.caricaTema();
        } else {
          if(typeof window.caricaTema === 'function') window.caricaTema();
        }
        // Licenze: Firestore ha la priorità, ma se Firestore è vuoto preserva le locali
        if(prof.licenzePool && prof.licenzePool.length) {
          var _U2 = lsG('ct_u', []); var _found2 = false;
          for(var _i2=0; _i2<_U2.length; _i2++){
            if(_U2[_i2].id===prof.id || _U2[_i2].uid===prof.uid){ _U2[_i2].licenzePool=prof.licenzePool; _U2[_i2].ferieRes=prof.ferieRes||30; _found2=true; break; }
          }
          if(!_found2 && prof.id) _U2.push(prof);
          lsS('ct_u', _U2);
          // Aggiorna anche ct_p
          var _P2 = lsG('ct_p', []);
          _P2.forEach(function(p){ if(p.uid===prof.uid||p.id===prof.id){ p.licenzePool=prof.licenzePool; p.ferieRes=prof.ferieRes||30; } });
          lsS('ct_p', _P2);
        } else if(_licenzeLocali) {
          // Firestore non ha licenzePool — usa quelle locali salvate PRIMA della sovrascrittura
          prof.licenzePool = _licenzeLocali;
          prof.ferieRes    = _ferieLocali || 30;
          // Aggiorna ct_me con le licenze locali
          _setMeSanitized(prof);
          // Aggiorna ct_u
          var _U2loc = lsG('ct_u', []); var _f2 = false;
          for(var _j=0; _j<_U2loc.length; _j++){
            if(_U2loc[_j].id===prof.id||_U2loc[_j].uid===prof.uid){ _U2loc[_j].licenzePool=_licenzeLocali; _U2loc[_j].ferieRes=_ferieLocali||30; _f2=true; break; }
          }
          if(!_f2 && prof.id) _U2loc.push(prof);
          lsS('ct_u', _U2loc);
          // Aggiorna ct_p
          var _P2loc = lsG('ct_p', []);
          _P2loc.forEach(function(p){ if(p.uid===prof.uid||p.id===prof.id){ p.licenzePool=_licenzeLocali; p.ferieRes=_ferieLocali||30; } });
          lsS('ct_p', _P2loc);
          // Salva su Firebase per non perderle di nuovo
          if(window.FirebaseModule && prof.uid) {
            window.FirebaseModule.saveUserProfile(prof.uid, prof, prof.reparto).catch(function(){});
          }
        }
        if(prof.ct_recuperi) lsS('ct_recuperi', prof.ct_recuperi);
        if(prof.ct_fest_sopp) lsS('ct_fest_sopp', prof.ct_fest_sopp);
        if(prof.notif_prefs) lsS('ct_notif_prefs', prof.notif_prefs);
        /* §47 — l'anticipo scelto sul dispositivo NON viene sovrascritto dal
           cloud: un valore vecchio in Firestore riportava l'anticipo a 2h. */
        if(prof.notif_pre !== undefined){
          var _curPre = null;
          try { _curPre = localStorage.getItem('ct_notif_pre'); } catch(e){}
          var _curNum = parseInt(_curPre, 10);
          if(_curPre === null || isNaN(_curNum) || _curNum < 0) lsS('ct_notif_pre', prof.notif_pre);
        }
      }

      await this.syncUsers();

      // Carica personale (ct_p) da Firestore — necessario su nuovo dispositivo
      try {
        if(!isPrivato) {
          var personeSnap = await getDocs(collection(db, 'reparti', rep, 'persone'));
          var persone = []; personeSnap.forEach(function(d){ persone.push(d.data()); });
          if(persone.length > 0) {
            var localP = lsG('ct_p', []);
            var fbIds = persone.map(function(p){ return String(p.id); });
            var soloLocali = localP.filter(function(p){ return p.id && fbIds.indexOf(String(p.id)) === -1; });
            lsS('ct_p', persone.concat(soloLocali));
          }
        }
      } catch(e) { console.warn('carica persone:', e.message); }

      // Orari preset
      try {
        var orariSnap = await getDoc(doc(db, 'reparti', rep, 'config', 'orari'));
        if(orariSnap.exists()) localStorage.setItem('ct_orari', JSON.stringify(orariSnap.data()));
      } catch(e) {}

      // Todo/agenda condivisi
      try {
        var tdCondSnap = await getDocs(collection(db, 'reparti', rep, 'todo_condivisi'));
        var tdCond = []; tdCondSnap.forEach(function(d){ tdCond.push(d.data()); });
        if(window.CDB) { await CDB.set('ct_td_condivisi', tdCond); } else { localStorage.setItem('ct_td_condivisi', JSON.stringify(tdCond)); }
        var agCondSnap = await getDocs(collection(db, 'reparti', rep, 'agenda_condivisa'));
        var agCond = []; agCondSnap.forEach(function(d){ agCond.push(d.data()); });
        agCond.sort(function(a,b){ return a.data>b.data?1:-1; });
        if(window.CDB) { await CDB.set('ct_ag_condivisa', agCond); } else { localStorage.setItem('ct_ag_condivisa', JSON.stringify(agCond)); }
      } catch(e) {}

      // Ri-renderizza tutto
      var me = lsG('ct_me', null);
      if(typeof window.aggUI          === 'function') window.aggUI();
      if(typeof window.renderTurni    === 'function') window.renderTurni();
      if(typeof window.renderOggi     === 'function') window.renderOggi();
      if(typeof window.stats          === 'function') window.stats();
      if(typeof window.aggiornaWidget === 'function') window.aggiornaWidget();
      if(me && typeof window.renderWidgetProssimo === 'function') window.renderWidgetProssimo(me);
      if(me && typeof window.renderWidgetMeteo    === 'function') window.renderWidgetMeteo(me);
      if(typeof window.renderTodoAg   === 'function') window.renderTodoAg();
      if(typeof window.renderAgendaPg === 'function') window.renderAgendaPg();
      if(typeof window.renderOrariPreset === 'function') window.renderOrariPreset();
      if(typeof window.renderRecuperi === 'function') window.renderRecuperi();
      if(typeof window.aggNotifStatus === 'function') window.aggNotifStatus();
      if(window.AppState) AppState.refresh(); // notifica tutti i subscriber Pub/Sub
      window._widgetSyncPending = false;
      _hideSyncBanner();
      if(typeof window._hideSplash === 'function') window._hideSplash();
    } catch(e) {
      console.warn('onSessionRestore load:', e.message);
      window._widgetSyncPending = false;
      _hideSyncBanner();
      if(typeof window._hideSplash === 'function') window._hideSplash();
    }
    setTimeout(function(){ if(typeof window._ripristinaPagina === 'function') window._ripristinaPagina(); }, 400);
    setTimeout(function(){ window.FirebaseModule.initFCM().catch(function(e){ console.warn('initFCM restore:', e.message); }); }, 2500);
    setTimeout(function(){
      if(typeof window.scheduleAllTodoNotif === 'function') window.scheduleAllTodoNotif();
      if(typeof window.scheduleNotifMattutina === 'function') window.scheduleNotifMattutina();
      if(typeof window.controllaNotifiche === 'function') window.controllaNotifiche();
      if(typeof window.schedulaPreTurniFirebase === 'function') window.schedulaPreTurniFirebase();
    }, 1500);
  },

  // ── Sincronizza ct_users da Firestore ───────────────────────
  syncUsers: async function() {
    var rep = _reparto();
    if(!rep) return;
    try {
      var snap = await getDocs(collection(db, 'reparti', rep, 'utenti'));
      var arr = [];
      snap.forEach(function(d){ arr.push(d.data()); });
      if(arr.length > 0) {
        if(window.CDB) { CDB.set('ct_users', arr); } else { localStorage.setItem('ct_users', JSON.stringify(arr)); }
        // Collega automaticamente uid Firebase ai profili ct_p.
        // §26 — ANTI-OMONIMIA: SOLO nome+cognome COMPLETI ed esatti (due versi)
        // e solo se il candidato è UNICO. Vietati i match parziali (`indexOf`),
        // che agganciavano la persona sbagliata quando il nome coincide e il
        // cognome no (finendo per attribuire a me i suoi turni via uid).
        var P = lsG('ct_p', []);
        var changed = false;
        arr.forEach(function(u) {
          if(!u.uid || !u.nome) return;
          var uNome = ((u.nome||'')+' '+(u.cognome||'')).replace(/\s+/g,' ').trim().toLowerCase();
          var uNomeInv = ((u.cognome||'')+' '+(u.nome||'')).replace(/\s+/g,' ').trim().toLowerCase();
          if(!uNome || uNome.indexOf(' ') === -1) return;   // serve nome+cognome
          var cands = P.filter(function(p) {
            if(!p || p.uid) return false;
            var pn = (p.nome||'').replace(/\s+/g,' ').trim().toLowerCase();
            return pn && (pn === uNome || pn === uNomeInv);
          });
          if(cands.length !== 1) return;                    // 0 o >1 → non aggancio
          var p = cands[0];
          p.uid = u.uid;
          if(u.grado && !p.grado) p.grado = u.grado;
          if(u.ava && !p.ava) p.ava = u.ava;
          changed = true;
        });
        if(changed) {
          lsS('ct_p', P);
          if(typeof window.FirebaseModule !== 'undefined')
            window.FirebaseModule.savePersona().catch(function(){});
        }
      }
    } catch(e) { console.warn('syncUsers:', e.message); }
  },

  // ── Salva array turni su Firestore ──────────────────────────
  saveTurni: async function(turniArr) {
    var rep = _reparto();
    if(!rep || !turniArr) { console.warn('[saveTurni] rep o turniArr mancante'); return; }
    try {
      var arr = typeof turniArr === 'string' ? JSON.parse(turniArr) : turniArr;
      var session = JSON.parse(localStorage.getItem('ct_session') || 'null');
      var canManageAll = session && (session.ruolo === 'comandante' || session.ruolo === 'vice' || session.ruolo === 'superadmin');
      var currentUid = session && session.userId;
      if(!canManageAll) arr = arr.filter(function(t){ return currentUid && (t.ownerUid === currentUid || t.uid === currentUid || t.userId === currentUid); });
      if(!arr.length) return;

      // Raggruppa per anno-mese — aggiorna solo i mesi presenti, non tocca gli altri
      var mesiPresenti = {};
      arr.forEach(function(t){
        if(!t.id || !t.data) return;
        var ym = t.data.substring(0,7); // "2026-03"
        if(!mesiPresenti[ym]) mesiPresenti[ym] = [];
        mesiPresenti[ym].push(t);
      });

      var writes = [];
      Object.keys(mesiPresenti).forEach(function(ym){
        var turniMese = mesiPresenti[ym];
        var localIds = turniMese.map(function(t){ return String(t.id); });
        // Scrivi/aggiorna tutti i turni del mese
        turniMese.forEach(function(t){
          writes.push(setDoc(doc(db, 'reparti', rep, 'turni', String(t.id)), t));
        });
        // Cancella da Firestore solo i turni di QUESTO mese non più presenti in locale
        writes.push(
          getDocs(query(collection(db, 'reparti', rep, 'turni'), where('data', '>=', ym+'-01'), where('data', '<=', ym+'-31')))
          .then(function(snap){
            var del = [];
            snap.forEach(function(d){
              var remote = d.data();
              var mayDelete = canManageAll || (currentUid && (remote.ownerUid===currentUid || remote.uid===currentUid || remote.userId===currentUid));
              if(mayDelete && localIds.indexOf(d.id) === -1) del.push(deleteDoc(doc(db, 'reparti', rep, 'turni', d.id)));
            });
            return Promise.all(del);
          })
        );
      });

      await Promise.all(writes);
      console.log('[saveTurni] OK —', arr.length, 'turni su', rep);
    } catch(e) {
      console.warn('saveTurni:', e.message);
      _toast('Errore sync turni: ' + (e.code || e.message), 'err');
    }
  },

  // ── Riavvia i listener sul nuovo reparto dopo trasferimento ──
  loadReparto: async function(reparto) {
    if(!reparto) return;
    var rep = reparto.toLowerCase().replace(/\s+/g,'_');
    // Aggiorna ct_session con il nuovo reparto
    try {
      var sess = JSON.parse(localStorage.getItem('ct_session') || 'null');
      if(sess) { sess.reparto = rep; localStorage.setItem('ct_session', JSON.stringify(sess)); }
    } catch(e) {}
    // Riavvia i listener sul nuovo reparto
    _startListeners(rep);
    // Carica turni iniziali del nuovo reparto
    try {
      var turniSnap = await getDocs(collection(db, 'reparti', rep, 'turni'));
      var turni = []; turniSnap.forEach(function(d){ turni.push(d.data()); });
      if(window.CDB) { await CDB.set('ct_t', turni); } else { localStorage.setItem('ct_t', JSON.stringify(turni)); }
      if(typeof window.renderTurni === 'function') window.renderTurni();
      if(typeof window.renderOggi  === 'function') window.renderOggi();
      if(typeof window.stats       === 'function') window.stats();
    } catch(e) { console.warn('loadReparto turni:', e.message); }
    // Carica utenti del nuovo reparto
    try { await this.syncUsers(); } catch(e) {}
  },

  deleteTurno: async function(tid) {
    var rep = _reparto();
    if(!rep || !tid) return;    try {
      await deleteDoc(doc(db, 'reparti', rep, 'turni', String(tid)));
    } catch(e) { console.warn('deleteTurno:', e.message); _toast('Errore eliminazione turno', 'err'); }
  },

  // ── Salva array todo su Firestore (personale, per utente) ───
  saveTodo: async function(todoArr) {
    var session = JSON.parse(localStorage.getItem('ct_session') || 'null');
    var uid = session && session.userId;
    if(!uid || !todoArr) return;
    try {
      var arr = typeof todoArr === 'string' ? JSON.parse(todoArr) : todoArr;
      var writes = arr.map(function(t){
        if(!t.id) return Promise.resolve();
        return setDoc(doc(db, 'utenti', uid, 'todo', String(t.id)), t);
      });
      await Promise.all(writes);
    } catch(e) { console.warn('saveTodo:', e.message); }
  },

  // ── Salva array agenda su Firestore (personale, per utente) ─
  saveAgenda: async function(agArr) {
    var session = JSON.parse(localStorage.getItem('ct_session') || 'null');
    var uid = session && session.userId;
    if(!uid || !agArr) return;
    try {
      var arr = typeof agArr === 'string' ? JSON.parse(agArr) : agArr;
      var writes = arr.map(function(a){
        if(!a.id) return Promise.resolve();
        return setDoc(doc(db, 'utenti', uid, 'agenda', String(a.id)), a);
      });
      await Promise.all(writes);
    } catch(e) { console.warn('saveAgenda:', e.message); }
  },

  // ── Elimina documento todo da Firestore ─────────────────────
  deleteTodo: async function(id) {
    var session = JSON.parse(localStorage.getItem('ct_session') || 'null');
    var uid = session && session.userId;
    if(!uid) return;
    try { await deleteDoc(doc(db, 'utenti', uid, 'todo', String(id))); } catch(e) { console.warn('deleteTodo:', e.message); }
    // Cancella notifiche_push pendenti con titolo corrispondente
    try {
      var _ctTd = window.CDB ? (CDB.getSync('ct_td', []) || []) : JSON.parse(localStorage.getItem('ct_td')||'[]');
      // Il doc è già stato rimosso da ct_td prima di chiamare deleteTodo — non possiamo recuperare il titolo
      // Puliamo tutti i pending dell'utente con scheduleAt futuro che non hanno più un todo corrispondente
      var snap = await getDocs(collection(db, 'notifiche_push'));
      var tdIds = _ctTd.map(function(t){return "\u2705 C-Turni \u2014 "+t.tit;});
      snap.forEach(async function(d){
        var data=d.data();
        if(data.uid===uid && data.title && data.title.startsWith('\u2705 C-Turni') && !data.inviata){
          if(tdIds.indexOf(data.title)===-1) await deleteDoc(d.ref);
        }
      });
    } catch(e){}
  },

  // ── Elimina documento agenda da Firestore ───────────────────
  deleteAgenda: async function(id) {
    var session = JSON.parse(localStorage.getItem('ct_session') || 'null');
    var uid = session && session.userId;
    if(!uid) return;
    try { await deleteDoc(doc(db, 'utenti', uid, 'agenda', String(id))); } catch(e) { console.warn('deleteAgenda:', e.message); }
    // Cancella notifiche_push pendenti per appuntamenti eliminati
    try {
      var snap = await getDocs(collection(db, 'notifiche_push'));
      var agTitoli = (window.CDB ? (CDB.getSync('ct_ag', []) || []) : JSON.parse(localStorage.getItem('ct_ag')||'[]')).map(function(a){return '\uD83D\uDCC5 C-Turni \u2014 '+a.tit;});
      snap.forEach(async function(d){
        var data=d.data();
        if(data.uid===uid && data.title && data.title.startsWith('\uD83D\uDCC5 C-Turni') && !data.inviata){
          if(agTitoli.indexOf(data.title)===-1) await deleteDoc(d.ref);
        }
      });
    } catch(e){}
  },

  // ── Todo condivisi con il reparto ───────────────────────────
  saveTodoCondiviso: async function(item) {
    var rep = _reparto();
    if(!rep || rep.startsWith('privato_')) {
      _toast('Devi essere in un reparto per condividere', 'err');
      return;
    }
    if(!item || !item.id) return;
    try {
      await setDoc(doc(db, 'reparti', rep, 'todo_condivisi', String(item.id)), item);
    } catch(e) {
      console.warn('saveTodoCondiviso:', e.message);
      _toast('Errore salvataggio todo condiviso: ' + e.message, 'err');
    }
  },
  deleteTodoCondiviso: async function(id) {
    var rep = _reparto();
    if(!rep) return;
    try { await deleteDoc(doc(db, 'reparti', rep, 'todo_condivisi', String(id))); } catch(e) { console.warn('deleteTodoCondiviso:', e.message); }
  },

  // ── Agenda condivisa con il reparto ─────────────────────────
  saveAgendaCondivisa: async function(item) {
    var rep = _reparto();
    if(!rep || rep.startsWith('privato_')) {
      _toast('Devi essere in un reparto per condividere', 'err');
      return;
    }
    if(!item || !item.id) return;
    try {
      await setDoc(doc(db, 'reparti', rep, 'agenda_condivisa', String(item.id)), item);
    } catch(e) {
      console.warn('saveAgendaCondivisa:', e.message);
      _toast('Errore salvataggio agenda condivisa: ' + e.message, 'err');
    }
  },
  deleteAgendaCondivisa: async function(id) {
    var rep = _reparto();
    if(!rep) return;
    try { await deleteDoc(doc(db, 'reparti', rep, 'agenda_condivisa', String(id))); } catch(e) { console.warn('deleteAgendaCondivisa:', e.message); }
  },

  // ── Orari preset reparto ─────────────────────────────────────
  // ── Bacheca avvisi del Comando (Blocco 4) ─────────────────────
  saveBacheca: async function(item) {
    var rep = _reparto();
    if(!rep || rep.startsWith('privato_')) {
      _toast('Devi essere in un reparto per pubblicare', 'err');
      return;
    }
    if(!item || !item.id) return;
    try {
      await setDoc(doc(db, 'reparti', rep, 'bacheca', String(item.id)), item);
    } catch(e) {
      console.warn('saveBacheca:', e.message);
      _toast('Errore salvataggio avviso: ' + e.message, 'err');
    }
  },
  deleteBacheca: async function(id) {
    var rep = _reparto();
    if(!rep) return;
    try { await deleteDoc(doc(db, 'reparti', rep, 'bacheca', String(id))); } catch(e) { console.warn('deleteBacheca:', e.message); }
  },
  // Conferma di lettura di un avviso (Addetti): scrive SOLO il campo
  // `letture` (merge) → resta consentito anche a chi non è Comando,
  // perché non tocca titolo, testo, scadenza o urgenza dell'avviso.
  saveBachecaLettura: async function(id, letture) {
    var rep = _reparto();
    if(!rep || !id) return;
    try {
      await setDoc(doc(db, 'reparti', rep, 'bacheca', String(id)), { letture: letture || {} }, { merge: true });
    } catch(e) { console.warn('saveBachecaLettura:', e.message); }
  },
  saveOrariPreset: async function(orari) {
    var rep = _reparto();
    if(!rep || !orari) return;
    try { await setDoc(doc(db, 'reparti', rep, 'config', 'orari'), orari); } catch(e) { console.warn('saveOrariPreset:', e.message); }
  },

  // ── Aggiorna preferenza condivisione turni (privacy) ─────────
  aggiornaPrivacyTurni: async function(uid, condividiTurni) {
    if(!uid) return;
    try {
      // Usa updateDoc con dot notation per aggiornare solo condividiTurni senza toccare tosAccepted
      await updateDoc(doc(db, 'utenti', uid), { 'privacy.condividiTurni': condividiTurni });
      // Aggiorna anche nel reparto
      var rep = _reparto();
      if(rep) {
        try {
          await updateDoc(doc(db, 'reparti', rep, 'utenti', uid), { 'privacy.condividiTurni': condividiTurni });
        } catch(e2) {
          // Se il documento non esiste nel reparto, usa setDoc con merge
          await setDoc(doc(db, 'reparti', rep, 'utenti', uid), { privacy: { condividiTurni: condividiTurni } }, { merge: true });
        }
      }
    } catch(e) {
      // Fallback: se updateDoc fallisce (documento non esiste), usa setDoc con merge
      try {
        await setDoc(doc(db, 'utenti', uid), { privacy: { condividiTurni: condividiTurni } }, { merge: true });
      } catch(e2) { console.warn('aggiornaPrivacyTurni:', e2.message); }
    }
  },

  // ── Verifica TOS e forza accettazione per utenti vecchi ──────
  verificaEForzaPrivacy: async function(uid, userDocData) {
    // Se TOS già accettato, tutto ok
    if (userDocData && userDocData.privacy && userDocData.privacy.tosAccepted === true) {
      return true;
    }

    // Mostra il modal bloccante
    var modal = document.getElementById('modal-force-privacy');
    if (modal) {
      modal.style.display = 'flex';
      // Reset checkbox
      var fpTos = document.getElementById('fp-tos');
      var fpCond = document.getElementById('fp-condividi');
      if (fpTos) fpTos.checked = false;
      if (fpCond) fpCond.checked = true;
      if (typeof window.aggiornaFpBtn === 'function') window.aggiornaFpBtn();
    }

    // Attende che l'utente clicchi "Accetta e Continua"
    var condividiTurni = await new Promise(function(resolve) {
      window._fpResolve = resolve;
    });

    // Nascondi modal
    if (modal) modal.style.display = 'none';

    // Salva su Firestore
    var privacyObj = { tosAccepted: true, condividiTurni: condividiTurni };
    try {
      await setDoc(doc(db, 'utenti', uid), { privacy: privacyObj }, { merge: true });
      // Aggiorna anche nel reparto se presente
      var reparto = userDocData && userDocData.reparto ? userDocData.reparto.toLowerCase().replace(/\s+/g,'_') : null;
      if (reparto && !reparto.startsWith('privato_')) {
        await updateDoc(doc(db, 'reparti', reparto, 'utenti', uid), { 'privacy.condividiTurni': condividiTurni });
      }
    } catch(e) { console.warn('verificaEForzaPrivacy save:', e.message); }

    // Aggiorna ct_me locale
    try {
      var meLocale = JSON.parse(localStorage.getItem('ct_me') || 'null');
      if (meLocale) { meLocale.privacy = privacyObj; localStorage.setItem('ct_me', JSON.stringify(meLocale)); }
    } catch(e2) {}

    return true;
  },

  // ── Salva profilo personale (ct_me) su Firestore ────────────
  savePersonale: async function() {
    var rep = _reparto();
    if(!rep) return;
    try {
      var session = JSON.parse(localStorage.getItem('ct_session') || 'null');
      var me = JSON.parse(localStorage.getItem('ct_me') || 'null');
      if(!me || !session) return;
      var docId = session.userId.replace(/[@.]/g,'_');
      await setDoc(doc(db, 'reparti', rep, 'personale', docId), me);
    } catch(e) { console.warn('savePersonale:', e.message); }
  },

  // ── Salva persona aggiuntiva (ct_p) su Firestore ────────────
  savePersona: async function() {
    var rep = _reparto();
    if(!rep) return;
    try {
      var arr = window.CDB ? (CDB.getSync('ct_p', []) || []) : JSON.parse(localStorage.getItem('ct_p') || '[]');
      if(window.ctDedupPersone) arr=window.ctDedupPersone(arr);
      for(var i=0; i<arr.length; i++) {
        var p = arr[i];
        if(!p.id) continue;
        await setDoc(doc(db, 'reparti', rep, 'persone', String(p.id)), p);
      }
    } catch(e) { console.warn('savePersona:', e.message); }
  },

  // Elimina la stessa persona anche dal cloud: altrimenti il listener la ricrea in locale.
  deletePersona: async function(id) {
    var rep=_reparto();
    if(!rep||id===undefined||id===null) return;
    await deleteDoc(doc(db,'reparti',rep,'persone',String(id)));
  },

  // ── Salva array utenti (ct_users) su Firestore ──────────────
  saveUsers: async function(usersArr) {
    var rep = _reparto();
    if(!rep || !usersArr) return;
    try {
      var arr = typeof usersArr === 'string' ? JSON.parse(usersArr) : usersArr;
      for(var i=0; i<arr.length; i++) {
        var u = arr[i];
        if(!u.email) continue;
        var docId = u.uid || u.email.replace(/[@.]/g,'_');
        await setDoc(doc(db, 'reparti', rep, 'utenti', docId), u);
      }
    } catch(e) { console.warn('saveUsers:', e.message); _toast('Errore sync utenti', 'err'); }
  },

  // ── Aggiorna stato singolo utente su Firestore ───────────────
  aggiornaStatoUtente: async function(uid, stato) {
    var rep = _reparto();
    if(!rep || !uid) return;
    try {
      // Trova il docId corretto (uid o email_sanitized)
      var U = window.CDB ? (CDB.getSync('ct_users', []) || []) : JSON.parse(localStorage.getItem('ct_users') || '[]');
      var u = U.find(function(x){ return x.uid === uid || String(x.id) === String(uid); });
      var docId = (u && u.uid) ? u.uid : (u && u.email ? u.email.replace(/[@.]/g,'_') : uid);
      await setDoc(doc(db, 'reparti', rep, 'utenti', docId), { stato: stato }, { merge: true });
      // Aggiorna anche il profilo globale utente
      if(u && u.uid) {
        await setDoc(doc(db, 'utenti', u.uid), { stato: stato }, { merge: true });
      }
    } catch(e) { console.warn('aggiornaStatoUtente:', e.message); throw e; }
  },

  // ── Elimina turni di mesi specifici da Firebase (usato da import Excel Sostituisci) ──
  deleteTurniMesi: async function(mesiArr) {
    try {
      var rep = _reparto();
      if(!rep) return;
      var snap = await getDocs(collection(db, 'reparti', rep, 'turni'));
      var batch = [];
      snap.forEach(function(d){
        var t = d.data();
        if(t.data && mesiArr.indexOf(t.data.substring(0,7)) !== -1) {
          batch.push(deleteDoc(doc(db, 'reparti', rep, 'turni', d.id)));
        }
      });
      await Promise.all(batch);
    } catch(e){ console.warn('deleteTurniMesi:', e.message); }
  },

  // ── Migra turni personali (ferie/licenze) al nuovo reparto ──
  migraTurniPersonali: async function(vecchioReparto, nuovoReparto, uid) {
    try {
      var oggi = (function(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);})();
      var T = window.CDB ? (CDB.getSync('ct_t', []) || []) : JSON.parse(localStorage.getItem('ct_t') || '[]');
      var nuovoRep = (nuovoReparto||'').toLowerCase().replace(/\s+/g,'_');
      var _tipiPers = ['riposo','ferie','recupero','licenza','permesso','studio','937','104','ls','fest'];
      var personali = T.filter(function(t){
        // Fallback per turni vecchi senza categoria_evento: usa il tipo
        var isPersonale = t.categoria_evento === 'personale' ||
          (!t.categoria_evento && _tipiPers.indexOf(t.tipo) !== -1);
        return isPersonale && t.data >= oggi &&
               (!uid || String(t.pid) === String(uid) || t.uid === uid);
      });
      for(var i=0; i<personali.length; i++){
        var t = personali[i];
        t.reparto_id = nuovoReparto;
        if(nuovoRep && !nuovoRep.startsWith('privato_')) {
          await setDoc(doc(db, 'reparti', nuovoRep, 'turni', String(t.id)), t);
        }
      }
      // Aggiorna cache locale
      T.forEach(function(t){
        if(t.categoria_evento==='personale'&&t.data>=oggi&&(!uid||String(t.pid)===String(uid)||t.uid===uid))
          t.reparto_id=nuovoReparto;
      });
      if(window.CDB) { await CDB.set('ct_t', T); } else { localStorage.setItem('ct_t', JSON.stringify(T)); }
    } catch(e){ console.warn('migraTurniPersonali:', e.message); }
  },

  // ── Elimina turni di servizio di un utente da un reparto ────
  eliminaTurniServizioReparto: async function(reparto, uid) {
    try {
      var oggi = (function(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);})();
      var rep = (reparto||'').toLowerCase().replace(/\s+/g,'_');
      var _tipiPers = ['riposo','ferie','recupero','licenza','permesso','studio','937','104','ls','fest'];
      var _isServizio = function(t){ return t.categoria_evento === 'servizio' || (!t.categoria_evento && _tipiPers.indexOf(t.tipo) === -1); };
      if(rep && !rep.startsWith('privato_')) {
        var snap = await getDocs(collection(db, 'reparti', rep, 'turni'));
        var batch = [];
        snap.forEach(function(d){
          var t = d.data();
          if(_isServizio(t) && t.data >= oggi) {
            if(!uid || String(t.pid) === String(uid) || t.uid === uid) {
              batch.push(deleteDoc(doc(db, 'reparti', rep, 'turni', d.id)));
            }
          }
        });
        await Promise.all(batch);
      }
      // Aggiorna cache locale
      var T = window.CDB ? (CDB.getSync('ct_t', []) || []) : JSON.parse(localStorage.getItem('ct_t') || '[]');
      T = T.filter(function(t){
        if(_isServizio(t) && t.data >= oggi) {
          if(!uid || String(t.pid) === String(uid) || t.uid === uid) return false;
        }
        return true;
      });
      if(window.CDB) { await CDB.set('ct_t', T); } else { localStorage.setItem('ct_t', JSON.stringify(T)); }
    } catch(e){ console.warn('eliminaTurniServizioReparto:', e.message); }
  },

  // ── Chiamato da AuthModule.logout ───────────────────────────

  // ── Cancella tutti i dati di un utente da Firestore ─────────
  // Usato da resetAll('all') e da cancellazione account
  deleteUserData: async function(uid, rep) {
    var ops = [];
    try {
      // 1. Documento utente principale
      ops.push(deleteDoc(doc(db, 'utenti', uid)));
      // 2. Sub-collections personali (todo, agenda)
      var todoSnap = await getDocs(collection(db, 'utenti', uid, 'todo'));
      todoSnap.forEach(function(d){ ops.push(deleteDoc(doc(db, 'utenti', uid, 'todo', d.id))); });
      var agSnap = await getDocs(collection(db, 'utenti', uid, 'agenda'));
      agSnap.forEach(function(d){ ops.push(deleteDoc(doc(db, 'utenti', uid, 'agenda', d.id))); });
      // 3. Profilo nel reparto
      if(rep) {
        ops.push(deleteDoc(doc(db, 'reparti', rep, 'utenti', uid)));
        ops.push(deleteDoc(doc(db, 'reparti', rep, 'personale', uid)));
        // 4. Turni dell'utente nel reparto
        var turniSnap = await getDocs(collection(db, 'reparti', rep, 'turni'));
        turniSnap.forEach(function(d){
          var t = d.data();
          if(t.uid === uid || t.userId === uid) ops.push(deleteDoc(doc(db, 'reparti', rep, 'turni', d.id)));
        });
      }
      await Promise.all(ops);
      console.log('[C-Turni] deleteUserData completato per uid:', uid);
    } catch(e) { console.warn('deleteUserData:', e.message); }
  },

  // ── Carica profilo utente da Firestore ──────────────────────

  getUserProfile: async function(uid) {
    try {
      var _to = function() { return new Promise(function(_,r){ setTimeout(function(){ r(new Error('timeout')); }, 5000); }); };
      var snap = await Promise.race([ window._fbGetDoc(window._fbDoc(db, 'utenti', uid)), _to() ]);
      if(snap.exists()) return snap.data();
      var rep = _reparto();
      if(rep) {
        var snap2 = await Promise.race([ window._fbGetDoc(window._fbDoc(db, 'reparti', rep, 'utenti', uid)), _to() ]);
        if(snap2.exists()) return snap2.data();
      }
      return null;
    } catch(e) { console.warn('getUserProfile:', e.message); return null; }
  },



  // ── Salva profilo utente su Firestore ───────────────────────

  saveUserProfile: async function(uid, profile, reparto, opts) {
    try {
      var profileClean = Object.assign({}, profile);
      // opts.allowAnagraficaUpdate = true → l'utente ha modificato
      // esplicitamente Nome/Cognome in "Impostazioni Profilo": i nuovi
      // valori vanno scritti su /utenti/{uid} e reparti/{rep}/utenti/{uid}
      // senza essere ripristinati dalla protezione sottostante.
      var _allowAnag = !!(opts && opts.allowAnagraficaUpdate);

      // ── ANAGRAFICA PROTETTA (Nome / Cognome) ────────────────────
      // Nome e Cognome sono fissati in fase di iscrizione e NON devono
      // MAI essere sovrascritti dal nickname (bug storico). Leggiamo il
      // documento esistente e, se contiene già l'anagrafica, la conserviamo
      // su /utenti/{uid} e su reparti/{rep}/utenti/{uid}.
      try {
        var _anag = null;
        var _toAn = function(){ return new Promise(function(_,r){ setTimeout(function(){ r(new Error('timeout')); }, 4000); }); };
        if(window._fbGetDoc && window._fbDoc){
          var _snapAn = await Promise.race([ window._fbGetDoc(window._fbDoc(db, 'utenti', uid)), _toAn() ]);
          if(_snapAn && _snapAn.exists()){
            var _oldAn = _snapAn.data() || {};
            if(_oldAn.nome && String(_oldAn.nome).trim()){
              _anag = { nome: _oldAn.nome, cognome: _oldAn.cognome || '' };
            }
          }
          if(reparto && !_anag){
            var _repAn = reparto.toLowerCase().replace(/\s+/g,'_');
            var _snapRp = await Promise.race([ window._fbGetDoc(window._fbDoc(db, 'reparti', _repAn, 'utenti', uid)), _toAn() ]);
            if(_snapRp && _snapRp.exists()){
              var _oldRp = _snapRp.data() || {};
              if(_oldRp.nome && String(_oldRp.nome).trim()){
                _anag = { nome: _oldRp.nome, cognome: _oldRp.cognome || '' };
              }
            }
          }
        }
        if(_allowAnag){
          // Modifica esplicita dell'utente: normalizza e salva i nuovi valori.
          profileClean.nome    = String(profileClean.nome || '').replace(/\s+/g,' ').trim();
          profileClean.cognome = String(profileClean.cognome || '').replace(/\s+/g,' ').trim();
        } else {
          if(_anag){
            profileClean.nome    = _anag.nome;
            profileClean.cognome = _anag.cognome;
          }
          // Difesa: se il nome coincide col nickname, è un dato corrotto:
          // non propagarlo (il campo nickname resta separato).
          if(profileClean.nickname && profileClean.nome &&
             String(profileClean.nome).trim().toLowerCase() === String(profileClean.nickname).trim().toLowerCase() &&
             !(profileClean.cognome && String(profileClean.cognome).trim())){
            delete profileClean.nome;
          }
        }
      } catch(eAn){ /* primo salvataggio: nessuna anagrafica pregressa */ }

      // Protezione anti-azzeramento: un pool licenze vuoto NON deve essere scritto,
      // perché `setDoc` con merge:sovrascrive gli array presenti (una merge ignora
      // solo i campi assenti, non un array vuoto). Così il cloud non perde il pool.
      if(Array.isArray(profileClean.licenzePool) && profileClean.licenzePool.length === 0) {
        delete profileClean.licenzePool;
      }

      // Se ava è base64, prova upload su Storage per ottenere URL https
      if(profileClean.ava && profileClean.ava.startsWith('data:')) {
        try {
          var fotoUrl = await window.FirebaseModule.uploadFotoProfilo(uid, profileClean.ava);
          if(fotoUrl) {
            profileClean.ava = fotoUrl;
            profileClean.fotoURL = fotoUrl;
            try {
              var _meUp = JSON.parse(localStorage.getItem('ct_me') || 'null');
              if(_meUp) { _meUp.ava = fotoUrl; _meUp.fotoURL = fotoUrl; localStorage.setItem('ct_me', JSON.stringify(_meUp)); }
              var _sessUp = JSON.parse(localStorage.getItem('ct_session') || 'null');
              if(_sessUp) { _sessUp.ava = fotoUrl; _sessUp.fotoURL = fotoUrl; localStorage.setItem('ct_session', JSON.stringify(_sessUp)); }
            } catch(e3) {}
          } else {
            // Upload fallito — non salvare base64 su Firestore (troppo grande)
            delete profileClean.ava;
          }
        } catch(e2) {
          console.warn('uploadFoto in saveUserProfile:', e2.message);
          delete profileClean.ava; // non salvare base64
        }
      }

      // Salva profilo completo in /utenti/{uid} — merge:true per non cancellare campi esistenti
      await window._fbSetDoc(window._fbDoc(db, 'utenti', uid), profileClean, { merge: true });

      // Nel reparto salva solo i campi necessari — NO avatar (evita documenti enormi)
      if(reparto) {
        var rep = reparto.toLowerCase().replace(/\s+/g,'_');
        var profileReparto = {
          uid:          profileClean.uid || uid,
          email:        profileClean.email || '',
          nome:         profileClean.nome || '',
          cognome:      profileClean.cognome || '',
          grado:        profileClean.grado || '',
          ruolo:        profileClean.ruolo || 'addetto',
          stato:        profileClean.stato || 'pending',
          reparto:      profileClean.reparto || reparto,
          tipo:         profileClean.tipo || '',
          registratoIl: profileClean.registratoIl || '',
          privacy:      profileClean.privacy || null
        };
        // Aggiungi ava solo se è un URL https (non base64)
        if(profileClean.ava && profileClean.ava.startsWith('https')) {
          profileReparto.ava = profileClean.ava;
        }
        await window._fbSetDoc(window._fbDoc(db, 'reparti', rep, 'utenti', uid), profileReparto);
      }

    } catch(e) { console.warn('saveUserProfile:', e.message); }
  },

  // ── Trasferimento disposto dal Comando ──────────────────────────
  trasferisciUtenteReparto: async function(uid, vecchioReparto, nuovoReparto) {
    if(!uid || !nuovoReparto) throw new Error('Dati trasferimento non validi');
    var oldRep = String(vecchioReparto || '').toLowerCase().replace(/\s+/g, '_');
    var newRep = String(nuovoReparto).toLowerCase().replace(/\s+/g, '_');
    if(oldRep === newRep) throw new Error('Il militare è già assegnato a questo reparto');
    var snap = await getDoc(doc(db, 'utenti', uid));
    if(!snap.exists()) throw new Error('Profilo del militare non trovato');
    var profile = Object.assign({}, snap.data());
    profile.uid = profile.uid || uid;
    profile.reparto = newRep;
    if(profile.ruolo !== 'superadmin') profile.ruolo = 'addetto';
    profile.stato = profile.ruolo === 'superadmin' ? 'approved' : 'pending';
    var profileReparto = {
      uid: profile.uid, email: profile.email || '', nome: profile.nome || '', cognome: profile.cognome || '',
      grado: profile.grado || '', ruolo: profile.ruolo, stato: profile.stato, reparto: newRep,
      tipo: profile.tipo || '', registratoIl: profile.registratoIl || '', privacy: profile.privacy || null
    };
    if(profile.ava && profile.ava.startsWith('https')) profileReparto.ava = profile.ava;
    var batch = writeBatch(db);
    batch.set(doc(db, 'utenti', uid), profile, { merge: true });
    batch.set(doc(db, 'reparti', newRep, 'utenti', uid), profileReparto);
    if(oldRep && !oldRep.startsWith('privato_')) batch.delete(doc(db, 'reparti', oldRep, 'utenti', uid));
    await batch.commit();
  },

  // ── Upload foto profilo su Firebase Storage + salva URL su Firestore ────────
  uploadFotoProfilo: async function(uid, dataUrl) {
    try {
      // Elimina foto precedente se esiste
      try {
        var oldRef = storageRef(storage, 'foto_profilo/' + uid + '.jpg');
        await deleteObject(oldRef);
      } catch(e) { /* non esiste ancora, ok */ }
      // Carica nuova foto su Storage
      var newRef = storageRef(storage, 'foto_profilo/' + uid + '.jpg');
      await uploadString(newRef, dataUrl, 'data_url');
      // Ottieni URL reale permanente
      var url = await getDownloadURL(newRef);
      // Salva fotoURL nel documento utente su Firestore (updateDoc per non sovrascrivere altri campi)
      await updateDoc(doc(db, 'utenti', uid), { ava: url, fotoURL: url });
      return url;
    } catch(e) {
      console.warn('uploadFotoProfilo:', e.message);
      return null;
    }
  },

  // ── Elimina tutti i turni di un utente (writeBatch) ─────────
  deleteTurniUtente: async function(uid, myPid) {
    var rep = _reparto();
    if(!rep) return;
    try {
      var snap = await getDocs(collection(db, 'reparti', rep, 'turni'));
      var batch = writeBatch(db);
      var count = 0;
      snap.forEach(function(d){
        var t = d.data();
        if(t.uid === uid || String(t.pid) === String(myPid) || String(t.pid) === String(uid)){
          batch.delete(d.ref);
          count++;
          // Firestore batch limit = 500
          if(count % 499 === 0){ batch.commit(); batch = writeBatch(db); }
        }
      });
      if(count > 0) await batch.commit();
    } catch(e) { console.warn('deleteTurniUtente:', e.message); throw e; }
  },

  // ── Dino leaderboard ─────────────────────────────────────────
  saveDinoScore: async function(uid, nome, score, reparto) {
    if(!reparto || reparto.startsWith('privato_')) return;
    try {
      var rep = reparto.toLowerCase().replace(/\s+/g,'_');
      var existing = null;
      try {
        var snap = await getDoc(doc(db, 'reparti', rep, 'dino_scores', uid));
        if(snap.exists()) existing = snap.data();
      } catch(e){}
      // Salva solo se è un nuovo record
      if(!existing || score > (existing.score||0)){
        await setDoc(doc(db, 'reparti', rep, 'dino_scores', uid), {
          uid: uid, nome: nome, score: score, ts: new Date().toISOString()
        });
      }
    } catch(e) { console.warn('saveDinoScore:', e.message); }
  },
  getDinoLeaderboard: async function(reparto) {
    if(!reparto || reparto.startsWith('privato_')) return [];
    try {
      var rep = reparto.toLowerCase().replace(/\s+/g,'_');
      var snap = await getDocs(collection(db, 'reparti', rep, 'dino_scores'));
      var arr = [];
      snap.forEach(function(d){ arr.push(d.data()); });
      arr.sort(function(a,b){ return b.score - a.score; });
      return arr.slice(0,5);
    } catch(e) { return []; }
  },

  // ── Elimina utente da reparto (usato da Comandante in Gestione Membri) ──
  deleteUserFromReparto: async function(uid, repId) {
    try {
      if(repId) {
        var rep = repId.toLowerCase().replace(/\s+/g,'_');
        await window._fbDeleteDoc(window._fbDoc(db, 'reparti', rep, 'utenti', uid));
      }
      // Aggiorna stato su /utenti/{uid} senza eliminare l'account
      try { await window._fbSetDoc(window._fbDoc(db, 'utenti', uid), { stato:'rejected', reparto:'' }, { merge:true }); } catch(e2){}
    } catch(e) { console.warn('deleteUserFromReparto:', e.message); }
  },



  // ── Carica utenti di un reparto ─────────────────────────────

  getUsersByReparto: async function(reparto) {

    try {

      var rep = reparto.toLowerCase().replace(/\s+/g,'_');

      var snap = await window._fbGetDocs(window._fbCollection(db, 'reparti', rep, 'utenti'));

      var arr = [];

      snap.forEach(function(d){ arr.push(d.data()); });

      return arr;

    } catch(e) { console.warn('getUsersByReparto:', e.message); return []; }

  },



  // ── Collega persona Excel all'utente Firebase ────────────────

  linkPersonaToUser: async function(uid, personaId, personaNome) {

    try {

      var session = JSON.parse(localStorage.getItem('ct_session')||'null');

      if(!session) return;

      var rep = session.reparto.toLowerCase().replace(/\s+/g,'_');

      await window._fbSetDoc(window._fbDoc(db, 'reparti', rep, 'link_utenti', uid),

        { uid: uid, personaId: String(personaId), personaNome: personaNome,

          aggiornatoIl: new Date().toISOString() });

    } catch(e) { console.warn('linkPersonaToUser:', e.message); }

  },


  // ── FCM: richiedi permesso e salva token ───────────────────
  initFCM: async function() {
    if(!messaging) { console.warn('[FCM] messaging non inizializzato'); return; }
    // Evita esecuzioni concorrenti/duplicate (login + restore chiamano entrambi).
    if(window._fcmRunning) { console.log('[FCM] init già in corso — skip'); return; }
    window._fcmRunning = true;
    setTimeout(function(){ window._fcmRunning = false; }, 15000); // reset di sicurezza
    try {
      var perm = Notification.permission;
      console.log('[FCM] Permesso notifiche:', perm);
      if(perm === 'denied') { console.warn('[FCM] Permesso negato dall\'utente'); window._fcmRunning = false; return; }
      if(perm !== 'granted') {
        perm = await Notification.requestPermission();
        if(perm !== 'granted') { console.warn('[FCM] Permesso non concesso:', perm); window._fcmRunning = false; return; }
      }
      // Trova o registra il SW FCM — prova scope multipli per compatibilità con hosting diversi
      var swReg = null;
      var swScopes = ['/C-Turni/', '/', location.pathname.replace(/\/[^/]*$/, '/') || '/'];
      for(var _si = 0; _si < swScopes.length; _si++) {
        try { swReg = await navigator.serviceWorker.getRegistration(swScopes[_si]); } catch(e2) {}
        if(swReg) { console.log('[FCM] SW trovato per scope:', swScopes[_si]); break; }
      }
      if(!swReg) {
        console.log('[FCM] SW non trovato, registro...');
        var swUrl = location.pathname.replace(/\/[^/]*$/, '/') + 'firebase-messaging-sw.js';
        try {
          swReg = await navigator.serviceWorker.register(swUrl);
        } catch(e3) {
          swReg = await navigator.serviceWorker.register('/C-Turni/firebase-messaging-sw.js', { scope: '/C-Turni/' });
        }
        await navigator.serviceWorker.ready;
      }
      console.log('[FCM] SW registrato:', swReg.scope);
      // Prova a ottenere il token con un retry in caso di fallimento transitorio
      var token = null;
      for(var _retry = 0; _retry < 3; _retry++) {
        try {
          token = await getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: swReg });
          if(token) break;
        } catch(eTok) { console.warn('[FCM] getToken tentativo', _retry+1, ':', eTok.message); }
        if(_retry < 2) await new Promise(function(r){ setTimeout(r, 2000); });
      }
      if(!token) { console.warn('[FCM] Token non ottenuto dopo 3 tentativi — verifica VAPID_KEY e SW'); window._fcmRunning = false; return; }
      console.log('[FCM] Token ottenuto:', token.substring(0,20)+'...');
      // Salva token su Firestore
      var session = JSON.parse(localStorage.getItem('ct_session') || 'null');
      if(session && session.userId) {
        var uid = session.userId;
        // Salva token in array (multi-device) — usa arrayUnion per non duplicare
        await setDoc(doc(db, 'utenti', uid), {
          fcmToken: token,
          fcmTokens: arrayUnion(token),
          fcmAggiornato: new Date().toISOString()
        }, { merge: true });
        var rep = _reparto();
        if(rep) {
          await setDoc(doc(db, 'reparti', rep, 'utenti', uid), {
            fcmToken: token,
            fcmTokens: arrayUnion(token),
            fcmAggiornato: new Date().toISOString()
          }, { merge: true });
        }
        localStorage.setItem('ct_fcm_token', token);
        console.log('[FCM] Token salvato su Firestore per uid:', uid);
      } else {
        console.warn('[FCM] Nessuna sessione attiva — token non salvato');
      }
      // Messaggi in foreground → toast + notifica nativa (binding una sola volta,
      // altrimenti ogni login/restore aggiunge un listener → notifiche duplicate).
      if(!window._fcmMsgBound) {
        window._fcmMsgBound = true;
        onMessage(messaging, function(payload) {
          var title = (payload.notification && payload.notification.title) || 'C-Turni';
          var body  = (payload.notification && payload.notification.body)  || '';
          if(typeof window.toast === 'function') window.toast('\uD83D\uDD14 ' + title + (body ? ': ' + body : ''), 'ok');
          if(Notification.permission === 'granted') new Notification(title, { body: body, icon: _NOTIF_ICON });
        });
      }
      window._fcmRunning = false;
    } catch(e) { console.error('[FCM] Errore initFCM:', e.message, e); window._fcmRunning = false; }
  },

  // ── §46 · Lettura una-tantum dei turni del reparto (per la verifica notifiche) ──
  fetchTurniOnce: async function(reparto) {
    try {
      var rep = reparto || _reparto();
      if(!rep) return null;
      var snap = await getDocs(collection(db, 'reparti', rep, 'turni'));
      var out = [];
      snap.forEach(function(d){ var v = d.data(); if(v) { if(!v.id) v.id = d.id; out.push(v); } });
      return out;
    } catch(e) { console.warn('[fetchTurniOnce]', e && e.message); return null; }
  },

  /* ══ §53 · PRIMO UTENTE DEL REPARTO ═══════════════════════════════════
     Un reparto "nuovo" (senza documento /reparti/{id}) deve poter nascere dal
     primo iscritto: diventa comandante approvato e crea il documento reparto.
     Ordine obbligatorio (le regole lo richiedono):
       1) /utenti/{uid}  → comandante + approved (reparto ancora inesistente)
       2) /reparti/{id}  → createdBy = uid
       3) /reparti/{id}/utenti/{uid} → comandante + approved
     Chi si iscrive dopo trova il documento e resta addetto/pending. */
  repartoExists: async function(repartoId) {
    try {
      if(!repartoId) return false;
      var rep = String(repartoId).toLowerCase().replace(/\s+/g, '_');
      var snap = await getDoc(doc(db, 'reparti', rep));
      return !!(snap && snap.exists());
    } catch(e) {
      console.warn('[repartoExists]', e && e.message);
      return null;   // null = non verificabile (offline/permessi)
    }
  },

  provisionFirstCommander: async function(uid, profile, repartoId) {
    if(!uid || !repartoId) return false;
    var rep = String(repartoId).toLowerCase().replace(/\s+/g, '_');
    if(rep.indexOf('privato_') === 0) return false;      // i privati non hanno comando
    try {
      var prof = Object.assign({}, profile, {
        uid: uid,
        ruolo: 'comandante',
        stato: 'approved',
        reparto: rep
      });
      // 1) profilo globale (la regola lo permette solo se il reparto non esiste)
      await this.saveUserProfile(uid, prof, null);
      // 2) documento reparto con createdBy = primo comandante
      await setDoc(doc(db, 'reparti', rep), {
        id: rep,
        createdBy: uid,
        nome: rep.replace(/_/g, ' ').replace(/\b\w/g, function(c){ return c.toUpperCase(); }),
        tipo: prof.tipo || '',
        creatoIl: new Date().toISOString()
      }, { merge: true });
      // 3) iscrizione al reparto come comandante approvato
      await this.saveUserProfile(uid, prof, rep);
      console.log('[§53] Primo comandante creato per il reparto', rep);
      return true;
    } catch(e) {
      console.warn('[§53] provisionFirstCommander:', e && e.message);
      return false;
    }
  },

  /* Garantisce che un reparto già attivo abbia il documento: senza di esso un
     nuovo iscritto verrebbe scambiato per "primo" (rischio escalation). */
  ensureRepartoDoc: async function(repartoId, uid, nome, tipo) {
    try {
      if(!repartoId) return false;
      var rep = String(repartoId).toLowerCase().replace(/\s+/g, '_');
      if(rep.indexOf('privato_') === 0) return false;
      var snap = await getDoc(doc(db, 'reparti', rep));
      if(snap && snap.exists()) return false;      // già presente: niente da fare
      await setDoc(doc(db, 'reparti', rep), {
        id: rep,
        createdBy: uid || '',
        nome: nome || rep.replace(/_/g, ' '),
        tipo: tipo || '',
        creatoIl: new Date().toISOString(),
        backfill: true
      }, { merge: true });
      return true;
    } catch(e) { console.warn('[ensureRepartoDoc]', e && e.message); return false; }
  },

  // ── FCM: schedula push scrivendo su Firestore (letta da Cloud Function/Extension) ──
  schedulePush: async function(uid, title, body, scheduleISO, notifTag) {
    try {
      // ID deterministico: evita duplicati per stesso utente+titolo+giorno
      var dayKey = (scheduleISO || new Date().toISOString()).slice(0, 10);
      var docId = uid + '_' + btoa(encodeURIComponent(title)).replace(/[^a-zA-Z0-9]/g,'').slice(0,20) + '_' + dayKey;
      var data = {
        uid: uid, title: title, body: body,
        scheduleAt: scheduleISO || new Date().toISOString(),
        inviata: false, creatoIl: new Date().toISOString()
      };
      /* §46 — tag deterministico: usato dal sender e dal SW per la deduplica */
      if(notifTag) data.tag = String(notifTag);
      // Push verso un altro utente: serve il campo `reparto` (rules: solo il Comando del reparto)
      var myUid = null, myRep = null;
      try {
        var sess = JSON.parse(localStorage.getItem('ct_session') || 'null');
        var meObj = JSON.parse(localStorage.getItem('ct_me') || 'null');
        myUid = sess && sess.userId;
        myRep = (sess && sess.reparto) || (meObj && meObj.reparto) || '';
        myRep = String(myRep).toLowerCase().replace(/\s+/g, '_');
      } catch(e){}
      if(myUid && String(uid) !== String(myUid) && myRep){
        data.reparto = myRep;
        // Suffisso unico: due push diverse nello stesso giorno non si sovrappongono
        docId += '_' + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
      }
      await setDoc(doc(db, 'notifiche_push', docId), data);
    } catch(e) { console.warn('schedulePush:', e.message); }
  },

  // ── Salva notifica nel profilo utente su Firestore ───────────
  saveNotifica: async function(uid, notif) {
    if(!uid || !notif) return;
    try {
      await setDoc(doc(db, 'utenti', uid, 'notifiche', String(notif.id)), notif);
    } catch(e) { console.warn('saveNotifica:', e.message); }
  },

  // ── Salva una richiesta nella collezione del reparto ──────────
  saveRichiesta: async function(reparto, richiesta) {
    if(!reparto || !richiesta) return;
    try {
      var rid = richiesta.id || (Date.now().toString(36) + Math.random().toString(36).slice(2,8));
      richiesta.id = rid;
      await setDoc(doc(db, 'reparti', reparto, 'richieste', rid), richiesta);
      return rid;
    } catch(e) { console.warn('saveRichiesta:', e.message); throw e; }
  },

  // ── Aggiorna i soli campi consentiti di una richiesta ─────────
  updateRichiesta: async function(reparto, rid, patch) {
    if(!reparto || !rid || !patch) return;
    try {
      await updateDoc(doc(db, 'reparti', reparto, 'richieste', rid), patch);
    } catch(e) { console.warn('updateRichiesta:', e.message); throw e; }
  },

  // ── Elimina notifica da Firestore ────────────────────────────
  deleteNotifica: async function(nid) {
    try {
      var session = JSON.parse(localStorage.getItem('ct_session')||'null');
      if(!session || !session.userId) return;
      var uid = session.userId;
      var sidStr = String(nid);
      // Prova prima con l'id diretto
      try { await deleteDoc(doc(db, 'utenti', uid, 'notifiche', sidStr)); } catch(e){}
      // Cerca anche per campo id numerico (notifiche salvate con id float)
      var snap = await getDocs(collection(db, 'utenti', uid, 'notifiche'));
      snap.forEach(async function(d){
        if(String(d.data().id) === sidStr) {
          try { await deleteDoc(d.ref); } catch(e){}
        }
      });
    } catch(e) { console.warn('deleteNotifica:', e.message); }
  },

  // ── Segna notifica come letta su Firestore ───────────────────
  segnaNotificaLetta: async function(nid) {
    try {
      var session = JSON.parse(localStorage.getItem('ct_session')||'null');
      if(!session || !session.userId) return;
      var uid = session.userId;
      var sidStr = String(nid);
      // Prova con id diretto
      try { await setDoc(doc(db, 'utenti', uid, 'notifiche', sidStr), {letta:true}, {merge:true}); } catch(e){}
      // Cerca anche per campo id
      var snap = await getDocs(collection(db, 'utenti', uid, 'notifiche'));
      snap.forEach(async function(d){
        if(String(d.data().id) === sidStr) {
          try { await setDoc(d.ref, {letta:true}, {merge:true}); } catch(e){}
        }
      });
    } catch(e) { console.warn('segnaNotificaLetta:', e.message); }
  },

  signOut: function() {
    _stopListeners();
    signOut(auth).catch(function(e){ console.warn('signOut:', e.message); });
  }

};

// La sessione UI deve corrispondere sempre alla sessione Firebase autorevole.
// Offline il modulo non viene caricato e la cache locale resta consultabile.
onAuthStateChanged(auth, function(user) {
  var session = null;
  try { session = JSON.parse(localStorage.getItem('ct_session') || 'null'); } catch(e) {}
  if(session && !session.isDebug && (!user || user.uid !== session.userId)) {
    _stopListeners();
    localStorage.removeItem('ct_session');
    localStorage.removeItem('ct_me');
    if(window.AuthModule && typeof window.AuthModule.showLogin === 'function') window.AuthModule.showLogin();
  }
});

// ── Notifica app che FirebaseModule e' pronto ────────────────────
window.dispatchEvent(new CustomEvent('firebase-ready'));
console.log('[Firebase] FirebaseModule pronto.');
