#!/usr/bin/env bash
# Publishes a new version of the app.
# Sets the version, commits everything, pushes, then tags the version and
# pushes the tag. GitHub then builds the app and attaches the disk images to a
# new release, which takes a few minutes; watch it under the repository's
# Actions tab.
# Usage: ./release.sh 1.0.1
set -euo pipefail
cd "$(dirname "$0")"

VERSION="${1:-}"
if ! [[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Usage: ./release.sh <version>   for example: ./release.sh 1.0.1"
  exit 1
fi
if git rev-parse -q --verify "refs/tags/v$VERSION" >/dev/null; then
  echo "Version $VERSION has already been released. Choose a higher number."
  exit 1
fi

npm version "$VERSION" --no-git-tag-version --allow-same-version >/dev/null

git add -A
if ! git diff --cached --quiet; then
  git commit -m "Parola $VERSION"
fi

# The tag is made only once the push has worked, so a failed attempt can simply be run again.
if ! git push -u origin HEAD; then
  echo
  echo "Could not push to $(git remote get-url origin 2>/dev/null || echo 'origin')."
  echo "If that repository does not exist on GitHub yet, create it there (empty, with no README) and run this again."
  exit 1
fi
git tag "v$VERSION"
git push origin "v$VERSION"

echo "Pushed v$VERSION. The release appears once GitHub has finished building it."
