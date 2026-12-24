package com.careinn.caresign;

import android.app.Activity;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.SecureRandom;

/** Shows the CareSign web app full screen and serves the doctor's page. */
public class MainActivity extends Activity {
  private static final String URL = "https://care-sign-demo.vercel.app/";
  private static final long RETRY_MS = 10000;

  private WebView web;
  private RemoteServer remote;
  private final Light light = new Light();
  private final Updates updates = new Updates(URL, this::reloadWhenIdle);
  private volatile String signState = "{}";
  private final Runnable retry = () -> web.loadUrl(URL);

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

    web = new WebView(this);
    WebSettings settings = web.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setUseWideViewPort(true);
    settings.setLoadWithOverviewMode(true);
    startRemote();
    // The web app looks for this name to report its state and to ask for the page address.
    web.addJavascriptInterface(new Bridge(), "CareSignLed");
    web.setWebViewClient(new WebViewClient() {
      @Override
      public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        // Stay on our site: any other page would get the bridge too.
        return !request.getUrl().toString().startsWith(URL);
      }

      @Override
      public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
        // A sign has nobody to press reload, so try again until the network is back.
        if (!request.isForMainFrame()) return;
        view.removeCallbacks(retry);
        view.postDelayed(retry, RETRY_MS);
      }
    });
    setContentView(web);
    web.loadUrl(URL);
    updates.start();
  }

  /** Never reloads during a visit: that would lose the patient number and the timer. */
  private boolean reloadWhenIdle() {
    String now = signState;
    if (now.contains("\"called\"") || now.contains("\"inside\"") || now.contains("\"overtime\"")) {
      return false;
    }
    web.post(web::reload);
    return true;
  }

  private class Bridge {
    @JavascriptInterface
    public void available() {
      light.set(0, 15, 0);
    }

    @JavascriptInterface
    public void occupied() {
      light.set(15, 0, 0);
    }

    @JavascriptInterface
    public void off() {
      light.set(0, 0, 0);
    }

    @JavascriptInterface
    public void setColor(int red, int green, int blue) {
      light.set(red, green, blue);
    }

    @JavascriptInterface
    public void blink(int red, int green, int blue, int times) {
      light.blink(red, green, blue, times);
    }

    @JavascriptInterface
    public void state(String json) {
      signState = json;
    }

    @JavascriptInterface
    public String remoteUrl() {
      return remote == null ? "" : remote.url();
    }
  }

  private void startRemote() {
    SharedPreferences prefs = getPreferences(MODE_PRIVATE);
    String code = prefs.getString("code", null);
    if (code == null) {
      code = String.valueOf(100000 + new SecureRandom().nextInt(900000));
      prefs.edit().putString("code", code).apply();
    }
    try (InputStream in = getAssets().open("remote.html")) {
      ByteArrayOutputStream page = new ByteArrayOutputStream();
      byte[] buffer = new byte[8192];
      for (int n; (n = in.read(buffer)) > 0; ) page.write(buffer, 0, n);
      RemoteServer server = new RemoteServer(code, page.toByteArray(), new RemoteServer.Sign() {
        @Override
        public String state() {
          return signState;
        }

        @Override
        public void action(String name) {
          web.post(() -> web.evaluateJavascript(
              "window.clinicAction && window.clinicAction('" + name + "')", null));
        }
      });
      server.start();
      remote = server;
    } catch (IOException e) {
      Log.w("CareSign", "The doctor's page could not start", e);
    }
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (!hasFocus) return;
    getWindow().getDecorView().setSystemUiVisibility(
        View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
  }

  @Override
  protected void onDestroy() {
    updates.stop();
    web.removeCallbacks(retry);
    if (remote != null) remote.stop();
    web.destroy();
    super.onDestroy();
  }
}
