cd /tmp/claude-0/s/187930985799/scratchpad/whole/release
LESSON=$(cat out/lesson-file.txt) node extra.mjs > log/extra.txt 2>&1
BRIEF=1 node walk.mjs crlf:new-quicksort crlf:new-photosynthesis-notes crlf:new-balisong-y2k > log/walk-crlf.txt 2>&1
echo done
