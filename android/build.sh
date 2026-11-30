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
sed -i "s/__APP_VERSION__/${VERSION_NAME:-dev}/g" "$root/android/assets/index.html"
cp "$root/public/__grok/icon-180.png" "$root/android/res/mipmap-xxhdpi/ic_launcher.png"

"$bt/aapt2" compile --dir "$root/android/res" -o "$work/compiled.zip"
"$bt/aapt2" link \
  -o "$work/unsigned.apk" \
  -I "$platform" \
  --manifest "$root/android/AndroidManifest.xml" \
  -A "$root/android/assets" \
  --min-sdk-version 24 \
  --target-sdk-version 35 \
  --version-code "${VERSION_CODE:-1}" \
  --version-name "${VERSION_NAME:-dev}" \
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

# Signing key is supplied from outside the repository (GitHub Secrets in CI).
# Required env: KEYSTORE_FILE, KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD
if [ -z "${KEYSTORE_FILE:-}" ] || [ -z "${KEYSTORE_PASSWORD:-}" ] || [ -z "${KEY_ALIAS:-}" ] || [ -z "${KEY_PASSWORD:-}" ]; then
  echo "error: KEYSTORE_FILE, KEYSTORE_PASSWORD, KEY_ALIAS and KEY_PASSWORD must be set to sign the APK" >&2
  exit 1
fi
"$bt/apksigner" sign --ks "$KEYSTORE_FILE" --ks-pass pass:"$KEYSTORE_PASSWORD" --ks-key-alias "$KEY_ALIAS" --key-pass pass:"$KEY_PASSWORD" \
  --out "$root/android/fe-growth-memo.apk" "$work/aligned.apk"
"$bt/apksigner" verify --verbose "$root/android/fe-growth-memo.apk"
echo "built $root/android/fe-growth-memo.apk"
