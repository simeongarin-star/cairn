package io.github.simeongarinstar.cairn;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import java.io.File;
import java.io.FileOutputStream;

/** Seulement dans la version d'essai : dessine chaque widget dans chaque style, pour les vérifier et fabriquer les aperçus. */
public final class Apercus extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) {
    String suffixe = i.getStringExtra("suffixe") == null ? "" : i.getStringExtra("suffixe");
    for (String nom : new String[] { "Demarrer", "Semaine", "Seance", "Rang", "Detente", "Peche" }) for (int style = 1; style <= 4; style++) for (int l : new int[] { 170, 356 }) {
      Bitmap b = new Dessin(c, nom, l, 172, style, Widget.lire(c, "widgets"), Widget.lire(c, "meteo")).image();
      try (FileOutputStream f = new FileOutputStream(new File(c.getExternalFilesDir(null), nom + "-" + style + "-" + l + suffixe + ".png"))) { b.compress(Bitmap.CompressFormat.PNG, 100, f); } catch (java.io.IOException e) { throw new RuntimeException(e); }
    }
  }
}
