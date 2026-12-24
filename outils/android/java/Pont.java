package io.github.simeongarinstar.cairn;

import android.graphics.Color;
import android.speech.tts.TextToSpeech;
import android.webkit.JavascriptInterface;
import java.util.Locale;

/**
 * Ce que la page peut demander au téléphone, et rien de plus. Voir app/js/plateforme/android.js.
 * La fenêtre n'ouvre que les pages de Cairn, qui interdisent tout script venu d'ailleurs.
 */
final class Pont {
  private final Ecran ecran;
  private TextToSpeech voix;
  private boolean voixPrete;
  private String enAttente;

  Pont(Ecran e) { ecran = e; }

  @JavascriptInterface public void enregistrer(String nom, String texte, String type) {
    String propre = nom.replaceAll("[^A-Za-z0-9._-]", "-");
    ecran.runOnUiThread(() -> ecran.enregistrer(propre, texte, type));
  }
  @JavascriptInterface public void partager(String texte) { ecran.runOnUiThread(() -> ecran.partager(texte)); }
  @JavascriptInterface public void garderAllume(boolean oui) { ecran.runOnUiThread(() -> ecran.garderAllume(oui)); }
  @JavascriptInterface public void colorer(String haut, String bas) {
    if (!estCouleur(haut) || !estCouleur(bas)) return;
    ecran.runOnUiThread(() -> ecran.colorer(Color.parseColor(haut), Color.parseColor(bas)));
  }
  @JavascriptInterface public void dire(String texte) {
    ecran.runOnUiThread(() -> {
      if (voix == null) {
        enAttente = texte;
        voix = new TextToSpeech(ecran, etat -> {
          if (etat != TextToSpeech.SUCCESS) return;
          voix.setLanguage(Locale.FRANCE);
          voixPrete = true;
          if (enAttente != null) voix.speak(enAttente, TextToSpeech.QUEUE_FLUSH, null, "cairn");
        });
      } else if (voixPrete) voix.speak(texte, TextToSpeech.QUEUE_FLUSH, null, "cairn");
      else enAttente = texte;
    });
  }
  @JavascriptInterface public void seTaire() {
    ecran.runOnUiThread(() -> { enAttente = null; if (voixPrete) voix.stop(); });
  }
  private static boolean estCouleur(String c) { return c != null && c.matches("#[0-9a-fA-F]{6}"); }
  void fermer() { if (voix != null) voix.shutdown(); }
}
