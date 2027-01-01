#!/bin/sh
# Plays several games at once, each in its own process. Usage: sum.sh "who:seed:days ..."
for j in $1; do npx vite-node tools/bots/sum.ts -- $j > dev/sum-$(echo $j | tr : -).txt 2>&1 & done; wait
for j in $1; do cat dev/sum-$(echo $j | tr : -).txt; done
