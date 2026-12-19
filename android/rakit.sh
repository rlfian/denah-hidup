#!/bin/bash
# Merakit APK tanpa Gradle: ./android/rakit.sh -> android/hasil/denah-hidup.apk
set -e; cd "$(dirname "$0")"
S="${ANDROID_HOME:-$LOCALAPPDATA/Android/Sdk}"; BT="$S/build-tools/36.0.0"; AJ="$(cygpath -m "$S/platforms/android-36/android.jar")"; export MSYS_NO_PATHCONV=1
mkdir -p hasil; rm -rf hasil/kelas hasil/*.apk hasil/*.dex; mkdir hasil/kelas
"$BT/aapt2.exe" link -o hasil/a.apk --manifest AndroidManifest.xml -I "$AJ"
javac -nowarn --release 11 -encoding UTF-8 -classpath "$AJ" -d hasil/kelas $(find src -name '*.java')
java -cp "$(cygpath -m "$BT/lib/d8.jar")" com.android.tools.r8.D8 --release --min-api 26 --lib "$AJ" --output hasil $(find hasil/kelas -name '*.class')
python -c "import zipfile;z=zipfile.ZipFile('hasil/a.apk','a',zipfile.ZIP_DEFLATED);z.write('hasil/classes.dex','classes.dex');z.close()"
"$BT/zipalign.exe" -f 4 hasil/a.apk hasil/b.apk
# kunci debug bawaan Android, hanya untuk pemasangan sendiri
K="$(cygpath -m "$HOME/.android/debug.keystore")"; [ -f "$K" ] || keytool -genkeypair -keystore "$K" -storepass android -keypass android -alias androiddebugkey -dname CN=Debug -keyalg RSA -validity 10000
java -jar "$(cygpath -m "$BT/lib/apksigner.jar")" sign --ks "$K" --ks-pass pass:android --ks-key-alias androiddebugkey --out hasil/denah-hidup.apk hasil/b.apk
java -jar "$(cygpath -m "$BT/lib/apksigner.jar")" verify hasil/denah-hidup.apk; rm -rf hasil/a.apk hasil/b.apk hasil/kelas hasil/classes.dex; ls -la hasil
