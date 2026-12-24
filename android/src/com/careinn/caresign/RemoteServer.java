package com.careinn.caresign;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Serves the doctor's page to phones on the same network. Every address carries a
 * code, shown only on the sign, so that others on the network cannot press the buttons.
 */
class RemoteServer {
  interface Sign {
    String state();
    void action(String name);
  }

  private static final int FIRST_PORT = 8080;
  private static final int PORTS = 10;

  private final String path;
  private final byte[] page;
  private final Sign sign;
  private final ExecutorService clients = Executors.newFixedThreadPool(4);
  private ServerSocket server;

  RemoteServer(String code, byte[] page, Sign sign) {
    this.path = "/" + code;
    this.page = page;
    this.sign = sign;
  }

  void start() throws IOException {
    for (int port = FIRST_PORT; server == null; port++) {
      try {
        server = new ServerSocket(port);
      } catch (IOException taken) {
        if (port == FIRST_PORT + PORTS - 1) throw taken;
      }
    }
    new Thread(() -> {
      while (!server.isClosed()) {
        try {
          Socket client = server.accept();
          clients.execute(() -> answer(client));
        } catch (IOException closed) {
          return;
        }
      }
    }, "doctor-page").start();
  }

  void stop() {
    clients.shutdownNow();
    try {
      if (server != null) server.close();
    } catch (IOException ignored) {
      // Closing on the way out: there is nothing left to do.
    }
  }

  /** The address to show on the sign, or "" without a network. */
  String url() {
    if (server == null) return "";
    try {
      for (NetworkInterface net : Collections.list(NetworkInterface.getNetworkInterfaces())) {
        String name = net.getName();
        if (!net.isUp() || !(name.startsWith("wlan") || name.startsWith("eth"))) continue;
        for (InetAddress address : Collections.list(net.getInetAddresses())) {
          if (address instanceof Inet4Address) {
            return "http://" + address.getHostAddress() + ":" + server.getLocalPort() + path;
          }
        }
      }
    } catch (IOException noNetwork) {
      return "";
    }
    return "";
  }

  private void answer(Socket client) {
    try (Socket socket = client) {
      socket.setSoTimeout(5000);
      BufferedReader in = new BufferedReader(
          new InputStreamReader(socket.getInputStream(), StandardCharsets.US_ASCII));
      String line = in.readLine();
      if (line == null) return;
      String[] request = line.split(" ");
      if (request.length < 2) return;
      // Read past the headers, so that closing does not reset the connection.
      for (int i = 0; i < 50; i++) {
        String header = in.readLine();
        if (header == null || header.isEmpty()) break;
      }

      String method = request[0];
      String target = request[1];
      OutputStream out = socket.getOutputStream();
      if (method.equals("GET") && (target.equals(path) || target.equals(path + "/"))) {
        send(out, "200 OK", "text/html; charset=utf-8", page);
      } else if (method.equals("GET") && target.equals(path + "/state")) {
        send(out, "200 OK", "application/json", sign.state().getBytes(StandardCharsets.UTF_8));
      } else if (method.equals("POST") && target.matches(path + "/do/(call|enter|finish)")) {
        sign.action(target.substring(target.lastIndexOf('/') + 1));
        send(out, "200 OK", "application/json", "{}".getBytes(StandardCharsets.UTF_8));
      } else {
        send(out, "404 Not Found", "text/plain",
            "Check the address shown on the sign.".getBytes(StandardCharsets.UTF_8));
      }
    } catch (IOException dropped) {
      // The phone went away; it asks again.
    }
  }

  private static void send(OutputStream out, String status, String type, byte[] body)
      throws IOException {
    String head = "HTTP/1.1 " + status + "\r\nContent-Type: " + type
        + "\r\nContent-Length: " + body.length
        + "\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n";
    out.write(head.getBytes(StandardCharsets.US_ASCII));
    out.write(body);
    out.flush();
  }
}
