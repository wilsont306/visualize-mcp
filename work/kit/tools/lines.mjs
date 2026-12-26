// node tools/lines.mjs picture.json [from 250] [to 480] [step 6]: at which widths two name lines cross (X), one runs over the dot of another (~), or a name has no line (MISS). Best: only "done".
import {readFileSync} from 'node:fs';const w=new URL('../src/',import.meta.url).href;
const {model,present}=await import(w+'scene/model.js');const {layout,cross,letters}=await import(w+'scene/names.js');
const measure=(n)=>({wide:n.length*7.6+8,lines:1});
const [f,a=250,b=480,st=6]=process.argv.slice(2);const m=model(JSON.parse(readFileSync(f)));const by=letters(m);
const seg=(p,q,r)=>{const L=(q[0]-p[0])**2+(q[1]-p[1])**2||1;const t=Math.max(0,Math.min(1,((r[0]-p[0])*(q[0]-p[0])+(r[1]-p[1])*(q[1]-p[1]))/L));return Math.hypot(p[0]+t*(q[0]-p[0])-r[0],p[1]+t*(q[1]-p[1])-r[1])};
for(let W=+a;W<=+b;W+=+st){const l=layout(m,W,measure);const o=new Set();for(let n=0;n<=m.count;n++){l.names.forEach((x,i)=>l.names.forEach((y,j)=>{if(i===j)return;for(const k of['page','solid']){const p=x.tips[n]?.[k],q=y.tips[n]?.[k];if(!p||!q)continue;if(i<j&&cross(x.end,p,y.end,q))o.add(`${k}${n} ${x.id}X${y.id}`);const d=seg(x.end,p,q);if(d<4)o.add(`${k}${n} ${x.id}~${y.id}:${d.toFixed(1)}`)}}));
const there=new Set(m.at(n).filter(present).map(g=>g.id));for(const [id] of by)if(there.has(id)){const t=l.names.find(q=>q.id===id)?.tips[n];if(!t?.page||!t?.solid)o.add('MISS '+id+n)}}
if(o.size||l.faults)console.log(W,l.faults,[...o].slice(0,5).join(' | '),o.size)}console.log('done')
