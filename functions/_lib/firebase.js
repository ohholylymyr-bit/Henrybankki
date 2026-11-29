const enc = new TextEncoder();
const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const toBase64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromB64 = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const jsonResponse = (data, status=200) => Response.json(data,{status,headers:{"cache-control":"no-store"}});
const docName = (env,path) => `projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/${path}`;

function serviceAccount(env) {
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON || !env.FIREBASE_PROJECT_ID) throw new Error("Firebase server configuration is missing.");
  return JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
}
async function signJwt(payload, account) {
  const pem = account.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");
  const key = await crypto.subtle.importKey("pkcs8",fromB64(pem),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
  const head = b64url(enc.encode(JSON.stringify({alg:"RS256",typ:"JWT"})));
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const data = enc.encode(head+"."+body);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,data);
  return head+"."+body+"."+b64url(sig);
}
export async function googleAccessToken(env) {
  const account = serviceAccount(env);
  const now = Math.floor(Date.now()/1000);
  const assertion = await signJwt({iss:account.client_email,scope:"https://www.googleapis.com/auth/datastore",aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600},account);
  const form = new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion});
  const response = await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:form});
  const data = await response.json();
  if (!response.ok) throw new Error("Firebase service authentication failed.");
  return data.access_token;
}
export async function firestoreGet(env,path,token) {
  const response = await fetch("https://firestore.googleapis.com/v1/"+docName(env,path),{headers:{authorization:"Bearer "+token}});
  if (response.status===404) return null;
  const data = await response.json();
  if (!response.ok) throw new Error("Firestore read failed.");
  return data;
}
export async function firestoreCommit(env,writes,token) {
  const url = `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents:commit`;
  const response = await fetch(url,{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({writes})});
  const data = await response.json().catch(()=>({}));
  if (!response.ok) {
    if (response.status===409 || response.status===400) throw new Error("Käyttäjätunnus on jo käytössä tai tietoja ei voitu tallentaa.");
    throw new Error("Firestore write failed.");
  }
  return data;
}
export function fields(obj) {
  const out={};
  for (const [key,value] of Object.entries(obj)) {
    if (typeof value==="string") out[key]={stringValue:value};
    else if (typeof value==="boolean") out[key]={booleanValue:value};
    else if (typeof value==="number") out[key]={integerValue:String(Math.trunc(value))};
    else if (value===null) out[key]={nullValue:null};
  }
  return out;
}
export function field(doc,key) { return doc?.fields?.[key]?.stringValue ?? doc?.fields?.[key]?.integerValue ?? null; }
export async function makeCustomToken(env,uid) {
  const account=serviceAccount(env), now=Math.floor(Date.now()/1000);
  return signJwt({iss:account.client_email,sub:account.client_email,aud:"https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",iat:now,exp:now+3600,uid},account);
}
export async function hashPin(pin,salt) {
  const key=await crypto.subtle.importKey("raw",enc.encode(pin),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:310000,hash:"SHA-256"},key,256);
  return new Uint8Array(bits);
}
export function timingSafeEqual(a,b) {
  if(a.length!==b.length) return false;
  let diff=0; for(let i=0;i<a.length;i++) diff|=a[i]^b[i];
  return diff===0;
}
export { enc, b64url, toBase64, fromB64, jsonResponse, docName };