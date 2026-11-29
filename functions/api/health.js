export async function onRequestGet() {
  return Response.json({ok:true,service:"HenryBankki",mode:"fictional-play-bank",timestamp:new Date().toISOString()});
}