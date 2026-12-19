package id.denahhidup.hp;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.hardware.*;
import android.net.wifi.*;
import android.os.*;
import org.json.*;

/** Membaca kekuatan Wi-Fi dan gerak HP, lalu mengirimnya ke server rumah. Selalu terlihat lewat notifikasi. */
public class Pengirim extends Service implements SensorEventListener {
  static volatile boolean jalan; static volatile String kabar = "Belum berjalan";
  private HandlerThread utas; private Handler h; private WifiManager wifi; private PowerManager.WakeLock kunci;
  private double jml, jml2; private int n; private long pindaiLalu;

  @Override public IBinder onBind(Intent i) { return null; }

  @Override public int onStartCommand(Intent i, int f, int id) {
    if (i != null && "berhenti".equals(i.getAction())) { stopSelf(); return START_NOT_STICKY; }
    if (jalan) return START_STICKY;
    NotificationManager m = getSystemService(NotificationManager.class); m.createNotificationChannel(new NotificationChannel("kirim", "Pelacakan ruangan", NotificationManager.IMPORTANCE_LOW));
    PendingIntent buka = PendingIntent.getActivity(this, 0, new Intent(this, Utama.class), PendingIntent.FLAG_IMMUTABLE), henti = PendingIntent.getService(this, 1, new Intent(this, Pengirim.class).setAction("berhenti"), PendingIntent.FLAG_IMMUTABLE);
    Notification nt = new Notification.Builder(this, "kirim").setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentTitle("Denah Hidup aktif").setContentText("Perkiraan ruanganmu dikirim ke server rumah.").setContentIntent(buka).setOngoing(true).addAction(new Notification.Action.Builder(null, "Berhenti", henti).build()).build();
    try { if (Build.VERSION.SDK_INT >= 29) startForeground(1, nt, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); else startForeground(1, nt); }
    catch (RuntimeException e) { kabar = "Izin lokasi diperlukan"; stopSelf(); return START_NOT_STICKY; }
    jalan = true; kabar = "Menghubungkan"; wifi = getApplicationContext().getSystemService(WifiManager.class);
    kunci = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "denah:kirim"); kunci.acquire();
    SensorManager s = getSystemService(SensorManager.class); Sensor a = s.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
    utas = new HandlerThread("kirim"); utas.start(); h = new Handler(utas.getLooper()); if (a != null) s.registerListener(this, a, 100000, h); h.post(this::kirim);
    return START_STICKY;
  }

  @Override public void onSensorChanged(SensorEvent e) { double g = Math.sqrt(e.values[0] * e.values[0] + e.values[1] * e.values[1] + e.values[2] * e.values[2]); jml += g; jml2 += g * g; n++; }
  @Override public void onAccuracyChanged(Sensor s, int a) {}

  @SuppressWarnings("deprecation") private void kirim() {
    if (!jalan) return; long jeda = 8000;
    try {
      // Android membatasi 4 pemindaian per 2 menit; di antaranya dipakai hasil terakhir yang masih segar
      if (SystemClock.elapsedRealtime() - pindaiLalu > 31000) { wifi.startScan(); pindaiLalu = SystemClock.elapsedRealtime(); }
      JSONArray d = new JSONArray(); WifiInfo k = wifi.getConnectionInfo(); String kini = k == null ? null : k.getBSSID(); long batas = SystemClock.elapsedRealtime() * 1000 - 45_000_000L;
      if (kini != null && k.getRssi() > -120 && k.getRssi() < 0) d.put(new JSONArray().put(kini).put(k.getRssi()));
      for (ScanResult r : wifi.getScanResults()) if (r.timestamp > batas && !r.BSSID.equals(kini) && d.length() < 60) d.put(new JSONArray().put(r.BSSID).put(r.level));
      double gerak = n > 5 ? Math.sqrt(Math.max(0, jml2 / n - (jml / n) * (jml / n))) : 0; jml = jml2 = 0; n = 0;
      if (d.length() == 0) kabar = "Wi-Fi tidak terbaca. Nyalakan Wi-Fi dan Lokasi.";
      else {
        JSONObject j = Jaringan.panggil(this, "/api/kirim", new JSONObject().put("sinyal", d).put("gerak", gerak)), r = j.optJSONObject("rekam");
        if (r != null) { jeda = 4000; kabar = "Merekam: " + r.optInt("n") + " sampel, sisa " + r.optInt("sisa") + " detik"; }
        else kabar = j.optBoolean("jeda") ? "Pelacakan dijeda" : "Terkirim, " + d.length() + " titik akses";
      }
    } catch (SecurityException e) { kabar = "Izin lokasi diperlukan"; } catch (Exception e) { kabar = "Server tidak terjangkau"; jeda = 20000; }
    h.postDelayed(this::kirim, jeda);
  }

  @Override public void onDestroy() {
    if (jalan) { jalan = false; kabar = "Berhenti"; getSystemService(SensorManager.class).unregisterListener(this); h.removeCallbacksAndMessages(null); utas.quitSafely(); if (kunci.isHeld()) kunci.release(); }
    super.onDestroy();
  }
}
