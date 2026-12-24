# CareSign panel app

An Android app that shows the live web app (`https://care-sign-demo.vercel.app/`) full screen on the door panel.

| Part | Where |
|---|---|
| Page, `window.CareSignLed` bridge | `MainActivity.java` |
| Doctor's page served to phones | `RemoteServer.java`, `assets/remote.html` |
| Light strip | `Light.java`, `jnielc.java`, `lib/` (the panel maker's library) |
| Reload when a new version is published | `Updates.java` |

## Build
Run in Git Bash: `bash build.sh`. It writes `CareSign.apk` in this folder.

Needs Android SDK build-tools 36.0.0, platform `android-37.0` and Android Studio's Java. No Gradle.

## Install
```
adb install -r CareSign.apk
adb shell cmd package set-home-activity com.careinn.caresign/.MainActivity
```
The second line makes it the home screen, so it opens when the panel turns on. On the test panel it had to be run again after a restart before it held.

## Know before changing
- Web changes reach the panel by themselves. Changes in this folder need a new install.
- Anyone on the same network who has the address on the sign can press the doctor's buttons, over plain HTTP. Review this before hospital use.
- It is signed with the build computer's debug key. A property release needs the real key.
- Tested on one panel: `rk3576_u`, Android 14.
