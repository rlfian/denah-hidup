package id.denahhidup.hp;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.*;
import android.text.InputType;
import android.view.View;
import android.widget.*;
import java.util.*;
import org.json.*;

public class Utama extends Activity {
  private LinearLayout isi; private TextView status, pesan; private final Handler h = new Handler(Looper.getMainLooper()); private boolean jeda;
  private final Runnable detak = new Runnable() { public void run() { if (status != null) status.setText(Pengirim.kabar); h.postDelayed(this, 1000); } };

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); getWindow().getDecorView().setBackgroundColor(Color.rgb(4, 6, 10)); ScrollView s = new ScrollView(this); s.setFitsSystemWindows(true); isi = new LinearLayout(this); isi.setOrientation(LinearLayout.VERTICAL); int p = dp(22); isi.setPadding(p, p, p, p); s.addView(isi); setContentView(s); tampil();
  }
  @Override protected void onResume() { super.onResume(); h.post(detak); }
  @Override protected void onPause() { super.onPause(); h.removeCallbacks(detak); }

  private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
  private TextView teks(String t, int uk, int w) { TextView v = new TextView(this); v.setText(t); v.setTextSize(uk); v.setTextColor(w); v.setPadding(0, dp(6), 0, dp(6)); isi.addView(v); return v; }
  private Button tombol(String t, View.OnClickListener k) { Button b = new Button(this); b.setText(t); b.setAllCaps(false); b.setTextSize(16); b.setOnClickListener(k); isi.addView(b, -1, dp(54)); return b; }
  private EditText kolom(String petunjuk, int jenis) { EditText e = new EditText(this); e.setHint(petunjuk); e.setInputType(jenis); e.setSingleLine(); e.setTextSize(18); e.setMinHeight(dp(52)); isi.addView(e, -1, -2); return e; }
  private interface Kerja { JSONObject jalan() throws Exception; } private interface Hasil { void siap(JSONObject j) throws Exception; }
  private void latar(Kerja k, Hasil hsl) { new Thread(() -> { try { JSONObject j = k.jalan(); runOnUiThread(() -> { try { if (!isDestroyed()) hsl.siap(j); } catch (Exception e) { pesan.setText(e.getMessage()); } }); } catch (Exception e) { String m = e instanceof java.net.ConnectException || e instanceof java.net.SocketTimeoutException ? "Server tidak terjangkau. Pastikan satu Wi-Fi dan server dijalankan dengan npm run lan." : String.valueOf(e.getMessage()); runOnUiThread(() -> pesan.setText(m)); } }).start(); }

  private void tampil() {
    isi.removeAllViews(); status = null; int terang = Color.rgb(223, 230, 243), redup = Color.rgb(147, 160, 184); SharedPreferences s = Jaringan.simpan(this); teks("Denah Hidup", 26, terang);
    if (s.getString("token", null) == null) {
      teks("HP ini akan mengirim kekuatan sinyal Wi-Fi dan gerak HP ke server di rumahmu. Dari situ ruanganmu diperkirakan dan dicatat selama 7 hari. Kamu bisa menjeda atau berhenti kapan saja.", 16, redup);
      EditText a = kolom("Alamat server, misalnya 192.168.1.5:4310", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI), k = kolom("Kode 6 angka", InputType.TYPE_CLASS_NUMBER); a.setText(s.getString("alamat", ""));
      CheckBox setuju = new CheckBox(this); setuju.setText("Saya setuju ruangan saya dicatat"); setuju.setTextSize(16); setuju.setMinHeight(dp(52)); isi.addView(setuju);
      tombol("Pasangkan", v -> { if (!setuju.isChecked()) { pesan.setText("Centang persetujuan dulu."); return; } pesan.setText("Menghubungkan…"); String al = a.getText().toString(), kd = k.getText().toString(); latar(() -> { s.edit().putString("alamat", Jaringan.rapikan(al)).commit(); return Jaringan.panggil(this, "/api/pasang", new JSONObject().put("kode", kd)); }, j -> { s.edit().putString("token", j.getString("token")).putString("nama", j.getString("nama")).putBoolean("acuan", j.optBoolean("acuan")).apply(); tampil(); }); });
      pesan = teks("", 15, Color.rgb(255, 157, 138)); return;
    }
    teks(s.getString("nama", ""), 18, redup); status = teks(Pengirim.kabar, 17, Color.rgb(143, 214, 148)); boolean acuan = s.getBoolean("acuan", false);
    tombol("Mulai mengirim", v -> mulai()); tombol("Berhenti", v -> stopService(new Intent(this, Pengirim.class)));
    Button j = tombol(jeda ? "Lanjutkan pelacakan" : "Jeda pelacakan", v -> latar(() -> Jaringan.panggil(this, "/api/jeda-saya", new JSONObject().put("jeda", !jeda)), q -> { jeda = q.getBoolean("jeda"); ((Button) v).setText(jeda ? "Lanjutkan pelacakan" : "Jeda pelacakan"); }));
    teks(acuan ? "Titik acuan" : "Rekam ruangan", 20, terang); teks(acuan ? "Letakkan HP di tempat tetapnya, lalu rekam sekali." : "Pilih ruangan, tekan rekam, lalu berjalan pelan mengelilinginya 90 detik. Ulangi tiap ruangan minimal 2 kali.", 15, redup);
    Spinner r = new Spinner(this); List<String> id = new ArrayList<>(); r.setMinimumHeight(dp(52)); isi.addView(r);
    tombol("Rekam 90 detik", v -> { if (!Pengirim.jalan) { pesan.setText("Tekan Mulai mengirim dulu."); return; } if (!acuan && id.isEmpty()) { pesan.setText("Daftar ruangan belum termuat."); return; } String pilih = acuan ? "_acuan" : id.get(r.getSelectedItemPosition()); latar(() -> Jaringan.panggil(this, "/api/kalibrasi", new JSONObject().put("ruangan", pilih).put("detik", 90)), q -> pesan.setText("Merekam. Biarkan layar menyala sampai selesai.")); });
    tombol("Lepas HP ini dari server", v -> { stopService(new Intent(this, Pengirim.class)); s.edit().remove("token").apply(); tampil(); }); pesan = teks("", 15, Color.rgb(255, 157, 138));
    latar(() -> Jaringan.panggil(this, "/api/ruangan", null), q -> { jeda = q.optBoolean("jeda"); j.setText(jeda ? "Lanjutkan pelacakan" : "Jeda pelacakan"); JSONArray a = q.getJSONArray("ruangan"); List<String> nama = new ArrayList<>(); if (acuan) nama.add("Posisi tetap HP ini"); else for (int i = 0; i < a.length(); i++) { id.add(a.getJSONObject(i).getString("id")); nama.add(a.getJSONObject(i).getString("nama")); } r.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, nama)); });
  }

  private void mulai() {
    if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) { List<String> p = new ArrayList<>(Arrays.asList(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)); if (Build.VERSION.SDK_INT >= 33) p.add(Manifest.permission.POST_NOTIFICATIONS); requestPermissions(p.toArray(new String[0]), 1); return; }
    startForegroundService(new Intent(this, Pengirim.class)); pesan.setText("");
  }
  @Override public void onRequestPermissionsResult(int k, String[] p, int[] h) { if (h.length > 0 && h[0] == PackageManager.PERMISSION_GRANTED) mulai(); else pesan.setText("Android mewajibkan izin lokasi akurat untuk membaca sinyal Wi-Fi."); }
}
