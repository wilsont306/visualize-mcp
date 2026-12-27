#!/bin/bash
# place.sh <id>… : a worktree for each builder, from the newest claude/look-3d-pictures
cd /home/user/visualize-mcp
for i in "$@"; do git worktree add -q -b look-$i /home/user/wt/look-$i claude/look-3d-pictures && cp -al /home/user/wt/look/node_modules /home/user/wt/look-$i/node_modules && cp /home/user/work/look/zz-see.js /home/user/wt/look-$i/page-tests/ && mkdir -p /tmp/claude-0/s/786270899612/scratchpad/$i-new && echo "$i ready"; done
