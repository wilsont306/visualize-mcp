#!/bin/bash
# go.sh <out file> <script> [args]: runs one of my browser scripts when a place is free, its words kept in the out file.
cd /tmp/claude-0/s/187930985799/scratchpad/whole/page
out=$1; shift
bash /tmp/claude-0/s/187930985799/scratchpad/slot.sh node "$@" > "$out" 2>&1
echo "exit $?" >> "$out"
