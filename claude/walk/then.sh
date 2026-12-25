#!/bin/bash
# waits until the first walk has written its end, then asks for a place for the others
cd /tmp/claude-0/s/187930985799/scratchpad/whole/claude
until grep -q '^exit' logs/walk-a.txt; do sleep 2; done
exec timeout 1700 bash /tmp/claude-0/s/187930985799/scratchpad/slot.sh bash walk/batch.sh b c d s
