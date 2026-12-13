#!/bin/sh
# Rebuild everything: question sets (tools/) -> data + UI -> artifact HTML (src/qz) -> website (site/)
set -e
cd "$(dirname "$0")"
python3 tools/build_cvs.py > /dev/null
cd src/qz
python3 merge.py
python3 ../../web/buildweb.py
