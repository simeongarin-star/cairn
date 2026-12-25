package io.github.simeongarinstar.cairn;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.os.Build;
import android.widget.Toast;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.file.Files;
import java.security.MessageDigest;

/**
 * Met à jour l'APK elle-même. La page dit seulement « il y a la version N, d'empreinte X » : l'adresse du fichier est écrite ici.
 * Android refuse de toute façon une APK qui n'est pas signée avec la même clé, ou plus vieille que celle-ci.
 */
final class MiseAJour {
  private static final int MAX = 20_000_000;
  private static boolean occupe;
  private MiseAJour() { }

  private static File fichier(Context c) { return new File(c.getCacheDir(), "mise-a-jour.apk"); }
  private static long numero(PackageInfo p) { return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode; }
  private static long actuel(Context c) throws PackageManager.NameNotFoundException { return numero(c.getPackageManager().getPackageInfo(c.getPackageName(), 0)); }

  /** Télécharge et vérifie, sans rien installer. Prévient la page : a-jour, prete, seule (peut s'installer sans demander) ou erreur. */
  static void preparer(Ecran e, int voulue, String empreinte) {
    if (occupe || voulue <= 0 || empreinte == null || !empreinte.matches("[0-9a-f]{64}")) return;
    occupe = true;
    Context c = e.getApplicationContext();
    new Thread(() -> {
      String etat;
      try {
        if (voulue <= actuel(c)) { fichier(c).delete(); etat = "a-jour"; }
        else {
          if (!empreinte.equals(empreinteDe(fichier(c)))) telecharger(c, empreinte);
          PackageInfo p = c.getPackageManager().getPackageArchiveInfo(fichier(c).getPath(), 0);
          if (p == null || !c.getPackageName().equals(p.packageName) || numero(p) != voulue) throw new IOException("mauvaise APK");
          etat = seule(c) ? "seule" : "prete";
        }
      } catch (Exception x) { fichier(c).delete(); etat = "erreur"; }
      String fin = etat;
      e.pourCairn(() -> e.prevenir("cairn-apk", fin));
      occupe = false;
    }).start();
  }
  private static void telecharger(Context c, String empreinte) throws Exception {
    HttpURLConnection h = (HttpURLConnection) new URL(Reglages.ADRESSE + "apk/Cairn.apk").openConnection();
    h.setInstanceFollowRedirects(false);
    h.setConnectTimeout(15000);
    h.setReadTimeout(30000);
    h.setUseCaches(false);
    try {
      if (h.getResponseCode() != 200) throw new IOException("réponse " + h.getResponseCode());
      try (InputStream l = h.getInputStream(); OutputStream s = Files.newOutputStream(fichier(c).toPath())) {
        byte[] m = new byte[16384];
        int total = 0;
        for (int n; (n = l.read(m)) > 0; ) { total += n; if (total > MAX) throw new IOException("trop gros"); s.write(m, 0, n); }
      }
    } finally { h.disconnect(); }
    if (!empreinte.equals(empreinteDe(fichier(c)))) throw new IOException("empreinte");
  }
  private static String empreinteDe(File f) throws Exception {
    if (!f.isFile() || f.length() > MAX) return "";
    StringBuilder t = new StringBuilder();
    for (byte b : MessageDigest.getInstance("SHA-256").digest(Files.readAllBytes(f.toPath()))) t.append(String.format("%02x", b));
    return t.toString();
  }
  /** Depuis Android 12, une appli autorisée à installer peut se mettre à jour elle-même sans redemander à chaque fois. */
  private static boolean seule(Context c) { return Build.VERSION.SDK_INT >= 31 && c.getPackageManager().canRequestPackageInstalls(); }

  static void installer(Context c) {
    File f = fichier(c);
    if (!f.isFile()) return;
    PackageInstaller i = c.getPackageManager().getPackageInstaller();
    for (PackageInstaller.SessionInfo s : i.getMySessions()) try { i.abandonSession(s.getSessionId()); } catch (RuntimeException e) { /* déjà finie */ }
    PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
    p.setAppPackageName(c.getPackageName());
    p.setSize(f.length());
    if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
    try (PackageInstaller.Session s = i.openSession(i.createSession(p))) {
      try (OutputStream o = s.openWrite("cairn", 0, f.length())) { Files.copy(f.toPath(), o); s.fsync(o); }
      // Android remplit la réponse : elle doit être modifiable, mais elle ne peut arriver que dans « Suite », fermé aux autres applis.
      s.commit(PendingIntent.getBroadcast(c, 0, new Intent(c, Suite.class), PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)).getIntentSender());
    } catch (Exception e) { rate(c); }
  }
  private static void rate(Context c) { Toast.makeText(c, "La mise à jour de Cairn n’a pas marché. Elle sera réessayée.", Toast.LENGTH_LONG).show(); }

  /** Ce qu'Android répond : le plus souvent « demande à la personne », et il fournit lui-même la question. */
  public static final class Suite extends BroadcastReceiver {
    @SuppressWarnings("deprecation")
    @Override public void onReceive(Context c, Intent i) {
      int etat = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
      if (etat == PackageInstaller.STATUS_PENDING_USER_ACTION) {
        Intent question = i.getParcelableExtra(Intent.EXTRA_INTENT);
        if (question != null) try { c.startActivity(question.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (RuntimeException e) { rate(c); }
      } else if (etat != PackageInstaller.STATUS_SUCCESS && etat != PackageInstaller.STATUS_FAILURE_ABORTED) rate(c);
    }
  }
}
