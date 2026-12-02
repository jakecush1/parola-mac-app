#!/usr/bin/env bash
# Installs Parola on this Mac in one go: downloads the newest release for this
# Mac's chip, puts Parola in the Applications folder, and opens it.
#
# From Terminal:
#   curl -fsSL https://raw.githubusercontent.com/jakecush1/parola-mac-app/main/install.sh | bash
#
# It does what the Install section of the README describes by hand, including
# the "Open Anyway" step: because the app has no Apple developer certificate,
# macOS would otherwise refuse to open a downloaded copy until you allow it in
# System Settings. Running this script is your way of saying you trust it.
#
# Running it again later installs the newest version over the old one. Your
# transcript and downloaded models are kept: they live in
# ~/Library/Application Support/Parola, not in the app.
#
# PAROLA_DMG_URL overrides where the disk image comes from, for testing.
set -euo pipefail

REPO='jakecush1/parola-mac-app'
NAME='Parola'

say() { printf '%s\n' "$*"; }
fail() { say "install: $*" >&2; exit 1; }

[[ "$(uname -s)" == Darwin ]] || fail "Parola is a Mac app; this is not a Mac."
if [[ "$(sw_vers -productVersion | cut -d. -f1)" -lt 13 ]]; then
  fail "Parola needs macOS 13 or newer; this Mac has macOS $(sw_vers -productVersion)."
fi

# Apple Silicon or Intel. Under Rosetta, uname says x86_64 on an Apple Silicon Mac, so ask the hardware.
if [[ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" == 1 ]]; then
  ARCH=arm64; CHIP='Apple Silicon'
else
  ARCH=x64; CHIP='Intel'
fi
URL="${PAROLA_DMG_URL:-https://github.com/$REPO/releases/latest/download/$NAME-$ARCH.dmg}"

# Applications, or the user's own Applications folder if that one is not writable.
if [[ -w /Applications ]]; then
  DEST=/Applications
else
  DEST="$HOME/Applications"
  mkdir -p "$DEST"
fi
APP="$DEST/$NAME.app"

WORK="$(mktemp -d "${TMPDIR:-/tmp}/parola-install.XXXXXX")"
MOUNT=''
cleanup() {
  [[ -n "$MOUNT" ]] && hdiutil detach "$MOUNT" -quiet 2>/dev/null || true
  rm -rf "$WORK"
}
trap cleanup EXIT

say "Downloading $NAME for ${CHIP}..."
if ! curl -fL --progress-bar "$URL" -o "$WORK/$NAME.dmg"; then
  fail "could not download $URL
If there is no release yet, or your connection is down, there is nothing to install. See https://github.com/$REPO/releases"
fi

say "Installing into ${DEST}..."
mkdir -p "$WORK/disk"
hdiutil attach "$WORK/$NAME.dmg" -nobrowse -readonly -quiet -mountpoint "$WORK/disk"
MOUNT="$WORK/disk"
[[ -d "$MOUNT/$NAME.app" ]] || fail "the downloaded disk image does not contain $NAME.app"

# Quit a running copy, so the files can be replaced.
if pgrep -xq "$NAME"; then
  osascript -e "tell application \"$NAME\" to quit" >/dev/null 2>&1 || true
  for _ in 1 2 3 4 5 6 7 8 9 10; do pgrep -xq "$NAME" || break; sleep 1; done
fi

rm -rf "$APP"
cp -R "$MOUNT/$NAME.app" "$APP"
hdiutil detach "$MOUNT" -quiet
MOUNT=''

# The "Open Anyway" step: take off the mark macOS puts on downloaded files, which is what
# makes it refuse an app whose maker has no Apple developer certificate.
xattr -dr com.apple.quarantine "$APP" 2>/dev/null || true

VERSION="$(defaults read "$APP/Contents/Info" CFBundleShortVersionString 2>/dev/null || echo '')"
say "Installed $NAME${VERSION:+ $VERSION} in $DEST."
say "Opening it. When macOS asks whether $NAME may use the microphone, click Allow."
open -a "$APP"
