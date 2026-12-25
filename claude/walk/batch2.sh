#!/bin/bash
cd /tmp/claude-0/s/187930985799/scratchpad/whole/claude
for p in "$@"; do node walk/run.mjs walk/$p-plan.json > logs/walk-$p.txt 2>&1; echo "exit $?" >> logs/walk-$p.txt; done
