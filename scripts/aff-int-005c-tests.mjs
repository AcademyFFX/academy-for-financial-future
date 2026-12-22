import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const pkg=JSON.parse(read('package.json')),lock=JSON.parse(read('package-lock.json'));
for(const name of ['next','react','react-dom'])assert.equal(lock.packages['node_modules/'+name].version,pkg.dependencies[name]);
assert.equal(pkg.dependencies.next,'16.5.2');
assert.equal(lock.packages['node_modules/baseline-browser-mapping'].version,'2.11.0');
assert.equal(lock.packages['node_modules/source-map-js'].version,'1.2.2');
assert.equal(JSON.parse(read('vercel.json')).git.deploymentEnabled['dev/aff-int-001-integrity'],false);
assert.equal(JSON.parse(read('vercel.json')).installCommand,'npm ci');
assert.match(read('lib/supabase-server.ts'),/export async function createSupabaseServerClient/);
assert.match(read('lib/supabase-server.ts'),/await cookies\(\)/);
assert.match(read('components/intelligence-session-gate.tsx'),/await db\.auth\.getUser\(\)/);
assert.match(read('components/intelligence-session-gate.tsx'),/if\(error\|\|!user\)redirect/);
for(const page of ['ai-center','academic-evidence','voice-coach','chart-analyst','trading-floor']){
  assert.match(read('app/'+page+'/layout.tsx'),/IntelligenceSessionGate/);
  assert(read('app/'+page+'/layout.tsx').includes('returnPath="/'+page+'"'));
  assert(read('proxy.ts').includes('"/'+page+'/:path*"'));
}
console.log('AFF-INT-005C: pinned dependency and lock agreement, reproducible deploy install guard, async Supabase request API and five independent page authentication layouts verified.');
