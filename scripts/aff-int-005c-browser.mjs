// Real Chromium smoke with a loopback-only, entirely synthetic Supabase HTTP fixture.
// No production credentials, accounts, assets, feeds or AI services are used.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';
const app='http://127.0.0.1:3000', db='http://127.0.0.1:54321';
if(process.env.NEXT_PUBLIC_SUPABASE_URL!==db||process.env.NEXT_PUBLIC_SITE_URL!==app||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!=='local-fixture-no-real-key'||process.env.SUPABASE_SERVICE_ROLE_KEY!=='local-fixture-no-real-service-key')throw Error('Loopback-only fixture settings required');
const accounts=['student-a','student-b','reviewer'].map((name,i)=>({id:'10000000-0000-4000-8000-00000000000'+(i+1),email:name+'@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email',providers:['email']},user_metadata:{full_name:name},created_at:'2026-01-01T00:00:00Z'}));
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const expires=Math.floor(Date.now()/1000)+3600;
const tokens=accounts.map(u=>b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:u.id,aud:'authenticated',role:'authenticated',exp:expires,iat:expires-3600})+'.synthetic-signature');
const submissions=[],reviews=[];
const admin=accounts[2];
const listener=createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,db),token=req.headers.authorization?.replace(/^Bearer /,'')??'',actor=accounts[tokens.indexOf(token)],isAdmin=actor?.id===admin.id;
    res.setHeader('Access-Control-Allow-Origin',app);res.setHeader('Access-Control-Allow-Headers','*');res.setHeader('Access-Control-Allow-Methods','GET,HEAD,POST,OPTIONS');res.setHeader('Access-Control-Expose-Headers','Content-Range, Content-Location');res.setHeader('Content-Type','application/json');
    const send=(data,status=200)=>{res.statusCode=status;res.end(req.method==='HEAD'||status===204?undefined:JSON.stringify(data));};
    if(req.method==='OPTIONS')return send(null,204);
    if(u.pathname==='/auth/v1/user')return actor?send(actor):send({message:'Synthetic session missing'},401);
    if(u.pathname==='/rest/v1/rpc/is_aff_admin')return actor?send(isAdmin):send({message:'Denied'},401);
    if(!u.pathname.startsWith('/rest/v1/'))return send({},404);
    const table=u.pathname.slice('/rest/v1/'.length);
    if(!actor)return send({message:'Authentication required'},401);
    if(req.method==='POST'){
      let raw='';for await(const chunk of req)raw+=chunk;const data=JSON.parse(raw||'{}');
      if(table==='aff_int_evidence_submissions'){
        const row={...data,id:randomUUID(),student_id:actor.id,created_at:new Date().toISOString()};submissions.push(row);return send({id:row.id},201);
      }
      if(table==='aff_int_evidence_reviews'){
        const source=submissions.find(x=>x.id===data.evidence_id);
        if(!isAdmin||!source||source.student_id===actor.id)return send({code:'42501',message:'Denied'},403);
        if(reviews.some(x=>x.evidence_id===data.evidence_id))return send({code:'23505',message:'Duplicate'},409);
        reviews.push({...data,reviewer_id:actor.id,reviewed_at:new Date().toISOString()});return send({evidence_id:data.evidence_id},201);
      }
      return send({message:'Fixture write not supported'},403);
    }
    let rows=[];
    if(table==='aff_admin_users'&&isAdmin)rows=[{id:1,user_id:actor.id,email:actor.email,role:'administrator',is_active:true}];
    if(table==='aff_int_evidence_submissions')rows=submissions.filter(x=>isAdmin||x.student_id===actor.id);
    if(table==='aff_int_evidence_reviews')rows=reviews.filter(x=>isAdmin||submissions.find(s=>s.id===x.evidence_id)?.student_id===actor.id);
    for(const [key,value] of u.searchParams.entries()){
      if(value.startsWith('eq.'))rows=rows.filter(x=>String(x[key])===value.slice(3));
      if(value.startsWith('neq.'))rows=rows.filter(x=>String(x[key])!==value.slice(4));
      if(value.startsWith('in.('))rows=rows.filter(x=>value.slice(4,-1).split(',').includes(String(x[key])));
    }
    const offset=Number(u.searchParams.get('offset')??0),limit=Number(u.searchParams.get('limit')??1000),total=rows.length;
    rows=rows.slice(offset,offset+limit);res.setHeader('Content-Range',total?offset+'-'+(offset+rows.length-1)+'/'+total:'*/0');
    if(req.headers.accept?.includes('vnd.pgrst.object+json'))return send(rows[0]??null);
    return send(rows);
  }catch{res.statusCode=500;res.end(JSON.stringify({message:'Synthetic fixture failed'}));}
});
await new Promise((resolve,reject)=>listener.listen(54321,'127.0.0.1',resolve).once('error',reject));
const next=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3000'],{stdio:'inherit',env:{...process.env,NEXT_TELEMETRY_DISABLED:'1'}});
let browser;
try{
  for(let i=0;i<100;i++){try{if((await fetch(app+'/login')).ok)break;}catch{}if(i===99)throw Error('Local Next server did not start');await new Promise(r=>setTimeout(r,300));}
  browser=await chromium.launch({headless:true,channel:process.env.CI?'chrome':undefined,args:['--no-sandbox']});
  async function contextFor(index){
    const context=await browser.newContext({viewport:{width:390,height:844}});
    await context.route('**/*',route=>{const url=route.request().url();return url.startsWith(app+'/')||url.startsWith(db+'/')||url.startsWith('data:')?route.continue():route.abort();});
    if(index!==undefined){const session={access_token:tokens[index],refresh_token:'fixture-refresh-'+index,token_type:'bearer',expires_in:3600,expires_at:expires,user:accounts[index]};await context.addCookies([{name:'sb-127-auth-token',value:'base64-'+b64(session),url:app}]);}
    return context;
  }
  const anon=await contextFor();const ap=await anon.newPage();
  for(const page of ['/ai-center','/voice-coach','/chart-analyst','/trading-floor','/academic-evidence']){
    await ap.goto(app+page);await ap.waitForURL('**/login?**');assert.equal(new URL(ap.url()).searchParams.get('next'),page);console.log('PASS browser anonymous gate:',page);
  }
  for(const endpoint of ['/api/intelligence-pathway?track=market-structure','/api/academic-evidence']){const r=await anon.request.get(app+endpoint);assert.equal(r.status(),401);assert.match(r.headers()['cache-control'],/no-store/);console.log('PASS browser anonymous API:',endpoint);}
  await anon.close();
  const student=await contextFor(0),sp=await student.newPage();
  // All prefilled topics come from an allowlist, not client-provided identity.
  await sp.goto(app+'/ai-center?track=risk-mathematics');
  const topic=sp.getByRole('radio',{name:/Risk mathematics and capital stewardship/});
  await topic.waitFor();assert(await topic.isChecked());
  await sp.getByRole('radio',{name:/Liquidity, wick breaches/}).check();
  const voiceLink=sp.getByRole('link',{name:'Practice reasoning'});
  assert.match(await voiceLink.getAttribute('href'),/track=liquidity-sweep/);
  await voiceLink.click();
  await sp.waitForURL('**/voice-coach?track=liquidity-sweep*');
  const activity=sp.getByLabel('Learning activity');await activity.waitFor();assert.equal(await activity.inputValue(),'liquidity-sweep');
  const ribbon=sp.getByRole('navigation',{name:'Academic pathway'});
  assert.match(await ribbon.getByRole('link',{name:'Chart Analyst'}).getAttribute('href'),/track=liquidity-sweep/);
  await ribbon.getByRole('link',{name:'Chart Analyst'}).click();
  await sp.waitForURL('**/chart-analyst?track=liquidity-sweep*');
  const file=sp.getByLabel('Upload chart file');
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jz9sAAAAASUVORK5CYII=','base64');
  await file.setInputFiles({name:'fixture.png',mimeType:'image/png',buffer:png});
  const preview=sp.getByAltText('Local preview of selected chart');
  await preview.waitFor();
  await sp.waitForFunction(()=>{const img=document.querySelector('img[alt="Local preview of selected chart"]');return img?.src.startsWith('blob:')&&img.complete&&img.naturalWidth>0;});
  const oldUrl=await preview.evaluate(img=>img.src);
  await sp.getByRole('button',{name:'Add evidence point'}).click();
  await sp.getByText(/1 \/ .* points added/).waitFor();
  await file.setInputFiles({name:'replacement.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n%%EOF')});
  await sp.getByLabel(/PDF page number/).waitFor();
  assert.equal(await preview.count(),0);
  assert.equal(await sp.evaluate(async url=>{try{await fetch(url);return false;}catch{return true;}},oldUrl),true);
  assert(await sp.getByText(/0 \/ .* points added/).isVisible());
  console.log('PASS chart local preview and revoked object URL on file replacement; evidence reset');
  await ribbon.getByRole('link',{name:'Virtual Trading Floor'}).click();
  await sp.waitForURL('**/trading-floor?track=liquidity-sweep*');
  await sp.getByRole('heading',{name:/Risk Intelligence/}).waitFor();
  assert.match(await ribbon.getByRole('link',{name:'Submit selected evidence for human review'}).getAttribute('href'),/track=liquidity-sweep&stage=floor/);
  await ribbon.getByRole('link',{name:'Submit selected evidence for human review'}).click();
  await sp.waitForURL('**/academic-evidence?track=liquidity-sweep&stage=floor');
  await sp.getByLabel('Topic',{exact:true}).waitFor();
  assert.equal(await sp.getByLabel('Topic',{exact:true}).inputValue(),'liquidity-sweep');
  assert.equal(await sp.getByLabel('Learning tool').inputValue(),'floor');
  assert.equal(submissions.length,0);
  console.log('PASS selected topic continuity across hub, voice, chart, floor and evidence; no implicit submission');
  await sp.goto(app+'/academic-evidence?track=market-structure&stage=voice');
  await sp.getByRole('button',{name:'Submit for formative review'}).waitFor({timeout:20000});
  await sp.getByLabel('Submission title').fill('Synthetic mobile evidence');
  await sp.getByLabel(/What did you observe or explain/).fill('I observed one confirmed swing.');
  await sp.getByLabel(/What reasoning supports your explanation/).fill('A wick alone is not a confirmed break.');
  await sp.getByLabel(/What would change your conclusion/).fill('A later closed candle may change the conclusion.');
  assert(await sp.getByRole('button',{name:'Submit for formative review'}).isDisabled());
  await sp.getByRole('checkbox',{name:/I choose to share/}).check();
  const submitted=sp.waitForResponse(r=>r.url()===app+'/api/academic-evidence'&&r.request().method()==='POST');
  await sp.getByRole('button',{name:'Submit for formative review'}).click();
  const submissionResponse=await submitted;assert.equal(submissionResponse.status(),201,'Synthetic evidence POST: '+(await submissionResponse.text()).slice(0,300));
  await sp.getByRole('heading',{name:'Synthetic mobile evidence'}).waitFor({timeout:20000});
  assert.equal(submissions.length,1);assert.equal(submissions[0].student_id,accounts[0].id);console.log('PASS mobile student evidence submission');
  const denied=await student.request.get(app+'/api/academic-evidence?scope=review');assert.equal(denied.status(),403);
  const reviewer=await contextFor(2),rp=await reviewer.newPage();await rp.goto(app+'/academic-evidence');await rp.getByRole('button',{name:'Authorized instructor review desk'}).click();
  await rp.getByRole('heading',{name:'Synthetic mobile evidence'}).waitFor({timeout:20000});
  await rp.getByLabel('Formative assessment').selectOption('developing');
  await rp.getByLabel(/Specific feedback and suggested next steps/).fill('Explain which timeframe supports the observed swing.');
  const reviewed=rp.waitForResponse(r=>r.url()===app+'/api/academic-evidence'&&r.request().method()==='POST');
  await rp.getByRole('button',{name:'Record human feedback'}).click();
  const reviewResponse=await reviewed;assert.equal(reviewResponse.status(),201,'Synthetic review POST: '+(await reviewResponse.text()).slice(0,300));
  await rp.getByText('Instructor feedback · Developing reasoning',{exact:true}).waitFor({timeout:20000});assert.equal(reviews.length,1);assert.equal(reviews[0].reviewer_id,admin.id);console.log('PASS authorized browser formative review');
  await sp.reload();await sp.getByText('Explain which timeframe supports the observed swing.',{exact:true}).waitFor({timeout:20000});console.log('PASS owner receives review after reload');
  const other=await contextFor(1);const otherPage=await other.newPage();await otherPage.goto(app+'/academic-evidence');await otherPage.getByText('No records found on this page.').waitFor({timeout:20000});assert.equal(await otherPage.getByRole('heading',{name:'Synthetic mobile evidence'}).count(),0);console.log('PASS unrelated student cannot see submitted evidence');
  await Promise.all([student.close(),reviewer.close(),other.close()]);
  console.log('AFF-INT-005C real Chromium smoke passed against synthetic loopback backend. Physical microphone, real Supabase and live market data were not tested.');
}finally{if(browser)await browser.close();next.kill('SIGTERM');listener.closeAllConnections();listener.close();}
