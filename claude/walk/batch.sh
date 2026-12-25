#!/bin/bash
cd /tmp/claude-0/s/187930985799/scratchpad/whole/claude
for p in "$@" a2; do echo "== $p"; node walk/run.mjs walk/$p-plan.json > logs/walk-$p.txt 2>&1; echo "exit $?" >> logs/walk-$p.txt; done
if [ -f walk/chat.mjs ]; then node walk/chat.mjs > logs/walk-chat.txt 2>&1; echo "exit $?" >> logs/walk-chat.txt; fi
