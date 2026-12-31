#!/bin/sh
# Runs several computer players at once, each in its own process. Usage: all.sh days "who:seed who:seed ..." [every]
for j in $2; do npx vite-node tools/bots/run.ts -- --days=$1 --who=${j%%:*} --seeds=${j##*:} --every=${3:-8} > dev/bot-$(echo $j | tr : -).txt 2>&1 & done; wait
for j in $2; do cat dev/bot-$(echo $j | tr : -).txt; done
