#!/bin/bash
# sync repo -> build copy, build, (re)start static server on 8765
set -e
SRC=/home/claude/fynza-; DST=/home/claude/fynza-web/fynza-web
mkdir -p $DST
rm -rf $DST/src $DST/public $DST/index.html $DST/build.mjs $DST/package.json
cp -r $SRC/src $SRC/public $SRC/index.html $SRC/build.mjs $SRC/package.json $DST/
ln -sfn /opt/npm-tools/node_modules $DST/node_modules
cd $DST && PATH=/opt/node22/bin:$PATH node build.mjs >/tmp/vt/build.log 2>&1 || { tail -20 /tmp/vt/build.log; exit 1; }
if ! curl -s -o /dev/null http://localhost:8765/; then
  (cd $DST/dist && setsid nohup python3 -m http.server 8765 >/tmp/vt/http.log 2>&1 </dev/null &)
  sleep 1
fi
tail -3 /tmp/vt/build.log
