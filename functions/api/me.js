import {googleAccessToken,firestoreGet,field,jsonResponse} from "../_lib/firebase.js";
export async function onRequestGet({request,env}) {
  try {
    const idToken=(request.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
    if(!idToken || !env.FIREBASE_API_KEY) return jsonResponse({error:"Unauthorized"},401);
    const check=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key="+encodeURIComponent(env.FIREBASE_API_KEY),{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({idToken})});
    const result=await check.json();
    const uid=result.users?.[0]?.localId;
    if(!check.ok || !uid) return jsonResponse({error:"Unauthorized"},401);
    const token=await googleAccessToken(env);
    const [user,account]=await Promise.all([firestoreGet(env,"users/"+uid,token),firestoreGet(env,"accounts/"+uid,token)]);
    if(!user || !account) return jsonResponse({error:"Profile not found"},404);
    return jsonResponse({username:field(user,"username"),balanceCents:Number(field(account,"balanceCents")||0),currency:"EUR"});
  } catch(e) {
    return jsonResponse({error:"Profile could not be loaded."},500);
  }
}