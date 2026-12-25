#!/bin/bash
# inner.sh "<script and args>" …: runs my browser scripts one after another in the one place slot.sh gave; the words of each go in its own .out file.
cd /tmp/claude-0/s/187930985799/scratchpad/whole/page
for one in "$@"; do
  set -- $one; name=${1%.mjs}; out=$name${2:+-$(echo "${*:2}" | tr -c 'a-zA-Z0-9\n' '_' | cut -c1-40)}.out
  start=$(date +%s); timeout 900 node $one > "$out" 2>&1; echo "exit $? after $(( $(date +%s) - start )) s" >> "$out"; echo "$one -> $out, $(tail -1 "$out")"
done
