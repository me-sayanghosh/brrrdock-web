#!/bin/sh
# Installs the newest Brrrdock from its releases on GitHub:
#
#   curl -fsSL https://brrrdock.pages.dev/install.sh | sh
#
# It downloads Brrrdock.dmg, checks it against the published SHA-256, copies the app into
# Applications and opens it. It never uses sudo.
#
# A file fetched by curl is not marked as downloaded from the internet, so macOS does not run
# its usual first-launch check on it. Apple has not notarised Brrrdock: install it only if you
# trust where it comes from.
#
# BRRRDOCK_DIR=/some/folder installs somewhere else.
set -eu

# Everything is inside main, called on the last line, so half a download of this script runs nothing.
main() {
    releases=https://github.com/me-sayanghosh/brrrdock-releases/releases/latest/download

    [ "$(uname -s)" = Darwin ] || die "Brrrdock is for Mac."
    [ "$(sw_vers -productVersion | cut -d. -f1)" -ge 13 ] || die "Brrrdock needs macOS 13 or later."

    folder=${BRRRDOCK_DIR:-/Applications}
    # An account without admin rights cannot write to /Applications, and has its own instead.
    if [ -z "${BRRRDOCK_DIR:-}" ] && [ ! -w "$folder" ]; then folder=$HOME/Applications; fi
    mkdir -p "$folder"
    app=$folder/Brrrdock.app
    if [ -e "$app" ]; then
        found=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Contents/Info.plist" 2>/dev/null || true)
        [ "$found" = app.brrrdock.mac ] || die "$app is not Brrrdock. Move it away, then run this again."
    fi

    work=$(mktemp -d)
    trap 'hdiutil detach -quiet "$work/disk" >/dev/null 2>&1 || true; rm -rf "$work"' EXIT

    echo "Downloading Brrrdock..."
    curl -fL --proto '=https' --progress-bar -o "$work/Brrrdock.dmg" "$releases/Brrrdock.dmg" ||
        die "The download failed. Check your connection and try again."
    curl -fsSL --proto '=https' -o "$work/sha256" "$releases/Brrrdock.dmg.sha256" ||
        die "The checksum could not be downloaded. Try again."
    wanted=$(cut -d' ' -f1 "$work/sha256")
    got=$(shasum -a 256 "$work/Brrrdock.dmg" | cut -d' ' -f1)
    [ "$got" = "$wanted" ] || die "The download does not match its checksum. Nothing was installed."

    hdiutil attach -quiet -nobrowse -readonly -mountpoint "$work/disk" "$work/Brrrdock.dmg"
    codesign --verify --deep --strict "$work/disk/Brrrdock.app" || die "The app is damaged. Nothing was installed."

    # Copy beside the old one first, so a failed copy leaves what was there.
    rm -rf "$app.new"
    ditto "$work/disk/Brrrdock.app" "$app.new"
    pkill -x Brrrdock 2>/dev/null || true
    rm -rf "$app"
    mv "$app.new" "$app"

    echo "Installed in $folder."
    open "$app"
    echo "Look for the penguin in your menu bar, at the top of the screen."
}

die() {
    echo "brrrdock: $*" >&2
    exit 1
}

main
