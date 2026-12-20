set -eu
B=$BUILD_TOOLS
out=$(mktemp -d)
java -jar "$ECJ" -1.8 -proc:none -classpath "$ANDROID_JAR" -d "$out" Main.java
"$B/d8" --min-api 26 --lib "$ANDROID_JAR" --output "$out" "$out"/in/washconnect/mobile/*.class
"$B/aapt" package -f -M AndroidManifest.xml -S res -I "$ANDROID_JAR" -F "$out/base.apk"
(cd "$out" && zip -q base.apk classes.dex)
"$B/zipalign" -f 4 "$out/base.apk" "$out/aligned.apk"
if [ -z "${TEST_KEY:-}" ]; then
keytool -genkeypair -keystore "$out/test.jks" -alias demo -keyalg RSA -validity 3650 -storepass android -keypass android -dname CN=WashConnect
TEST_KEY="$out/test.jks"
fi
"$B/apksigner" sign --ks "$TEST_KEY" --ks-pass pass:android --out ../WashConnect-online.apk "$out/aligned.apk"
"$B/apksigner" verify --verbose ../WashConnect-online.apk
