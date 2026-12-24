package com.careinn.caresign;

import android.util.Log;
import com.example.elcapi.jnielc;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/** The panel's coloured light strip. Brightness is 0 to 15 for red, green and blue. */
class Light {
  private static final int RED = 0xa1;
  private static final int GREEN = 0xa2;
  private static final int BLUE = 0xa3;
  private static final long BLINK_MS = 350;

  // One thread, so that two colours are never written at once.
  private final ExecutorService worker = Executors.newSingleThreadExecutor();
  // A newer request stops an older blink.
  private final AtomicInteger latest = new AtomicInteger();

  void set(int red, int green, int blue) {
    latest.incrementAndGet();
    worker.execute(() -> write(red, green, blue));
  }

  /** Blinks, then stays on in the same colour. */
  void blink(int red, int green, int blue, int times) {
    int request = latest.incrementAndGet();
    worker.execute(() -> {
      for (int i = 0; i < Math.min(times, 10) && request == latest.get(); i++) {
        write(red, green, blue);
        pause();
        write(0, 0, 0);
        pause();
      }
      if (request == latest.get()) write(red, green, blue);
    });
  }

  private static void write(int red, int green, int blue) {
    // The web app also sends 0 to 255.
    int divisor = Math.max(red, Math.max(green, blue)) > 15 ? 17 : 1;
    try {
      jnielc.seekstart();
      jnielc.ledseek(RED, level(red / divisor));
      jnielc.ledseek(GREEN, level(green / divisor));
      jnielc.ledseek(BLUE, level(blue / divisor));
      jnielc.seekstop();
      Log.i("CareSign", "Light: " + red + "," + green + "," + blue);
    } catch (UnsatisfiedLinkError noStrip) {
      Log.w("CareSign", "This device has no light-strip library", noStrip);
    }
  }

  private static int level(int value) {
    return Math.max(0, Math.min(15, value));
  }

  private static void pause() {
    try {
      Thread.sleep(BLINK_MS);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
  }
}
