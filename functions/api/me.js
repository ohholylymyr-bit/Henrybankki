export async function onRequestGet({request,env}) {
  const token=(request.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
  if(!token || !env.FIREBASE_PROJECT_ID) return Response.json({error:"Unauthorized"},{status:401});
  try {
    // Firebase ID token is passed to Firestore itself. Firestore Security Rules
    // authorize the read; no service account or Admin SDK is involved.
    const decoded=JSON.parse(atob(token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));
    const uid=decoded.user_id||decoded.sub;
    if(!uid) return Response.json({error:"Unauthorized"},{status:401});
    const base="https://firestore.googleapis.com/v1/projects/"+env.FIREBASE_PROJECT_ID+"/databases/(default)/documents/";
    const headers={authorization:"Bearer "+token};
    const [u,a]=await Promise.all([
      fetch(base+"users/"+encodeURIComponent(uid),{headers}),
      fetch(base+"accounts/"+encodeURIComponent(uid),{headers})
    ]);
    if(!u.ok||!a.ok)return Response.json({error:"Profile not found"},{status:u.status===401||a.status===401?401:404});
    const [user,account]=await Promise.all([u.json(),a.json()]);
    return Response.json({username:user.fields?.username?.stringValue,balanceCents:Number(account.fields?.balanceCents?.integerValue||0),currency:"EUR"},{headers:{"cache-control":"no-store"}});
  } catch {
    return Response.json({error:"Profile could not be loaded."},{status:500});
  }
}