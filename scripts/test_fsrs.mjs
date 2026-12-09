// Checks prototype/shared/fsrs.js against FSRS-6 results recorded from ts-fsrs (scripts/fsrs_golden.json),
// plus the app's own rules: SM-2 migration, Again/Good/Easy, lapses. Run: node scripts/test_fsrs.mjs
import fs from 'fs';import vm from 'vm';import assert from 'assert/strict';
const root=new URL('..',import.meta.url).pathname;
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(root+'prototype/shared/fsrs.js','utf8')+';this.FSRS=FSRS',ctx);
const F=ctx.FSRS,G=JSON.parse(fs.readFileSync(root+'scripts/fsrs_golden.json','utf8'));
const near=(a,b,what)=>assert.ok(Math.abs(a-b)<=1e-5*Math.max(1,Math.abs(b)),what+': '+a+' vs '+b);
G.cases.forEach((c,i)=>{const n=F.step(c.m,c.t,c.g);near(n.s,c.s,'case '+i+' stability');near(n.d,c.d,'case '+i+' difficulty');assert.equal(F.gap(n.s),Math.min(c.iv,540),'case '+i+' interval')});
const T=1000;
// new card: Good -> 2 days, Easy -> 8 days, Again -> today
assert.deepEqual([0,1,2].map(r=>F.next({id:'x',iv:0,due:T},r,T).iv),[0,2,8]);
// a long-held card answered Again counts a lapse and comes back today; a new card's Again is not a lapse
const old=F.migrate({iv:30,ef:2.5,reps:4,lapses:0,due:T});
assert.ok(old.s===30&&old.d>=1&&old.d<=10&&old.last===T-30&&old.ef===undefined);
const lap=F.next({...old},0,T);assert.equal(lap.lapses,1);assert.equal(lap.due,T);
assert.equal(F.next({iv:0,due:T},0,T).lapses,0);
// migration predicts 90% recall at the old gap, and Good on time grows the gap
near(F.chance(old,T),0.9,'recall at old gap');assert.ok(F.next({...old},1,T).iv>30);
// a harder SM-2 card (lower ease) gets a higher difficulty
assert.ok(F.migrate({iv:10,ef:1.3,due:T}).d>F.migrate({iv:10,ef:2.8,due:T}).d);
// Good every time: gaps keep growing and stay under the cap
let c={iv:0,due:T},t=T,prev=0;for(let i=0;i<12;i++){c={...c,...F.next(c,1,t)};assert.ok(c.iv>=prev&&c.iv<=540);prev=c.iv;t=c.due}
console.log('FSRS checks passed: '+G.cases.length+' ts-fsrs cases, app rules ok');
