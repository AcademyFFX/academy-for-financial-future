import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const source=readFileSync(new URL("../lib/admin-status.ts",import.meta.url),"utf8");
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {getAffAdminStatusFromSupabase:check}=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
const user={id:"test-admin",email:"admin@example.invalid"};
const row={user_id:user.id,email:user.email,role:"admin",is_active:true};
const claims={sub:user.id,aal:"aal2",exp:Math.floor(Date.now()/1000)+600};
const token=c=>"header."+Buffer.from(JSON.stringify(c)).toString("base64url")+".signature";
const cases=[
["valid",{},true],["password only",{claims:{aal:"aal1"}},false],
["missing aal",{claims:{aal:null}},false],["expired",{claims:{exp:1}},false],
["wrong subject",{claims:{sub:"other"}},false],["wrong validated user",{validated:{id:"other"}},false],
["provider rejects token",{reject:true},false],["missing token",{missing:true},false],
["malformed token",{raw:"broken"},false],["inactive",{row:{is_active:false}},false],
["wrong role",{row:{role:"student"}},false],["wrong row identity",{row:{user_id:"other"}},false],
["wrong email",{row:{email:"other@example.invalid"}},false],["lookup error",{lookupError:true},false],
["anonymous",{anonymous:true},false],["session error",{sessionError:true},false],
["string active",{row:{is_active:"true"}},false],["string expiry",{claims:{exp:"9999999999"}},false],
["duplicate rows",{lookupError:true},false],["provider throws",{throwUser:true},false],["lookup throws",{throwLookup:true},false],["session throws",{throwSession:true},false],["token validation throws",{throwToken:true},false],["no admin row",{noRow:true},false],["revoked token rejected by provider",{reject:true},false]
];
let passed=0;
for(const [name,o,expected] of cases){
 const client={auth:{
 getUser:async jwt=>{if(o.throwUser || (jwt&&o.throwToken)) throw Error("provider failure");return ({data:{user:jwt?(o.validated??user):o.anonymous?null:user},error:jwt&&o.reject?{message:"rejected"}:null})},
 getSession:async()=>{if(o.throwSession) throw Error("session failure");return ({data:{session:o.missing?null:{access_token:o.raw??token({...claims,...o.claims})}},error:o.sessionError?{}:null})}
 },from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>{if(o.throwLookup) throw Error("lookup failure");return {data:o.noRow?null:{...row,...o.row},error:o.lookupError?{message:"lookup failed"}:null}}})})})};
 const result=await check(client);
 assert.equal(result.authorized,expected,name);
 if(!expected) { assert.equal(result.adminRow,null,name+" row projection"); assert.equal(result.matchedEmail,""); assert.equal(result.matchedUserId,""); assert.equal(result.mfaVerified,false); }
 console.log("PASS",name);passed++;
}
console.log(passed+"/"+cases.length+" mocked policy cases passed. No live auth or database coverage.");
