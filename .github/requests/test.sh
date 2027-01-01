#!/usr/bin/env bash
# Everything a request has to pass: the unit tests, then the site in a browser. Run from the top of the repository.
# Left out: yard and toys, Dead Cert in 3D, which are too slow on GitHub's computers without a graphics card. They are run by hand.
# The browser parts run three at a time, and one that fails gets a second chance, as some of them go by the clock.
set -uo pipefail
(cd web && node scripts/build.mjs && node --test) || exit 1
shopt -s nullglob
node --test $(ls */*.test.js | grep -v '^web/') || exit 1
for app in notebook faces; do (cd "$app" && python3 -m unittest) || exit 1; done
logs=$(mktemp -d)
part() { # one part of web/tests/browser.mjs
  for try in 1 2; do if (cd web && node tests/browser.mjs "" "$1") > "$logs/$1.log" 2>&1; then echo "browser: $1 passed"; return 0; fi; done
  echo "browser: $1 FAILED"; tail -40 "$logs/$1.log"; return 1
}
export -f part; export logs
printf '%s\n' pages phone races career court watashiwa offline ads moreads | xargs -P 3 -I{} bash -c 'part {}'
