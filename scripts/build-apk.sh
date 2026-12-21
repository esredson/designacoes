#!/usr/bin/env bash
# Builds the APK from dist/ with the command-line tools that Debian and Ubuntu package, without
# Android Studio or Gradle:
#   apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 default-jdk
# Android 6 is only what the code is compiled against; the app targets Android 15.
set -euo pipefail
cd "$(dirname "$0")/.."
platform=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
main=android/app/src/main
id=io.github.esredson.smartassignments
value() { sed -n "s/^ *$1 \"\{0,1\}\([^\"]*\)\"\{0,1\}$/\1/p" android/app/build.gradle; }
out=build/apk
[ -f dist/index.html ] || { echo 'Run "npm run build" first.' >&2; exit 1; }

rm -rf "$out"
mkdir -p "$out/classes" "$out/assets"
cp -r dist "$out/assets/www"
sed "s|<manifest |<manifest package=\"$id\" |" "$main/AndroidManifest.xml" > "$out/AndroidManifest.xml"

aapt package -f -M "$out/AndroidManifest.xml" -S "$main/res" -A "$out/assets" -I "$platform" \
  --min-sdk-version "$(value minSdk)" --target-sdk-version "$(value targetSdk)" \
  --version-code "$(value versionCode)" --version-name "$(value versionName)" -F "$out/unaligned.apk"
javac -Xlint:-options -nowarn -source 8 -target 8 -bootclasspath "$platform" -d "$out/classes" $(find "$main/java" -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$out/classes.dex" "$out/classes"
(cd "$out" && aapt add unaligned.apk classes.dex > /dev/null)
zipalign -f 4 "$out/unaligned.apk" "$out/aligned.apk"
apksigner sign --ks android/debug.keystore --ks-pass pass:android --min-sdk-version 26 --out build/smart-assignments.apk "$out/aligned.apk"
apksigner verify --min-sdk-version 26 build/smart-assignments.apk
rm -rf "$out" build/smart-assignments.apk.idsig
ls -lh build/smart-assignments.apk
