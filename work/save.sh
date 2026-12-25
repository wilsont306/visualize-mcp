#!/bin/bash
# save.sh "<message>": copies the ready-made pictures and what is to be shown into the notes branch and pushes.
cd /home/user/visualize-mcp && mkdir -p work/stock work/out && rm -rf work/stock work/out && cp -r ../work/stock ../work/out work/ && rm -rf work/stock/*/judge work/stock/*/old && cp ../work/save.sh work/ && git add work && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -qm "$1

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Q5p1tzoRZ9WGpsWfLgRkxo" && git push -q; git log --oneline -1
