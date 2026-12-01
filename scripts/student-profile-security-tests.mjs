import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";
async function load(path) {
 const source = readFileSync(new URL(path, import.meta.url), "utf8");
 const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
 return import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
}
const { validateStudentProfilePatch: validate } = await load("../lib/student-profile-validation.ts");
const { verifyStudentPhoto: verify, STUDENT_PHOTO_BUCKET: bucket, MAX_STUDENT_PHOTO_BYTES: max } = await load("../lib/student-photo-validation.ts");
const id = "11111111-1111-4111-8111-111111111111", other = "22222222-2222-4222-8222-222222222222";
const path = id + "/photo.png", codes = new Set(["US","CA"]);
test("approved normalized fields", () => assert.deepEqual(validate({phone:"+12025550123",country:" us ",photo_path:path},id,codes),{ok:true,value:{phone:"+12025550123",country:"US",photo_path:path}}));
for (const field of ["id","student_id","auth_user_id","full_name","email","membership_plan","certification_level","status","enrollment_date","created_at","profile_photo_url","role","__proto__"]) {
 test("reject protected field "+field,()=>assert.equal(validate(JSON.parse(JSON.stringify({[field]:"x",country:"US"})),id,codes).ok,false));
}
for (const [name,input] of [["null",null],["array",[]],["empty",{}],["phone number",{phone:123}],["bad phone",{phone:"123"}],["bad country",{country:"ZZ"}],["foreign path",{photo_path:other+"/photo.png"}],["external URL",{photo_path:"https://example.com/photo.png"}],["traversal",{photo_path:id+"/../photo.png"}],["bad extension",{photo_path:id+"/photo.svg"}]]) {
 test("reject "+name,()=>assert.equal(validate(input,id,codes).ok,false));
}
const object = {bucket_id:bucket,name:path,owner_id:id,owner:id,metadata:{size:100,mimetype:"image/png"}};
test("owned photograph accepted",async()=>assert.equal(await verify(id,path,async(b,p)=>{assert.equal(b,bucket);assert.equal(p,path);return object;}),true));
test("maximum size accepted",async()=>assert.equal(await verify(id,path,async()=>({...object,metadata:{size:max,mimetype:"image/png"}})),true));
for(const [name,row] of [["missing",null],["foreign owner",{...object,owner_id:other}],["missing owner",{...object,owner_id:null}],["conflicting owner",{...object,owner:other}],["wrong bucket",{...object,bucket_id:"other"}],["wrong path",{...object,name:other+"/photo.png"}],["missing metadata",{...object,metadata:null}],["wrong MIME",{...object,metadata:{size:100,mimetype:"image/jpeg"}}],["oversize",{...object,metadata:{size:max+1,mimetype:"image/png"}}],["empty",{...object,metadata:{size:0,mimetype:"image/png"}}],["fractional size",{...object,metadata:{size:1.5,mimetype:"image/png"}}]]) {
 test("reject photo "+name,async()=>assert.equal(await verify(id,path,async()=>row),false));
}
test("foreign path rejected before lookup",async()=>assert.equal(await verify(id,other+"/photo.png",async()=>{throw Error("unexpected lookup");}),false));
test("lookup failure propagates",async()=>assert.rejects(verify(id,path,async()=>{throw Error("unavailable");})));
