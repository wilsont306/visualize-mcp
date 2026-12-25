#!/bin/bash
# Runs one browser drawing when one of two places is free, so pictures don't time each other out.
# bash /home/user/work/slot.sh node see.cjs …
# Whoever waits longest gets the second place; in the first one the home page that is about to go live goes first.
main() {
  local S=/home/user/work q kind mine i n f first oldest pid key code
  q=$S/.slotq; mkdir -p "$q"
  kind=1; [[ "$PWD $*" =~ (wt/steps|steps-site-next|home-now) ]] && kind=0
  printf -v key '%(%s)T' -1
  mine=$key-$$-$kind; : > "$q/$mine"
  trap 'rm -f "$q/$mine"' EXIT
  for ((i = 0; i < 900; i++)); do
    first= oldest=
    for f in "$q"/*; do
      f=${f##*/}; pid=${f#*-}; pid=${pid%-*}
      kill -0 "$pid" 2>/dev/null || { rm -f "$q/$f"; continue; }
      [ -z "$oldest" ] && oldest=$f
      [ "${f##*-}" = 0 ] && [ -z "$first" ] && first=$f
    done
    [ -z "$first" ] && first=$oldest
    for n in 1 2; do
      { [ $n = 1 ] && [ "$first" = "$mine" ]; } || { [ $n = 2 ] && [ "$oldest" = "$mine" ]; } || continue
      exec 8>"$S/.slot$n"
      if flock -n 8; then rm -f "$q/$mine"; nice -n $((kind ? 8 : 0)) "$@" 8>&-; exit $?; fi
    done
    sleep 1
  done
  echo 'no place free after 15 minutes'; exit 75
}
main "$@"
