#!/bin/bash
# join.sh <id>… : merges the builders' branches into claude/look-3d-pictures; only the MODELS line may clash. Then bakes them anew.
cd /home/user/wt/look; C="git -c user.name=Claude -c user.email=noreply@anthropic.com"
T="

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Q5p1tzoRZ9WGpsWfLgRkxo"
for i in "$@"; do
  $C merge -q look-$i -m "The $i's model$T" >/dev/null 2>&1
  bad=$(git diff --name-only --diff-filter=U)
  if [ -n "$bad" ]; then
    [ "$bad" = src/page/solid/unpack.js ] || { echo "clash in $bad"; exit 1; }
    python3 - <<'E'
import re
p='src/page/solid/unpack.js'; s=open(p).read()
m=re.search(r"<<<<<<<[^\n]*\n(.*?)=======\n(.*?)>>>>>>>[^\n]*\n",s,re.S)
ids=[]
for i in re.findall(r"'([a-z-]+)'",m.group(0)):
    if i not in ids: ids.append(i)
line=re.search(r"[^\n]*MODELS[^\n]*\n",m.group(1)).group(0)
open(p,'w').write(s.replace(m.group(0),re.sub(r"\[.*?\]","["+", ".join("'%s'"%i for i in ids)+"]",line)))
E
    git add -A . && $C commit -qm "The $i's model$T"
  fi
done
grep "MODELS =" src/page/solid/unpack.js; git status --short; git log --oneline -3
