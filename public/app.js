import {initializeApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,createUserWithEmailAndPassword,signInWithEmailAndPassword,onAuthStateChanged,signOut,deleteUser} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {getFirestore,doc,getDoc,writeBatch} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const cfg=window.HENRYBANKKI_CONFIG;
const authView=document.querySelector("#authView");
const appView=document.querySelector("#appView");
const form=document.querySelector("#authForm");
const message=document.querySelector("#authMessage");
const submit=document.querySelector("#authSubmit");
let mode="login",auth,db;

document.querySelector("#year").textContent=new Date().getFullYear();
function setMessage(text,error=true){message.textContent=text;message.style.color=error?"#ffb6a8":"#a8e5c1";}
function setMode(next){
 mode=next;
 document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===mode));
 document.querySelector("#authTitle").textContent=mode==="login"?"Tervetuloa takaisin":"Luo oma tunnus";
 document.querySelector("#authDesc").textContent=mode==="login"?"Kirjaudu käyttäjätunnuksellasi.":"Valitse itsellesi käyttäjätunnus ja PIN.";
 submit.innerHTML=mode==="login"?'Kirjaudu sisään <span>→</span>':'Luo leikkipankkitili <span>→</span>';
 document.querySelector("#pin").autocomplete=mode==="login"?"current-password":"new-password";
 setMessage("");
}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.tab)));
function authEmail(username){return username.toLowerCase()+"@henrybankki.invalid";}

form.addEventListener("submit",async event=>{
 event.preventDefault();
 if(!auth||!db)return setMessage("Firebase-asetukset puuttuvat. Tarkista public/config.js.");
 const username=document.querySelector("#username").value.trim().toLowerCase();
 const pin=document.querySelector("#pin").value.trim();
 if(!/^[a-z0-9_]{3,24}$/.test(username))return setMessage("Käyttäjätunnuksessa voi olla 3–24 merkkiä (a–z, 0–9 ja _).");
 if(!/^\d{6,10}$/.test(pin))return setMessage("PIN-koodissa pitää olla 6–10 numeroa.");
 submit.disabled=true;submit.textContent="Hetkinen…";
 try{
  if(mode==="register"){
   const usernameRef=doc(db,"usernames",username);
   const existing=await getDoc(usernameRef);
   if(existing.exists())throw new Error("Tämä käyttäjätunnus on jo käytössä.");
   const credential=await createUserWithEmailAndPassword(auth,authEmail(username),pin);
   try{
    const uid=credential.user.uid,batch=writeBatch(db);
    batch.set(usernameRef,{uid,username});
    batch.set(doc(db,"users",uid),{uid,username,role:"customer"});
    batch.set(doc(db,"accounts",uid),{uid,accountName:"Käyttötili",currency:"EUR",balanceCents:100000});
    await batch.commit();
   }catch(error){await deleteUser(credential.user);throw error;}
  }else{
   await signInWithEmailAndPassword(auth,authEmail(username),pin);
  }
  document.querySelector("#pin").value="";
 }catch(error){
  const code=error.code||"";
  if(code==="auth/email-already-in-use")setMessage("Tämä käyttäjätunnus on jo käytössä.");
  else if(code==="auth/invalid-credential"||code==="auth/wrong-password"||code==="auth/user-not-found")setMessage("Virheellinen käyttäjätunnus tai PIN.");
  else if(code==="auth/weak-password")setMessage("PIN-koodin pitää olla vähintään 6 numeroa.");
  else if(code==="permission-denied"||code==="firestore/permission-denied")setMessage("Firestore-säännöt eivät ole vielä käytössä tai estävät rekisteröitymisen.");
  else setMessage(error.message||"Toiminto epäonnistui.");
 }finally{
  submit.disabled=false;
  submit.innerHTML=mode==="login"?'Kirjaudu sisään <span>→</span>':'Luo leikkipankkitili <span>→</span>';
 }
});

document.querySelector("#logoutBtn").addEventListener("click",()=>signOut(auth));
try{
 if(!cfg?.firebase?.apiKey||cfg.firebase.apiKey.startsWith("PASTE_"))throw new Error("Firebase config missing");
 const app=initializeApp(cfg.firebase);auth=getAuth(app);db=getFirestore(app);
 onAuthStateChanged(auth,async user=>{
  authView.hidden=!!user;appView.hidden=!user;
  if(!user)return;
  try{
   const [profileSnap,accountSnap]=await Promise.all([getDoc(doc(db,"users",user.uid)),getDoc(doc(db,"accounts",user.uid))]);
   if(!profileSnap.exists()||!accountSnap.exists())throw new Error("Tilitietoja ei löytynyt.");
   const profile=profileSnap.data(),account=accountSnap.data();
   document.querySelector("#displayName").textContent=profile.username;
   document.querySelector("#balance").textContent=new Intl.NumberFormat("fi-FI",{style:"currency",currency:"EUR"}).format((account.balanceCents||0)/100);
  }catch(error){setMessage("Tilitietojen lataaminen epäonnistui. Tarkista Firestore-säännöt.");}
 });
}catch(error){setMessage("Firebase ei ole vielä määritetty. Tarkista public/config.js.");}
