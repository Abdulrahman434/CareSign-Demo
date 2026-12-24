package com.example.elcapi;

/**
 * The panel maker's light-strip library (libjnielc.so). The package and class name
 * are fixed by the library, so they cannot be changed to ours.
 */
public class jnielc {
  static {
    System.loadLibrary("jnielc");
  }

  public static final native int seekstart();

  public static final native int ledseek(int channel, int value);

  public static final native int seekstop();
}
