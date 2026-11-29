import {initializeApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,createUserWithEmailAndPassword,signInWithEmailAndPassword,onAuthStateChanged,signOut,deleteUser} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {getFirestore,doc,getDoc,setDoc,collection,addDoc,getDocs,query,where,orderBy,limit,runTransaction,writeBatch,serverTimestamp,updateDoc,increment} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const cfg=window.HENRYBANKKI_CONFIG;let auth,db,currentUser,profile,account,registrationInProgress=false;
const esc=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const $=s=>document.querySelector(s), money=c=>new Intl.NumberFormat("fi-FI",{style:"currency",currency:"EUR"}).format((Number(c)||0)/100), cents=v=>Math.round(Number(v)*100);
const fmtDate=v=>{const d=v?.toDate?v.toDate():new Date(v||Date.now());return d.toLocaleDateString("fi-FI");};
const setMsg=(id,t,ok=false)=>{const e=$(id);if(e){e.textContent=t;e.style.color=ok?"#a8e5c1":"#ffb6a8";}};
const emailFor=u=>u+"@henrybankki.invalid";
const instruments={
 "VWCE.DE":{name:"Vanguard FTSE All-World",price:137.5,currency:"EUR"},
 "IWDA.AS":{name:"iShares Core MSCI World",price:105.2,currency:"EUR"},
 "VUAA.L":{name:"Vanguard S&P 500",price:98.4,currency:"EUR"},
 "EIMI.L":{name:"iShares Core MSCI Emerging Markets IMI",price:31.8,currency:"EUR"},
 "XEON.DE":{name:"Xtrackers II EUR Overnight Rate Swap",price:141.7, currency:"EUR"}
};
let currentView="overview";
function setToday(){const el=$("#todayLabel");if(el)el.textContent=new Intl.DateTimeFormat("fi-FI",{weekday:"long",day:"numeric",month:"long"}).format(new Date());}
function updateTransferStats(items){const now=new Date();let incoming=0,outgoing=0;for(const t of items){const d=t.createdAt?.toDate?t.createdAt.toDate():new Date(t.createdAt||0);if(d.getMonth()!==now.getMonth()||d.getFullYear()!==now.getFullYear())continue;if(t.toUid===currentUser.uid)incoming+=t.amountCents;else outgoing+=t.amountCents;}const a=$("#monthIn"),b=$("#monthOut");if(a)a.textContent=money(incoming);if(b)b.textContent=money(outgoing);}
let historyCache=[];
function renderHistory(){const q=($("#historySearch")?.value||"").trim().toLowerCase();const rows=historyCache.filter(t=>{const other=t.fromUid===currentUser.uid?t.toUsername:t.fromUsername;return !q||String(other||"").toLowerCase().includes(q)||String(t.note||"").toLowerCase().includes(q);});$("#historyList").innerHTML=rows.length?rows.map(transferRow).join():"<div class=\"empty\">Hakuehdoilla ei löytynyt tapahtumia.</div>";}
function exportTransfers(){const rows=[["Päivä","Tyyppi","Vastapuoli","Summa EUR","Viesti"],...historyCache.map(t=>{const out=t.fromUid===currentUser.uid;return [fmtDate(t.createdAt),out?"Lähetetty":"Vastaanotettu",out?t.toUsername:t.fromUsername,(t.amountCents/100).toFixed(2),t.note||""];})];const csv="\uFEFF"+rows.map(row=>row.map(v=>"\""+String(v??"").replace(/\"/g,"\"\"")+"\"").join(";")).join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="henrybankki-tapahtumat.csv";a.click();URL.revokeObjectURL(url);}
$("#historySearch")?.addEventListener("input",renderHistory);
$("#exportHistory")?.addEventListener("click",exportTransfers);
function authMode(mode){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===mode));$("#authTitle").textContent=mode==="login"?"Tervetuloa takaisin":"Luo oma tunnus";$("#authDesc").textContent=mode==="login"?"Kirjaudu käyttäjätunnuksellasi.":"Valitse käyttäjätunnus ja PIN.";$("#authSubmit").textContent=mode==="login"?"Kirjaudu sisään →":"Luo leikkipankkitili →";$("#authForm").dataset.mode=mode;setMsg("#authMessage","");}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>authMode(b.dataset.tab)));
function go(view){const file=({overview:"index.html",transfers:"transfers.html",merchant:"merchant.html",history:"history.html",savings:"savings.html",invoices:"invoices.html",cards:"cards.html",loans:"loans.html",invest:"invest.html",admin:"admin.html"})[view];if(file)location.href="/"+file;}
async function getItems(path){const snap=await getDocs(query(collection(db,path),orderBy("createdAt","desc"),limit(50)));return snap.docs.map(d=>({id:d.id,...d.data()}));}
async function loadTransfers(){
 const [sent,received]=await Promise.all([getDocs(query(collection(db,"transfers"),where("fromUid","==",currentUser.uid),limit(50))),getDocs(query(collection(db,"transfers"),where("toUid","==",currentUser.uid),limit(50)))]);
 return [...sent.docs,...received.docs].map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
}
async function loadProfile(){
 if(!currentUser)throw new Error("Kirjautuminen ei ole valmis. Yritä uudelleen.");
 const uid=currentUser.uid;
 const username=String(currentUser.email||"").split("@")[0].toLowerCase();
 if(!/^[a-z0-9_]{3,24}$/.test(username))throw new Error("Käyttäjätunnusta ei voitu tunnistaa kirjautumistiedoista.");
 const userRef=doc(db,"users",uid),accountRef=doc(db,"accounts",uid),indexRef=doc(db,"usernames",username);
 let [userSnap,accountSnap,indexSnap]=await Promise.all([getDoc(userRef),getDoc(accountRef),getDoc(indexRef)]);
 // Heal an interrupted registration without ever changing an existing account balance.
 if(!indexSnap.exists()||!userSnap.exists()||!accountSnap.exists()){
  if(indexSnap.exists()&&indexSnap.data().uid!==uid)throw new Error("Käyttäjätunnuksen omistajuus ei täsmää. Ota yhteys ylläpitäjään.");
  const batch=writeBatch(db);
  if(!indexSnap.exists())batch.set(indexRef,{uid,username});
  if(!userSnap.exists())batch.set(userRef,{uid,username,role:"customer",createdAt:serverTimestamp()});
  if(!accountSnap.exists())batch.set(accountRef,{uid,accountName:"Käyttötili",currency:"EUR",balanceCents:0,createdAt:serverTimestamp()});
  try{await batch.commit();}catch(err){
   if(err.code==="permission-denied")throw new Error("Firebase esti tilitietojen luonnin (permission-denied). Julkaise GitHubin päivitetty firestore.rules Firebase Consolessa: Firestore Database → Rules → Publish.");
   throw err;
  }
  [userSnap,accountSnap]=await Promise.all([getDoc(userRef),getDoc(accountRef)]);
 }
 if(!userSnap.exists()||!accountSnap.exists())throw new Error("Käyttäjäprofiili tai käyttötili puuttuu edelleen tallennuksen jälkeen.");
 profile={uid,...userSnap.data()};
 account={uid,...accountSnap.data()};
 const name=profile.username||username||"Asiakas";
 const headerName=$("#headerName"),avatar=$("#avatar"),displayName=$("#displayName");
 if(headerName)headerName.textContent=name;
 if(displayName)displayName.textContent=name;
 if(avatar)avatar.textContent=name.slice(0,1).toUpperCase();
 document.querySelectorAll(".admin-nav").forEach(el=>{el.hidden=profile.role!=="admin";});
 const balance=$("#balance");
 if(balance)balance.textContent=money(account.balanceCents);
 const accountName=$("#accountName");
 if(accountName)accountName.textContent=account.accountName||"Käyttötili";
 return profile;
}
function transferRow(t){const outgoing=t.fromUid===currentUser.uid;return `<div class="list-row"><span class="tx-icon">${outgoing?"↗":"↙"}</span><div class="tx-main"><strong>${outgoing?"Siirto käyttäjälle ":"Siirto käyttäjältä "}${esc(outgoing?t.toUsername:t.fromUsername)}</strong><small>${fmtDate(t.createdAt)} · ${esc(t.note||"Tilisiirto")}</small></div><strong class="${outgoing?"negative":"positive"}">${outgoing?"−":"+"}${money(t.amountCents)}</strong></div>`;}
async function loadOverview(){await loadProfile();const ts=await loadTransfers();historyCache=ts;updateTransferStats(ts);$("#recentList").innerHTML=ts.length?ts.slice(0,5).map(transferRow).join():"<div class=\"empty\">Ei vielä tapahtumia. Tee ensimmäinen siirto kokeillaksesi palvelua.</div>";const n=$("#accountNumber");if(n)n.textContent="HB · "+currentUser.uid.slice(0,8).toUpperCase();const na=$("#accountNumberAside");if(na)na.textContent=n?.textContent||"HB · ••••••••";}
async function loadHistory(){historyCache=await loadTransfers();renderHistory();}
async function loadGoals(){const items=await getItems(`users/${currentUser.uid}/goals`);$("#goalsList").innerHTML=items.length?items.map(g=>{const p=Math.min(100,Math.round((g.savedCents/g.targetCents)*100));return `<article class="data-card"><div class="card-top"><strong>${esc(g.name)}</strong><span>${p}%</span></div><div class="progress"><i style="width:${p}%"></i></div><p>${money(g.savedCents)} / ${money(g.targetCents)}</p></article>`;}).join():'<div class="empty">Et ole luonut vielä säästötavoitteita.</div>';}
async function loadInvoices(){const items=await getItems(`users/${currentUser.uid}/invoices`);$("#invoicesList").innerHTML=items.length?items.map(i=>`<article class="data-card"><div class="card-top"><strong>${esc(i.name)}</strong><span class="tag">${esc(i.status)}</span></div><p>${money(i.amountCents)} · Eräpäivä ${fmtDate(i.dueDate)}</p><small>Viite: HB-${i.reference}</small></article>`).join():'<div class="empty">Ei laskuja.</div>';}
async function loadCards(){const items=await getItems(`users/${currentUser.uid}/cards`);$("#cardsList").innerHTML=items.length?items.map(c=>`<article class="play-card"><div class="card-top"><b>HENRYBANKKI</b><span>SIMULAATIO</span></div><div class="card-chip">▦</div><div class="card-id">HB •••• ${esc(c.shortId)}</div><div class="card-top"><strong>${esc(c.name)}</strong><button class="quiet" data-card-toggle="${c.id}">${c.locked?"Avaa":"Lukitse"}</button></div><small>Ei oikea maksukortti · Tila: ${c.locked?"Lukittu":"Aktiivinen"}</small></article>`).join():'<div class="empty">Sinulla ei ole vielä leikkikortteja.</div>';document.querySelectorAll("[data-card-toggle]").forEach(b=>b.addEventListener("click",async()=>{const c=items.find(x=>x.id===b.dataset.cardToggle);await updateDoc(doc(db,`users/${currentUser.uid}/cards`,c.id),{locked:!c.locked});loadCards();}));}
async function loadLoans(){const items=await getItems(`users/${currentUser.uid}/loans`);$("#loansList").innerHTML=items.length?items.map(l=>`<article class="data-card"><div class="card-top"><strong>${money(l.amountCents)} harjoituslaina</strong><span class="tag">${esc(l.status)}</span></div><p>${l.rate}% · ${l.years} vuotta · kuukausierä ${money(l.monthlyCents)}</p></article>`).join():'<div class="empty">Ei lainahakemuksia.</div>';}
async function loadInvest(){const prices=Object.entries(instruments);$("#marketGrid").innerHTML=prices.map(([s,i])=>`<article class="market-card"><small>${s} · ESIMERKKIHINTA</small><strong>${esc(i.name)}</strong><b>${money(cents(i.price))}</b><span>Viitteellinen, ei reaaliaikainen</span></article>`).join();const orders=await getItems(`users/${currentUser.uid}/orders`);$("#ordersList").innerHTML=orders.length?orders.map(o=>`<div class="list-row"><span class="tx-icon">⌁</span><div class="tx-main"><strong>${esc(o.side==="buy"?"Osto":"Myynti")} · ${esc(o.symbol)}</strong><small>${esc(o.instrumentName)} · ${fmtDate(o.createdAt)}</small></div><strong>${Number(o.units).toFixed(3)} kpl</strong></div>`).join():'<div class="empty">Ei harjoitustoimeksiantoja.</div>';}
async function loadAdmin(){if(profile.role!=="admin")return go("overview");const snap=await getDocs(query(collection(db,"users"),limit(100)));$("#adminList").innerHTML=snap.docs.map(d=>`<div class="list-row"><div class="tx-main"><strong>${esc(d.data().username)}</strong><small>${d.id}</small></div><span class="tag">${esc(d.data().role)}</span></div>`).join();}
async function loadView(view){
 if(!currentUser)return;
 if(!profile)await loadProfile();
 const activeView=document.getElementById("view-"+view);
 if(!activeView)throw new Error("Sivun sisältöä ei löydy: "+view);
 activeView.hidden=false;
 if(view==="overview")return loadOverview();
 if(view==="transfers")return;
 if(view==="merchant")return;
 if(view==="history")return loadHistory();
 if(view==="savings")return loadGoals();
 if(view==="invoices")return loadInvoices();
 if(view==="cards")return loadCards();
 if(view==="loans")return loadLoans();
 if(view==="invest")return loadInvest();
 if(view==="admin")return loadAdmin();
}
$("#authForm")?.addEventListener("submit",async e=>{
 e.preventDefault();
 const username=$("#username").value.trim().toLowerCase(),pin=$("#pin").value.trim(),mode=e.currentTarget.dataset.mode||"login";
 if(!/^[a-z0-9_]{3,24}$/.test(username))return setMsg("#authMessage","Käyttäjätunnus: 3–24 merkkiä, a–z, numerot ja alaviiva.");
 if(!/^\d{6,10}$/.test(pin))return setMsg("#authMessage","PIN-koodissa pitää olla 6–10 numeroa.");
 $("#authSubmit").disabled=true;
 try{
  if(mode==="register"){
   registrationInProgress=true;
   const index=doc(db,"usernames",username);
   if((await getDoc(index)).exists())throw new Error("Käyttäjätunnus on jo käytössä.");
   const cred=await createUserWithEmailAndPassword(auth,emailFor(username),pin);
   currentUser=cred.user;
   try{
    const batch=writeBatch(db);
    batch.set(index,{uid:cred.user.uid,username});
    batch.set(doc(db,"users",cred.user.uid),{uid:cred.user.uid,username,role:"customer",createdAt:serverTimestamp()});
    batch.set(doc(db,"accounts",cred.user.uid),{uid:cred.user.uid,accountName:"Käyttötili",currency:"EUR",balanceCents:0,createdAt:serverTimestamp()});
    await batch.commit();
   }catch(writeError){
    try{await deleteUser(cred.user);}catch(cleanupError){console.error("Could not remove incomplete auth user:",cleanupError);}
    currentUser=null;
    throw writeError;
   }
   registrationInProgress=false;
   $("#pin").value="";
   location.replace("/index.html");
   return;
  }
  await signInWithEmailAndPassword(auth,emailFor(username),pin);
  $("#pin").value="";
 }catch(err){
  registrationInProgress=false;
  const code=err.code||"";
  setMsg("#authMessage",code==="auth/invalid-credential"||code==="auth/user-not-found"?"Virheellinen käyttäjätunnus tai PIN.":code==="auth/email-already-in-use"?"Käyttäjätunnus on jo käytössä.":err.message||"Kirjautuminen epäonnistui.");
 }finally{$("#authSubmit").disabled=false;}
});
$("#logoutBtn")?.addEventListener("click",()=>signOut(auth));
$("#posCreateForm")?.addEventListener("submit",async e=>{e.preventDefault();const amount=cents($("#posAmount").value),label=$("#posLabel").value.trim().slice(0,60)||"Osto";try{if(!Number.isSafeInteger(amount)||amount<1||amount>10000000)throw new Error("Summa voi olla 0,01–100 000,00 €.");const ref=doc(collection(db,"posSessions"));const payload={merchantUid:currentUser.uid,merchantUsername:profile.username,amountCents:amount,label,status:"pending",createdAt:serverTimestamp(),expiresAt:Date.now()+5*60*1000};await setDoc(ref,payload);$("#posSessionId").textContent=ref.id;$("#posAmountDisplay").textContent=money(amount);$("#posPayload").textContent="HENRYBANKKI-POS:"+ref.id;$("#posResult").hidden=false;$("#posCreateForm").reset();setMsg("#posMessage","Maksupyyntö luotu. Odotetaan HenryBankki NFC -sovelluksen hyväksymää maksua.",true);}catch(err){setMsg("#posMessage",err.message||"Maksupyynnön luonti epäonnistui.");}});
$("#posCheckBtn")?.addEventListener("click",async()=>{const id=$("#posSessionId")?.textContent;if(!id)return;try{const snap=await getDocs(query(collection(db,"transfers"),where("posSessionId","==",id),limit(1)));if(snap.empty){setMsg("#posMessage","Maksua ei ole vielä vahvistettu.");return;}const t=snap.docs[0].data();if(t.toUid!==currentUser.uid||t.amountCents!==Number($("#posAmountDisplay").dataset.cents)){setMsg("#posMessage","Tapahtuman tiedot eivät täsmää. Älä luovuta tuotetta.");return;}$("#posPaid").hidden=false;setMsg("#posMessage","Maksu vahvistettu HenryBankkin leikkirahalla.",true);}catch(err){setMsg("#posMessage",err.message||"Maksun tarkistus epäonnistui.");}});

$("#transferForm")?.addEventListener("submit",async e=>{e.preventDefault();const username=$("#recipient").value.trim().toLowerCase(),amount=cents($("#transferAmount").value),note=$("#transferNote").value.trim();try{if(!Number.isSafeInteger(amount)||amount<=0||amount>10000000)throw new Error("Tarkista summa (enintään 100 000 €).");if(username===profile.username)throw new Error("Et voi siirtää rahaa itsellesi.");if(account.balanceCents<amount)throw new Error("Tilillä ei ole riittävästi leikkirahaa.");const index=await getDoc(doc(db,"usernames",username));if(!index.exists())throw new Error("Vastaanottajaa ei löydy.");const toUid=index.data().uid,toAccountRef=doc(db,"accounts",toUid),fromRef=doc(db,"accounts",currentUser.uid),transferRef=doc(collection(db,"transfers"));const batch=writeBatch(db);batch.update(fromRef,{balanceCents:account.balanceCents-amount,lastTransferId:transferRef.id});batch.update(toAccountRef,{balanceCents:increment(amount),lastTransferId:transferRef.id});batch.set(transferRef,{fromUid:currentUser.uid,toUid,fromUsername:profile.username,toUsername:username,amountCents:amount,note,createdAt:serverTimestamp()});await batch.commit();$("#transferForm").reset();setMsg("#transferMessage","Leikkisiirto onnistui!",true);await loadProfile();}catch(err){console.error(err);setMsg("#transferMessage",err.code==="permission-denied"?"Siirto estettiin tietoturvasäännöissä. Tarkista Firestore Rules -julkaisu.":err.message||"Siirto epäonnistui.");}});
$("#goalForm")?.addEventListener("submit",async e=>{e.preventDefault();try{const name=$("#goalName").value.trim(),target=cents($("#goalTarget").value),saved=cents($("#goalSaved").value||0);if(target<=0||saved<0||saved>target)throw new Error("Tarkista tavoitesumma ja alkutilanne.");await addDoc(collection(db,`users/${currentUser.uid}/goals`),{name,targetCents:target,savedCents:saved,createdAt:serverTimestamp()});e.target.reset();setMsg("#goalMessage","Tavoite luotu.",true);loadGoals();}catch(err){setMsg("#goalMessage",err.message);}});
$("#invoiceForm")?.addEventListener("submit",async e=>{e.preventDefault();try{const amount=cents($("#invoiceAmount").value),due=$("#invoiceDue").value;if(amount<=0||!due)throw new Error("Tarkista laskun tiedot.");const reference=String(Math.floor(10000000+Math.random()*90000000));await addDoc(collection(db,`users/${currentUser.uid}/invoices`),{name:$("#invoiceName").value.trim(),amountCents:amount,dueDate:due,status:"Avoin",reference,createdAt:serverTimestamp()});e.target.reset();setMsg("#invoiceMessage","Lasku luotu.",true);loadInvoices();}catch(err){setMsg("#invoiceMessage",err.message);}});
$("#newCard")?.addEventListener("click",async()=>{try{const shortId=crypto.getRandomValues(new Uint8Array(2)).reduce((n,b)=>n*256+b,0).toString(16).toUpperCase().padStart(4,"0");await addDoc(collection(db,`users/${currentUser.uid}/cards`),{name:"Virtuaalinen leikkikortti",shortId,locked:false,createdAt:serverTimestamp()});loadCards();}catch(e){alert(e.message);}});
function loanCalc(){if(!$("#loanAmount")||!$("#loanRate")||!$("#loanYears")||!$("#loanMonthly"))return;const amount=Number($("#loanAmount").value),rate=Number($("#loanRate").value)/1200,n=Number($("#loanYears").value)*12;if(!amount||!n)return;const p=rate===0?amount/n:amount*rate/(1-Math.pow(1+rate,-n));$("#loanMonthly").textContent=money(cents(p));}
["#loanAmount","#loanRate","#loanYears"].forEach(s=>$(s)?.addEventListener("input",loanCalc));loanCalc();
$("#loanForm")?.addEventListener("submit",async e=>{e.preventDefault();try{const amount=Number($("#loanAmount").value),rate=Number($("#loanRate").value),years=Number($("#loanYears").value),monthly=Number($("#loanMonthly").textContent.replace(/[^0-9,]/g,"").replace(",", "."));await addDoc(collection(db,`users/${currentUser.uid}/loans`),{amountCents:cents(amount),rate,years,monthlyCents:cents(monthly),status:"Harjoitushakemus",createdAt:serverTimestamp()});setMsg("#loanMessage","Harjoitushakemus tallennettu.",true);loadLoans();}catch(err){setMsg("#loanMessage",err.message);}});
$("#investForm")?.addEventListener("submit",async e=>{e.preventDefault();try{const symbol=$("#instrument").value,side=$("#investSide").value,units=Number($("#investUnits").value),inst=instruments[symbol];if(!Number.isFinite(units)||units<=0)throw new Error("Tarkista osuuksien määrä.");await addDoc(collection(db,`users/${currentUser.uid}/orders`),{symbol,side,units,instrumentName:inst.name,referencePrice:inst.price,currency:inst.currency,status:"Simuloitu",createdAt:serverTimestamp()});setMsg("#investMessage","Simuloitu toimeksianto tallennettu. Käyttötilin saldoa ei muutettu.",true);loadInvest();}catch(err){setMsg("#investMessage",err.message);}});
try{if(!cfg?.firebase?.apiKey||cfg.firebase.apiKey.startsWith("PASTE_"))throw new Error("Config puuttuu");const firebaseApp=initializeApp(cfg.firebase);auth=getAuth(firebaseApp);db=getFirestore(firebaseApp);setToday();const path=location.pathname;const pageKey=path.split("/").filter(Boolean).pop()?.replace(/\.html\/?$/i,"").toLowerCase()||"index";const isLoginPage=pageKey==="login";const isHomePage=pageKey==="index";const view=pageKey==="index"?"overview":pageKey;const knownViews=["overview","transfers","merchant","history","savings","invoices","cards","loans","invest","admin"];let routeChangeStarted=false;const redirectOnce=target=>{if(routeChangeStarted||location.pathname===target)return;routeChangeStarted=true;location.replace(target);};onAuthStateChanged(auth,async user=>{if(registrationInProgress)return;currentUser=user;if(!user){if(!isLoginPage)redirectOnce("/login.html");return;}if(isLoginPage||!knownViews.includes(view)){redirectOnce("/index.html");return;}try{await loadProfile();await loadView(view);}catch(e){console.error("HenryBankki page load failed:",e);const msg=$("#pageName");if(msg)msg.textContent="Tietojen lataus epäonnistui";const host=document.querySelector("#view-"+view)||document.querySelector("#appView");if(host){host.hidden=false;let box=document.getElementById("pageLoadError");if(!box){box=document.createElement("div");box.id="pageLoadError";box.className="message";host.prepend(box);}box.textContent="Sivun tietojen lataus epäonnistui: "+(e?.message||"Tuntematon virhe");}}});}catch(e){setMsg("#authMessage","Firebase-asetukset puuttuvat: täytä public/config.js.");}