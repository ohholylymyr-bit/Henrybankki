import {googleAccessToken,firestoreGet,field,makeCustomToken,hashPin,fromB64,timingSafeEqual,jsonResponse} from "../../_lib/firebase.js";
export async function onRequestPost({request,env}) {
  try {
    if(!env.LOGIN_LIMITER) return jsonResponse({error:"Kirjautumisen suojausrajoitusta ei ole määritetty."},503);
    const ip=request.headers.get("CF-Connecting-IP")||"unknown";
    const rate=await env.LOGIN_LIMITER.limit({key:ip});
    if(!rate.success) return jsonResponse({error:"Liian monta yritystä. Yritä myöhemmin uudelleen."},429);
    const {username,pin}=await request.json();
    const clean=String(username||"").trim().toLowerCase();
    if(!/^[a-z0-9_]{3,24}$/.test(clean) || !/^\d{6,10}$/.test(String(pin||""))) return jsonResponse({error:"Virheellinen käyttäjätunnus tai PIN."},401);
    const token=await googleAccessToken(env);
    const index=await firestoreGet(env,"usernames/"+clean,token);
    const uid=field(index,"uid");
    if(!uid) return jsonResponse({error:"Virheellinen käyttäjätunnus tai PIN."},401);
    const user=await firestoreGet(env,"users/"+uid,token);
    if(!user) return jsonResponse({error:"Virheellinen käyttäjätunnus tai PIN."},401);
    const salt=fromB64(field(user,"pinSalt")||"");
    const expected=fromB64(field(user,"pinHash")||"");
    const actual=await hashPin(String(pin),salt);
    if(!timingSafeEqual(actual,expected)) return jsonResponse({error:"Virheellinen käyttäjätunnus tai PIN."},401);
    return jsonResponse({customToken:await makeCustomToken(env,uid)});
  } catch(e) {
    return jsonResponse({error:"Kirjautuminen ei onnistunut. Tarkista palvelimen Firebase-asetukset."},500);
  }
}