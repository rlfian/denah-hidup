package id.denahhidup.hp;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** Semua komunikasi ke server di rumah. Alamat di luar jaringan lokal ditolak. */
final class Jaringan {
  static SharedPreferences simpan(Context c) { return c.getSharedPreferences("denah", Context.MODE_PRIVATE); }

  static String rapikan(String a) throws IOException {
    a = a.trim().replaceAll("/+$", "");
    if (!a.startsWith("http://") && !a.startsWith("https://")) a = "http://" + a;
    URL u = new URL(a);
    if (!u.getHost().matches("(192\\.168|10\\.\\d{1,3}|172\\.(1[6-9]|2\\d|3[01]))\\.\\d{1,3}\\.\\d{1,3}")) throw new IOException("Pakai alamat jaringan rumah, misalnya 192.168.1.5:4310");
    return u.getPort() < 0 ? a + ":4310" : a;
  }

  static JSONObject panggil(Context c, String jalur, JSONObject badan) throws Exception {
    SharedPreferences s = simpan(c);
    HttpURLConnection k = (HttpURLConnection) new URL(s.getString("alamat", "") + jalur).openConnection();
    try {
      k.setConnectTimeout(5000); k.setReadTimeout(7000); k.setInstanceFollowRedirects(false);
      String t = s.getString("token", null); if (t != null) k.setRequestProperty("Authorization", "Bearer " + t);
      if (badan != null) {
        k.setRequestMethod("POST"); k.setDoOutput(true); k.setRequestProperty("Content-Type", "application/json");
        try (OutputStream o = k.getOutputStream()) { o.write(badan.toString().getBytes(StandardCharsets.UTF_8)); }
      }
      int kode = k.getResponseCode(); InputStream in = kode < 400 ? k.getInputStream() : k.getErrorStream(); ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] q = new byte[4096];
      if (in != null) for (int n; (n = in.read(q)) > 0 && b.size() < 65536; ) b.write(q, 0, n);
      JSONObject j = new JSONObject(b.toString("UTF-8")); if (kode >= 400) throw new IOException(j.optString("galat", "Server menolak (" + kode + ")")); return j;
    } finally { k.disconnect(); }
  }
}
