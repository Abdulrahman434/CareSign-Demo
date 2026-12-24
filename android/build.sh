#!/usr/bin/env bash
# Builds CareSign.apk with the Android SDK tools alone (no Gradle). Run in Git Bash.
set -euo pipefail
cd "$(dirname "$0")"

SDK="$(cygpath -m "$LOCALAPPDATA")/Android/Sdk"
TOOLS="$SDK/build-tools/36.0.0"
PLATFORM="$SDK/platforms/android-37.0/android.jar"
JDK="/c/Program Files/Android/Android Studio/jbr/bin"

rm -rf out && mkdir -p out/classes out/dex
"$TOOLS/aapt2" link --manifest AndroidManifest.xml -I "$PLATFORM" -A assets -o out/base.apk
"$JDK/javac" -nowarn --release 8 -classpath "$PLATFORM" -d out/classes src/com/careinn/caresign/*.java src/com/example/elcapi/jnielc.java
"$JDK/java" -cp "$TOOLS/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 24 --lib "$PLATFORM" --output out/dex out/classes/com/careinn/caresign/*.class out/classes/com/example/elcapi/*.class
(cd out/dex && "$JDK/jar" --update --file ../base.apk classes.dex)
# The light-strip library comes from the panel maker, copied from the older app.
"$JDK/jar" --update --file out/base.apk lib
"$TOOLS/zipalign" -f 4 out/base.apk out/aligned.apk
# Android's standard debug key: fine for testing, not for a release at a property.
"$JDK/java" -jar "$TOOLS/lib/apksigner.jar" sign --ks "$(cygpath -m "$USERPROFILE")/.android/debug.keystore" \
  --ks-pass pass:android --out CareSign.apk out/aligned.apk
"$JDK/java" -jar "$TOOLS/lib/apksigner.jar" verify CareSign.apk
rm -rf out CareSign.apk.idsig
echo "Built $(pwd)/CareSign.apk"
