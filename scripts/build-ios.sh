#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
LABEL="kinfood v1.3.1"
DEST="${DIST_DIR:-$ROOT/outputs/$LABEL}"
mkdir -p "$DEST"
DEST="$(cd "$DEST" && pwd)"
OUT="$(mktemp -d "${TMPDIR:-/tmp}/kinfood-ios.XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
DD="${KINFOOD_DERIVED_DATA:-$OUT/DerivedData}"
xcodebuild -jobs 2 -project ios/Shike.xcodeproj -scheme Shike -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath "$DD" CODE_SIGNING_ALLOWED=NO build
mkdir -p "$OUT/package/Payload"
ditto --norsrc --noextattr "$DD/Build/Products/Release-iphoneos/Shike.app" "$OUT/package/Payload/Shike.app"
(cd "$OUT/package" && COPYFILE_DISABLE=1 zip -Xqr "$OUT/app.ipa" Payload -x '*/.DS_Store' '*/._*')
unzip -tq "$OUT/app.ipa"
cp "$OUT/app.ipa" "$DEST/$LABEL.ipa"
printf '已生成 %s，安装前需签名。\n' "$DEST/$LABEL.ipa"
