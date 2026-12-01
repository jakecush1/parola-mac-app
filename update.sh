#!/usr/bin/env bash
# Stages everything, commits, and pushes. This does not publish a new version
# of the app; ./release.sh does that.
# Usage: ./update.sh ["commit message"]   (default message: "update")
set -euo pipefail
cd "$(dirname "$0")"

git add -A
if git diff --cached --quiet; then
  echo "Nothing new to commit."
else
  git commit -m "${1:-update}"
fi
git push -u origin HEAD
