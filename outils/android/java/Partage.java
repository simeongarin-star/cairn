package io.github.simeongarinstar.cairn;

import android.content.ClipData;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.nio.file.Files;

/**
 * Prête une image, et une seule, à l'appli que la personne a choisie dans le menu de partage.
 * Prête aussi un fichier vide à l'appareil photo, pour qu'il y range la photo demandée.
 * Fermé aux autres (exported=false) : Android ouvre l'accès à ce fichier-là, pour cette appli-là.
 */
public final class Partage extends ContentProvider {
  static final int MAX = 8_000_000;
  private static final String NOM = "[A-Za-z0-9-]{1,60}\\.jpg";

  /** Un vrai JPEG, ni vide ni énorme. */
  static boolean estImage(byte[] o) {
    return o != null && o.length > 3 && o.length <= MAX && (o[0] & 0xFF) == 0xFF && (o[1] & 0xFF) == 0xD8 && (o[2] & 0xFF) == 0xFF;
  }
  private static File dossier(Context c) { return new File(c.getCacheDir(), "partage"); }

  static Intent preparer(Context c, String nom, byte[] image) throws IOException {
    if (!nom.matches(NOM) || !estImage(image)) throw new IOException("image refusée");
    File d = dossier(c);
    d.mkdirs();
    File[] vieilles = d.listFiles();
    if (vieilles != null) for (File f : vieilles) f.delete(); // on ne garde que la dernière
    Files.write(new File(d, nom).toPath(), image);
    Uri u = new Uri.Builder().scheme("content").authority(c.getPackageName() + ".partage").appendPath(nom).build();
    Intent i = new Intent(Intent.ACTION_SEND).setType("image/jpeg").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    i.setClipData(ClipData.newRawUri(null, u));
    return Intent.createChooser(i, null);
  }

  // La photo prise pour l'appli : adresse à deux morceaux, « photo/nom.jpg ». Une seule à la fois, jamais dans la galerie de Cairn.
  private static File dossierPhoto(Context c) { return new File(c.getCacheDir(), "photo"); }
  static void oublierPhoto(Context c) {
    File[] vieilles = dossierPhoto(c).listFiles();
    if (vieilles != null) for (File f : vieilles) f.delete();
  }
  /** Le fichier vide où l'appareil photo écrira. */
  static Uri preparerPhoto(Context c) throws IOException {
    oublierPhoto(c);
    dossierPhoto(c).mkdirs();
    String nom = "photo-" + System.currentTimeMillis() + ".jpg";
    Files.write(new File(dossierPhoto(c), nom).toPath(), new byte[0]);
    return new Uri.Builder().scheme("content").authority(c.getPackageName() + ".partage").appendPath("photo").appendPath(nom).build();
  }
  static boolean photoPrise(Context c, Uri u) { return new File(dossierPhoto(c), u.getLastPathSegment()).length() > 0; }

  private static boolean estPhoto(Uri u) { return u.getPathSegments().size() == 2 && "photo".equals(u.getPathSegments().get(0)); }
  private File trouver(Uri u) throws FileNotFoundException {
    String nom = u.getPathSegments().size() == 1 || estPhoto(u) ? u.getLastPathSegment() : null;
    File f = nom != null && nom.matches(NOM) ? new File(estPhoto(u) ? dossierPhoto(getContext()) : dossier(getContext()), nom) : null;
    if (f == null || !f.isFile()) throw new FileNotFoundException();
    return f;
  }
  @Override public boolean onCreate() { return true; }
  @Override public String getType(Uri u) { return "image/jpeg"; }
  @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
    if (!"r".equals(mode) && !estPhoto(u)) throw new FileNotFoundException(); // on n'écrit que dans la photo demandée
    return ParcelFileDescriptor.open(trouver(u), "r".equals(mode) ? ParcelFileDescriptor.MODE_READ_ONLY : ParcelFileDescriptor.parseMode(mode));
  }
  /** Les applis demandent le nom et la taille avant de lire. */
  @Override public Cursor query(Uri u, String[] colonnes, String s, String[] a, String t) {
    try {
      File f = trouver(u);
      String[] voulues = colonnes == null ? new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE } : colonnes;
      Object[] ligne = new Object[voulues.length];
      for (int n = 0; n < voulues.length; n++) ligne[n] = OpenableColumns.DISPLAY_NAME.equals(voulues[n]) ? f.getName() : OpenableColumns.SIZE.equals(voulues[n]) ? (Object) f.length() : null;
      MatrixCursor c = new MatrixCursor(voulues, 1);
      c.addRow(ligne);
      return c;
    } catch (FileNotFoundException e) { return null; }
  }
  @Override public Uri insert(Uri u, ContentValues v) { return null; }
  @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
  @Override public int delete(Uri u, String s, String[] a) { return 0; }
}
