/* fsrs:begin. One spaced-repetition scheduler for every screen that touches hub-deck.
   Master copy: prototype/shared/fsrs.js. scripts/sync_fsrs.py copies it into the screens; CI fails if a copy drifts.
   FSRS-6 with its published default weights (open-spaced-repetition, ts-fsrs 6). Whole days, desired retention 90%.
   Buttons: Again = 1, Good = 3, Easy = 4. Card fields: s stability (days), d difficulty (1-10), last (day of last review),
   plus iv, due, reps, lapses, seen, which other screens already read. Old SM-2 cards (iv, ef) convert on first touch. */
const FSRS=(()=>{
const W=[0.212,1.2931,2.3065,8.2956,6.4133,0.8334,3.0194,0.001,1.8722,0.1666,0.796,1.4835,0.0614,0.2629,1.6483,0.6014,1.8729,0.5425,0.0912,0.0658,0.1542];
const RETAIN=0.9,MAXIV=540,DECAY=-W[20],FACTOR=Math.pow(0.9,1/DECAY)-1;
const cl=(x,a,b)=>Math.min(b,Math.max(a,x));
const recall=(t,s)=>Math.pow(1+FACTOR*t/s,DECAY);
const gap=s=>cl(Math.round(s/FACTOR*(Math.pow(RETAIN,1/DECAY)-1)),1,MAXIV);
const d0=g=>W[4]-Math.exp((g-1)*W[5])+1;
const nextD=(d,g)=>{const n=d+(-W[6]*(g-3))*(10-d)/9;return cl(W[7]*d0(4)+(1-W[7])*n,1,10)};
const grade=r=>r===0?1:r===1?3:4;
/* memory state after one answer: g 1-4, t days since the last review */
function step(m,t,g){
if(!m)return{s:W[g-1],d:cl(d0(g),1,10)};
const {s,d}=m,r=recall(t,s);let n;
if(t===0){const inc=Math.pow(s,-W[19])*Math.exp(W[17]*(g-3+W[18]));n=s*(g>=2?Math.max(inc,1):inc)}
else if(g===1){const f=W[11]*Math.pow(d,-W[12])*(Math.pow(s+1,W[13])-1)*Math.exp((1-r)*W[14]);n=Math.min(s/Math.exp(W[17]*W[18]),f)}
else n=s*(1+Math.exp(W[8])*(11-d)*Math.pow(s,-W[9])*(Math.exp((1-r)*W[10])-1)*(g===2?W[15]:1)*(g===4?W[16]:1));
return{s:cl(n,0.001,36500),d:nextD(d,g)}}
/* an SM-2 card (interval iv, ease ef) gets the FSRS state that predicts 90% recall at its current gap */
function migrate(c){
if(c.s>0||!(c.iv>0||c.reps>0||c.lapses>0))return c;
const s=Math.max(c.iv||1,1),ef=c.ef||2.5;
c.s=s;c.d=+cl(11-(ef-1)/(Math.exp(W[8])*Math.pow(s,-W[9])*(Math.exp((1-RETAIN)*W[10])-1)),1,10).toFixed(3);
c.last=(c.due!=null?c.due:0)-(c.iv||0);c.seen=true;delete c.ef;return c}
/* what one answer does to a card: r is the button, 0 Again, 1 Good, 2 Easy */
function next(c,r,today){
migrate(c);const g=grade(r),m=c.s>0?{s:c.s,d:c.d}:null;
const n=step(m,m?Math.max(0,today-(c.last!=null?c.last:today)):0,g),iv=g===1?0:gap(n.s);
return{s:+n.s.toFixed(4),d:+n.d.toFixed(3),last:today,iv,due:today+iv,reps:g===1?0:(c.reps||0)+1,lapses:(c.lapses||0)+(g===1&&c.seen?1:0),seen:true}}
/* chance of recalling the card today, or null for a new card */
const chance=(c,today)=>c.s>0?recall(Math.max(0,today-(c.last!=null?c.last:today)),c.s):null;
return{next,migrate,chance,step,gap,W,RETAIN}})();
/* fsrs:end */
