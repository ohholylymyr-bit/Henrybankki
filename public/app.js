import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithCustomToken, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

const cfg = window.HENRYBANKKI_CONFIG;
const authView = document.querySelector("#authView");
const appView = document.querySelector("#appView");
const form = document.querySelector("#authForm");
const message = document.querySelector("#authMessage");
const submit = document.querySelector("#authSubmit");
let mode = "login";
let auth = null;

document.querySelector("#year").textContent = new Date().getFullYear();

function setMessage(text, error = true) {
  message.textContent = text;
  message.style.color = error ? "#ffb6a8" : "#a8e5c1";
}
function setMode(next) {
  mode = next;
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === mode));
  document.querySelector("#authTitle").textContent = mode === "login" ? "Tervetuloa takaisin" : "Luo oma tunnus";
  document.querySelector("#authDesc").textContent = mode === "login" ? "Kirjaudu käyttäjätunnuksellasi." : "Valitse itsellesi käyttäjätunnus ja PIN.";
  submit.innerHTML = mode === "login" ? 'Kirjaudu sisään <span>→</span>' : 'Luo leikkipankkitili <span>→</span>';
  document.querySelector("#pin").autocomplete = mode === "login" ? "current-password" : "new-password";
  setMessage("");
}
document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => setMode(b.dataset.tab)));

async function callApi(path, body) {
  const response = await fetch(path, { method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Pyyntö epäonnistui.");
  return data;
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (!auth) return setMessage("Firebase-asetukset puuttuvat. Tarkista public/config.js.");
  const username = document.querySelector("#username").value.trim();
  const pin = document.querySelector("#pin").value.trim();
  if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) return setMessage("Käyttäjätunnuksessa voi olla 3–24 kirjainta, numeroa tai alaviivaa.");
  if (!/^\d{6,10}$/.test(pin)) return setMessage("PIN-koodissa pitää olla 6–10 numeroa.");
  submit.disabled = true;
  submit.textContent = "Hetkinen…";
  try {
    const data = await callApi(mode === "login" ? "/api/auth/login" : "/api/auth/register", {username, pin});
    await signInWithCustomToken(auth, data.customToken);
    document.querySelector("#pin").value = "";
    setMessage("Kirjautuminen onnistui.", false);
  } catch (error) {
    setMessage(error.message || "Kirjautuminen ei onnistunut.");
  } finally {
    submit.disabled = false;
    submit.innerHTML = mode === "login" ? 'Kirjaudu sisään <span>→</span>' : 'Luo leikkipankkitili <span>→</span>';
  }
});

document.querySelector("#logoutBtn").addEventListener("click", () => signOut(auth));

onAuthStateChanged((() => {
  try {
    if (!cfg?.firebase?.apiKey || cfg.firebase.apiKey.startsWith("PASTE_")) throw new Error("Firebase config missing");
    const app = initializeApp(cfg.firebase);
    auth = getAuth(app);
    return auth;
  } catch (error) {
    setMessage("Firebase ei ole vielä määritetty. Lisää projektin web-asetukset public/config.js-tiedostoon.");
    return null;
  }
})(), async user => {
  authView.hidden = !!user;
  appView.hidden = !user;
  if (!user) return;
  document.querySelector("#displayName").textContent = user.displayName || user.uid.slice(0, 10);
  try {
    const token = await user.getIdToken();
    const res = await fetch("/api/me", {headers:{authorization:"Bearer " + token}});
    if (res.ok) {
      const profile = await res.json();
      document.querySelector("#displayName").textContent = profile.username;
      document.querySelector("#balance").textContent = new Intl.NumberFormat("fi-FI",{style:"currency",currency:"EUR"}).format((profile.balanceCents || 0)/100);
    }
  } catch {}
});