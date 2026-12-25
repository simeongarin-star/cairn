package io.github.simeongarinstar.cairn;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * Où ouvrir Cairn. L'APK donnée à un ami connaît l'adresse de son serveur et la note ici, dans la mémoire privée de l'appli.
 * Les mises à jour, elles, sont publiques et ne contiennent aucune adresse : elles reprennent celle qui est notée.
 */
final class Adresse {
  private Adresse() { }
  static void choisir(Context c) {
    SharedPreferences notes = c.getSharedPreferences("cairn", Context.MODE_PRIVATE);
    if (!Reglages.PUBLIQUE) {
      if (!Reglages.ADRESSE.equals(notes.getString("adresse", null)))
        notes.edit().putString("adresse", Reglages.ADRESSE).putString("connexion", String.join("\n", Reglages.CONNEXION)).commit();
      return;
    }
    String notee = notes.getString("adresse", null), connexion = notes.getString("connexion", "");
    if (notee == null) return; // installée directement : l'adresse publique
    Reglages.ADRESSE = notee;
    Reglages.CONNEXION = connexion.isEmpty() ? new String[0] : connexion.split("\n");
  }
}
