// Cuts the engine's parts with a plane (z) and prints closed outlines in millimetres. node cut.mjs out.json
import {readFileSync,writeFileSync} from 'node:fs';import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';
const r=createRequire('/home/user/wt/stock/package.json');const base=r.resolve('three').replace(/build.*/,'');
globalThis.window??=globalThis;globalThis.document??={createElementNS:()=>({addEventListener(){},removeEventListener(){}})};
const T=await import(pathToFileURL(base+'build/three.module.js'));const {FBXLoader}=await import(pathToFileURL(base+'examples/jsm/loaders/FBXLoader.js'));
const D='/home/user/jblattgerste/ottoengine-3d-animation/Assets/OttoEngine/';const out={};
const load=(p)=>{const b=readFileSync(D+p);const g=new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');g.updateMatrixWorld(true);return g};
function cut(o,z){const p=o.geometry.attributes.position,ix=o.geometry.index,n=ix?ix.count:p.count,v=(i)=>new T.Vector3().fromBufferAttribute(p,ix?ix.getX(i):i).applyMatrix4(o.matrixWorld).multiplyScalar(1000);const S=[];
 for(let i=0;i<n;i+=3){const t=[v(i),v(i+1),v(i+2)],h=[];for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3];if((a.z-z)*(b.z-z)<0){const f=(z-a.z)/(b.z-a.z);h.push([a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f])}}if(h.length===2)S.push(h)}
 const key=(q)=>q.map(c=>Math.round(c*50)).join();const m=new Map();S.forEach((s,i)=>s.forEach((q,j)=>{const k=key(q);m.has(k)||m.set(k,[]);m.get(k).push([i,j])}));const used=new Set(),L=[];
 for(let i=0;i<S.length;i++){if(used.has(i))continue;used.add(i);const l=[...S[i]];for(;;){const nx=(m.get(key(l.at(-1)))||[]).find(([q])=>!used.has(q));if(!nx)break;used.add(nx[0]);l.push(S[nx[0]][1-nx[1]])}L.push(l)}
 const simp=(l,e)=>{if(l.length<3)return l;const [a,b]=[l[0],l.at(-1)];let bi=0,bd=0;const d=Math.hypot(b[0]-a[0],b[1]-a[1]);l.forEach((q,i)=>{const x=d<1e-6?Math.hypot(q[0]-a[0],q[1]-a[1]):Math.abs((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]))/d;if(x>bd){bd=x;bi=i}});return bd<e?[a,b]:[...simp(l.slice(0,bi+1),e).slice(0,-1),...simp(l.slice(bi),e)]};
 return L.filter(l=>l.length>5).map(l=>simp(l,0.5).map(q=>q.map(c=>+c.toFixed(1)))).filter(l=>l.length>3)}
for(const [f,z] of [['EngineBlock/EngineBlock.fbx',-0.5],['EngineRig/EngineRig.fbx',0.2]])load(f).traverse(o=>{if(o.isMesh&&!/^Gas/.test(o.name)){out[o.name]=cut(o,o.name==='Rig_Crankshaft'?25:/Camshaft/.test(o.name)?0.2:z)}});
writeFileSync(process.argv[2],JSON.stringify(out));for(const k in out)console.log(k,out[k].map(l=>l.length).join(' '));
// where each part is over the whole clip
const g=load('EngineRig/EngineRig.fbx'),mx=new T.AnimationMixer(g);mx.clipAction(g.animations[0]).play();const P={};g.traverse(o=>P[o.name]=o);
let last='';for(let t=0;t<=19.3;t+=.25){mx.setTime(t);g.updateMatrixWorld(true);const q=(n)=>{const o=P[n],w=o.getWorldPosition(new T.Vector3()),e=new T.Euler().setFromQuaternion(o.getWorldQuaternion(new T.Quaternion()));return (w.x*1000).toFixed(0)+','+(w.y*1000).toFixed(0)+'/'+(e.z*57.3).toFixed(0)};const s=['Rig_Piston','Rig_Crankshaft','Rig_ConnectingRod','Rig_IntakeValve','Rig_ExhaustValve','Rig_IntakeCamshaft'].map(q).join('  ');if(s!==last)console.log(t,s);last=s}
