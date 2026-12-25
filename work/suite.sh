#!/bin/bash
# Runs a heavy suite when no other one that uses this script is running, so they don't slow each other into timeouts.
# bash /home/user/work/suite.sh npm run -s test:host
mkdir -p /home/user/work/logs; exec 9>/home/user/work/.suite.lock
echo "$(date -u +%T) waiting for the machine"
flock 9
echo "$(date -u +%T) running: $*"
nice -n 8 "$@" 9>&-
code=$?
echo "$(date -u +%T) done, exit $code"
exit $code
