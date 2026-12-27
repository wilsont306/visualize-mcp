const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='measureText'?()=>({width:50}):()=>({addColorStop(){}}),set:(t,k,v)=>(t[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>ctx,style:{},width:0,height:0}),createElementNS:()=>({style:{}})};
