#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${JAVA_HOME:?请设置 JAVA_HOME（JDK 17 或 21）}"
SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
: "${SDK:?请设置 ANDROID_SDK_ROOT}"
: "${KINFOOD_KEYSTORE:?请指定已有 Android 签名文件，脚本不会自动创建新密钥}"
: "${KINFOOD_STORE_PASS:?请通过环境变量提供本地密钥库口令}"
export KINFOOD_KEY_PASS="${KINFOOD_KEY_PASS:-$KINFOOD_STORE_PASS}"
export PATH="$JAVA_HOME/bin:$PATH"
BT="${BUILD_TOOLS_DIR:-$SDK/build-tools/36.0.0}"
AJ="$SDK/platforms/android-34/android.jar"
ROOT="$PWD"
LABEL="kinfood v1.3.1"
OUT="$(mktemp -d "${TMPDIR:-/tmp}/kinfood-android.XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
DEST="${DIST_DIR:-$ROOT/outputs/$LABEL}"
mkdir -p "$OUT/classes" "$OUT/assets/web" "$OUT/dex" "$DEST"
cp web/* "$OUT/assets/web/"
"$BT/aapt2" compile --dir android/res -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/unsigned.apk" --manifest android/AndroidManifest.xml -I "$AJ" -A "$OUT/assets" "$OUT/res.zip"
"$JAVA_HOME/bin/javac" -encoding UTF-8 --release 8 -classpath "$AJ" -d "$OUT/classes" android/src/app/shike/meals/MainActivity.java
"$JAVA_HOME/bin/jar" cf "$OUT/classes.jar" -C "$OUT/classes" .
"$BT/d8" --lib "$AJ" --min-api 26 --output "$OUT/dex" "$OUT/classes.jar"
(cd "$OUT/dex" && zip -q "$OUT/unsigned.apk" classes.dex)
"$BT/zipalign" -f 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
"$BT/apksigner" sign --ks "$KINFOOD_KEYSTORE" --ks-pass env:KINFOOD_STORE_PASS --key-pass env:KINFOOD_KEY_PASS --v4-signing-enabled false --out "$OUT/app.apk" "$OUT/aligned.apk"
"$BT/zipalign" -c 4 "$OUT/app.apk"
"$BT/apksigner" verify --verbose --print-certs "$OUT/app.apk"
cp "$OUT/app.apk" "$DEST/$LABEL.apk"
printf '已生成 %s\n' "$DEST/$LABEL.apk"
