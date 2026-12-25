# Waits (at most $2 s) until the .out file $1 has its last line, then shows it.
F=$1; T=${2:-100}
E=$(( $(date +%s) + T ))
while [ $(date +%s) -lt $E ]; do
  grep -q "^exit" "$F" 2>/dev/null && break
  P=$(pgrep -f "whole/page/inner.sh" | head -1); [ -z "$P" ] && break
  timeout 4 tail --pid=$P -f /dev/null
done
cut -c1-900 "$F"
