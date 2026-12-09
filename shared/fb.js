// Adaptador Firebase: oferece aos apps a mesma interface de banco usada na versão do Claude
// (collection(...).onSnapshot / doc(k).set), com login e sincronização entre aparelhos.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut, setPersistence, browserLocalPersistence } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { firebaseConfig } from './config.js';

const APP = document.documentElement.dataset.app; // "estudos" | "financas"
const fb = initializeApp(firebaseConfig);
const auth = getAuth(fb);
setPersistence(auth, browserLocalPersistence).catch(() => {});
const fs = initializeFirestore(fb, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });

let resolveDb; const dbReady = new Promise(r => (resolveDb = r));
// Interface que os apps já usam
window.claude = { use: async (name) => (name === 'db' ? dbReady : null) };

function makeDb(uid) {
  const base = ['users', uid, APP];
  return {
    collection: () => ({
      onSnapshot: (next, err) => onSnapshot(collection(fs, ...base), { includeMetadataChanges: true }, next, err),
      doc: (k) => ({ set: (v) => setDoc(doc(fs, ...base, k), v) })
    })
  };
}

// ---- Tela de login ----
const css = `#lg{position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:24px;background:var(--bg,#fff);font-family:inherit}
#lg[hidden]{display:none}#lg .bx{width:100%;max-width:360px;display:grid;gap:12px}
#lg h1{margin:0 0 4px;font-size:30px}#lg p{margin:0;color:var(--mut,#666);font-size:15px}
#lg input{font:16px inherit;min-height:46px;padding:8px 12px;border:1px solid var(--line,#ddd);border-radius:12px;width:100%;background:var(--card,#fff);color:inherit}
#lg button{min-height:48px;border-radius:14px;border:1px solid var(--line,#ddd);background:#fff;font:600 16px inherit;color:#1d2353;cursor:pointer}
#lg .pri{background:var(--accent,#1a1817);color:#fff;border-color:transparent}#lg .or{text-align:center;font-size:13px;color:var(--mut,#888)}
#lg .err{color:#b3261e;font-size:14px;min-height:20px}#lg .lnk{border:0;background:none;color:inherit;min-height:36px;font-size:14px;text-decoration:underline}`;
const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
const lg = document.createElement('div'); lg.id = 'lg'; lg.hidden = true;
lg.innerHTML = `<div class="bx"><h1>${APP === 'financas' ? 'Finanças' : 'Estudos QCO'}</h1><p>Entre para ver e sincronizar seus dados entre celular e computador.</p>
<button id="lgG">Entrar com Google</button><div class="or">ou com e-mail e senha</div>
<input id="lgE" type="email" autocomplete="email" placeholder="e-mail"><input id="lgS" type="password" autocomplete="current-password" placeholder="senha (mín. 6 caracteres)">
<button class="pri" id="lgIn">Entrar</button><button id="lgUp">Criar conta</button><button class="lnk" id="lgRs">Esqueci a senha</button><div class="err" id="lgErr"></div></div>`;
document.body.appendChild(lg);
const $ = (s) => lg.querySelector(s);
const msg = (e) => { const m = { 'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/email-already-in-use': 'Este e-mail já tem conta: use Entrar.', 'auth/weak-password': 'A senha precisa de pelo menos 6 caracteres.', 'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Use e-mail e senha.', 'auth/unauthorized-domain': 'Este endereço ainda não foi autorizado no Firebase.' }; $('#lgErr').textContent = m[e.code] || 'Não foi possível entrar (' + (e.code || e.message) + ').'; };
$('#lgG').onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch(msg);
$('#lgIn').onclick = () => signInWithEmailAndPassword(auth, $('#lgE').value.trim(), $('#lgS').value).catch(msg);
$('#lgUp').onclick = () => createUserWithEmailAndPassword(auth, $('#lgE').value.trim(), $('#lgS').value).catch(msg);
$('#lgRs').onclick = () => { const e = $('#lgE').value.trim(); if (!e) return ($('#lgErr').textContent = 'Digite seu e-mail acima.'); sendPasswordResetEmail(auth, e).then(() => ($('#lgErr').textContent = 'Enviamos um link para redefinir a senha.'), msg); };

let started = false;
onAuthStateChanged(auth, (u) => {
  if (u) { lg.hidden = true; if (!started) { started = true; resolveDb(makeDb(u.uid)); } }
  else if (started) { location.reload(); }
  else { lg.hidden = false; }
});
window.sair = () => signOut(auth);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
