#!/bin/sh
set -eu
root="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)"
sdk="${ANDROID_SDK_ROOT:-/tmp/android-sdk}"
bt="$sdk/build-tools/35.0.0"
platform="$sdk/platforms/android-35/android.jar"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

mkdir -p "$root/android/assets" "$root/android/res/mipmap-xxhdpi"
cp "$root/public/fe-growth-offline.html" "$root/android/assets/index.html"
cp "$root/public/__grok/icon-180.png" "$root/android/res/mipmap-xxhdpi/ic_launcher.png"

"$bt/aapt2" compile --dir "$root/android/res" -o "$work/compiled.zip"
"$bt/aapt2" link \
  -o "$work/unsigned.apk" \
  -I "$platform" \
  --manifest "$root/android/AndroidManifest.xml" \
  -A "$root/android/assets" \
  --min-sdk-version 24 \
  --target-sdk-version 35 \
  "$work/compiled.zip"

mkdir -p "$work/classes"
javac --release 11 -classpath "$platform" -d "$work/classes" "$root/android/src/jp/fe/growthmemo/MainActivity.java"
"$bt/d8" --min-api 24 --lib "$platform" --output "$work" "$work/classes/jp/fe/growthmemo/"*.class
python3 - "$work/unsigned.apk" "$work/classes.dex" << 'PY'
import sys, zipfile
apk, dex = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk, "a") as z:
    z.write(dex, "classes.dex")
PY
"$bt/zipalign" -f -p 4 "$work/unsigned.apk" "$work/aligned.apk"

if [ ! -f "$root/android/debug.keystore" ]; then
  keytool -genkeypair -keystore "$root/android/debug.keystore" -storepass android -keypass android \
    -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=FE Growth Memo, OU=App, O=Local, C=JP"
fi
"$bt/apksigner" sign --ks "$root/android/debug.keystore" --ks-pass pass:android --key-pass pass:android \
  --out "$root/android/fe-growth-memo.apk" "$work/aligned.apk"
"$bt/apksigner" verify --verbose "$root/android/fe-growth-memo.apk"
echo "built $root/android/fe-growth-memo.apk"
