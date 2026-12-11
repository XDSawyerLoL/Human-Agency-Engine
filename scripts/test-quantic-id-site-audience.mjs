// Quantic ID : le site signe pour l'adresse exacte de la page, comme l'exige Identity Vault (audience === origine).
import assert from "node:assert/strict";
import express from "express";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {installQuanticIdentity} from "../src/quantic_identity.js";

const b64url=v=>Buffer.from(v).toString("base64url");
const {publicKey,privateKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
const der=publicKey.export({type:"spki",format:"der"});
const keyId="qid_"+createHash("sha256").update(der).digest("hex").slice(0,32);
// Signe comme Identity Vault : il refuse toute audience differente de l'origine qui demande.
function vaultSign(origin,{challenge,audience}){
  if(audience!==origin)throw new Error("quantic_audience_must_match_site");
  const payload=JSON.stringify({version:1,keyId,challenge,audience,issuedAt:new Date().toISOString()});
  return {version:1,algorithm:"ecdsa-p256-sha256",keyId,publicKey:b64url(der),payload,
          signature:b64url(sign("sha256",Buffer.from(payload),{key:privateKey,dsaEncoding:"ieee-p1363"}))};
}

const app=express(); app.use(express.json()); installQuanticIdentity(app);
const srv=app.listen(0); const base="http://127.0.0.1:"+srv.address().port;
const post=(p,origin,body)=>fetch(base+p,{method:"POST",headers:{"Content-Type":"application/json",...(origin?{Origin:origin}:{})},body:JSON.stringify(body||{})});

try{
  for(const origin of ["https://quanticsillage.com","https://www.quanticsillage.com"]){
    const ch=await (await post("/api/id/challenge",origin)).json();
    assert.equal(ch.audience,origin,"audience = origine de la page");
    const r=await post("/api/id/session",origin,{proof:vaultSign(origin,ch)});
    const s=await r.json();
    assert.equal(r.status,200,JSON.stringify(s)); assert.equal(s.authenticated,true); assert.equal(s.keyId,keyId);
  }
  // Un site tiers ne peut pas faire valider une preuve signee pour lui.
  const ch=await (await post("/api/id/challenge","https://evil.example")).json();
  assert.equal(ch.audience,"quantic-sillage");
  const forged=vaultSign("https://evil.example",{...ch,audience:"https://evil.example"});
  assert.equal((await post("/api/id/session","https://evil.example",{proof:forged})).status,401);
  // Une preuve signee pour www ne vaut pas pour un defi emis pour le domaine nu.
  const ch2=await (await post("/api/id/challenge","https://quanticsillage.com")).json();
  const cross=vaultSign("https://www.quanticsillage.com",{...ch2,audience:"https://www.quanticsillage.com"});
  assert.equal((await post("/api/id/session","https://quanticsillage.com",{proof:cross})).status,401);
  console.log("PASS quantic-id site audience (5 cas)");
}finally{srv.close();}
