package com.careinn.caresign;

import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.function.BooleanSupplier;

/**
 * Looks for a new version of the web app. A sign stays open for weeks, so without
 * this a change to the site would only show after someone restarted the app.
 */
class Updates {
  private static final long EVERY_SECONDS = 60;

  private final ScheduledExecutorService timer = Executors.newSingleThreadScheduledExecutor();
  private final String address;
  private final BooleanSupplier reload;
  // The start page names the built files, so it changes with every new build.
  private byte[] current;

  /** reload returns false when the screen is busy; it is then asked again later. */
  Updates(String address, BooleanSupplier reload) {
    this.address = address;
    this.reload = reload;
  }

  void start() {
    timer.scheduleWithFixedDelay(this::check, 0, EVERY_SECONDS, TimeUnit.SECONDS);
  }

  void stop() {
    timer.shutdownNow();
  }

  private void check() {
    try {
      byte[] latest = read();
      if (current == null) {
        current = latest;
      } else if (!Arrays.equals(current, latest) && reload.getAsBoolean()) {
        current = latest;
        Log.i("CareSign", "New version of the web app: reloaded");
      }
    } catch (IOException offline) {
      Log.i("CareSign", "Could not check for a new version: " + offline.getMessage());
    }
  }

  private byte[] read() throws IOException {
    HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
    connection.setConnectTimeout(10000);
    connection.setReadTimeout(10000);
    connection.setUseCaches(false);
    try {
      if (connection.getResponseCode() != 200) {
        throw new IOException("answer " + connection.getResponseCode());
      }
      try (InputStream in = connection.getInputStream()) {
        ByteArrayOutputStream page = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        for (int n; (n = in.read(buffer)) > 0; ) page.write(buffer, 0, n);
        return page.toByteArray();
      }
    } finally {
      connection.disconnect();
    }
  }
}
