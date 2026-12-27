#!/bin/bash
# six.sh name out: the picture at each step, on one sheet
WT=${WT:-/home/user/wt/look}; T=$(mktemp -d /tmp/six-XXXXXX); cd /home/user/work/look/view
sed "s#/home/user/wt/look/#$WT/#g" entry.js > entry-$(basename $WT).js
/home/user/visualize-mcp/node_modules/.bin/esbuild entry-$(basename $WT).js --bundle --format=esm --outfile=$T/view.js --alias:three=$WT/node_modules/three/build/three.module.js --log-level=warning
args=(); for t in ${3:-0 0.2 0.4 0.6 0.8 1}; do args+=("{\"w\":640,\"h\":400,\"t\":$t${MORE:+,$MORE}}"); done
timeout 110 bash /home/user/work/slot.sh env WT=$WT T=$T node shoot.cjs $1 $T/hs "${args[@]}" 2>&1 | grep -v GPU | cut -c1-80
node -e 'const s=require("/home/user/visualize-mcp/node_modules/sharp"),n='${#args[@]}';(async()=>{const o=await Promise.all(Array.from({length:n},(_,i)=>s("'$T'/hs-"+i+".png").resize(800).toBuffer()));await s({create:{width:1600,height:500*Math.ceil(n/2),channels:3,background:"#fff"}}).composite(o.map((x,i)=>({input:x,left:(i%2)*800,top:(i>>1)*500}))).png().toFile("'$2'")})()'
