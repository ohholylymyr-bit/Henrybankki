import {googleAccessToken,firestoreCommit,fields,makeCustomToken,hashPin,enc,toBase64,jsonResponse} from "../../_lib/firebase.js";
export async function onRequestPost({request,env}) {
  try {
    if(!env.REGISTER_LIMITER) return jsonResponse({error:"Rekisteröitymisen suojausrajoitusta ei ole määritetty."},503);
    const ip=request.headers.get("CF-Connecting-IP")||"unknown";
    const rate=await env.REGISTER_LIMITER.limit({key:ip});
    if(!rate.success) return jsonResponse({error:"Liian monta rekisteröitymisyritystä. Yritä myöhemmin uudelleen."},429);
    const {username,pin}=await request.json();
    const clean=String(username||"").trim().toLowerCase();
    if(!/^[a-z0-9_]{3,24}$/.test(clean)) return jsonResponse({error:"Käyttäjätunnus: 3–24 merkkiä (a–z, 0–9 ja _)."},400);
    if(!/^\d{6,10}$/.test(String(pin||""))) return jsonResponse({error:"PIN-koodissa pitää olla 6–10 numeroa."},400);
    const uid="hb_"+Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(clean)))).map(x=>x.toString(16).padStart(2,"0")).join("").slice(0,40);
    const salt=crypto.getRandomValues(new Uint8Array(16));
    const digest=await hashPin(String(pin),salt);
    const token=await googleAccessToken(env);
    const root=`projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`;
    const now=new Date().toISOString();
    await firestoreCommit(env,[
      {update:{name:root+"/usernames/"+clean,fields:fields({uid,username:clean})},currentDocument:{exists:false}},
      {update:{name:root+"/users/"+uid,fields:fields({uid,username:clean,pinSalt:toBase64(salt),pinHash:toBase64(digest),createdAt:now,role:"customer"})},currentDocument:{exists:false}},
      {update:{name:root+"/accounts/"+uid,fields:fields({uid,balanceCents:100000,accountName:"Käyttötili",currency:"EUR",createdAt:now})},currentDocument:{exists:false}}
    ],token);
    return jsonResponse({customToken:await makeCustomToken(env,uid)});
  } catch(e) {
    return jsonResponse({error:e.message.includes("Firebase")?e.message:"Tunnuksen luonti ei onnistunut. Tarkista käyttäjätunnus ja yritä uudelleen."},400);
  }
}