package io.github.simeongarinstar.cairn;

import android.graphics.Color;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/**
 * Ce que la page peut demander au téléphone, et rien de plus. Voir app/js/plateforme/android.js.
 * Cairn interdit tout script venu d'ailleurs, et Ecran.pourCairn ignore ce que demande une autre page (celle de connexion).
 */
final class Pont {
  private final Ecran ecran;
  private TextToSpeech voix;
  private boolean voixPrete;
  private String enAttente;

  Pont(Ecran e) { ecran = e; }

  @JavascriptInterface public void enregistrer(String nom, String texte, String type) {
    String propre = nom.replaceAll("[^A-Za-z0-9._-]", "-");
    ecran.pourCairn(() -> ecran.enregistrer(propre, texte.getBytes(StandardCharsets.UTF_8), type));
  }
  @JavascriptInterface public void partager(String texte) { ecran.pourCairn(() -> ecran.partager(texte)); }
  /** L'image d'une séance, en base64 : « partager » ouvre le menu d'Android, « garder » demande où la ranger. */
  @JavascriptInterface public void image(String action, String nom, String base64) {
    ecran.pourCairn(() -> {
      byte[] image = null;
      try { if (base64.length() < Partage.MAX / 3 * 4) image = Base64.decode(base64, Base64.DEFAULT); } catch (RuntimeException e) { /* illisible : refusée juste après */ }
      String propre = nom == null ? "" : nom.replaceAll("[^A-Za-z0-9.-]", "-");
      if (!Partage.estImage(image)) ecran.prevenir("cairn-fichier", "erreur");
      else if ("garder".equals(action)) ecran.enregistrer(propre, image, "image/jpeg");
      else ecran.partagerImage(propre, image);
    });
  }
  /** Ouvre l'appli Téléphone avec le 112 déjà écrit. C'est l'utilisateur qui appuie sur Appeler. Le numéro est ici, la page ne peut pas en choisir un autre. */
  @JavascriptInterface public void appeler() { ecran.pourCairn(() -> ecran.appelerSecours()); }
  /** « Il y a la version N, d'empreinte X. » L'adresse du fichier n'est pas donnée par la page, et rien ne s'installe ici. */
  @JavascriptInterface public void miseAJour(int numero, String empreinte) { ecran.pourCairn(() -> MiseAJour.preparer(ecran, numero, empreinte)); }
  /** Remet à Android l'APK déjà vérifiée. C'est lui qui contrôle la signature et qui demande l'accord. */
  @JavascriptInterface public void installerApk() { ecran.pourCairn(() -> MiseAJour.installer(ecran)); }
  @JavascriptInterface public void garderAllume(boolean oui) { ecran.pourCairn(() -> ecran.garderAllume(oui)); }
  @JavascriptInterface public void colorer(String haut, String bas) {
    if (!estCouleur(haut) || !estCouleur(bas)) return;
    ecran.pourCairn(() -> ecran.colorer(Color.parseColor(haut), Color.parseColor(bas)));
  }
  @JavascriptInterface public void dire(String texte) {
    ecran.pourCairn(() -> {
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
    ecran.pourCairn(() -> { enAttente = null; if (voixPrete) voix.stop(); });
  }
  @JavascriptInterface public void demenager(String donnees) { ecran.runOnUiThread(() -> ecran.bagage(donnees)); } // Ecran vérifie d'où ça vient
  /** Ce qu'affichent les widgets : gardé dans la mémoire privée de l'appli, jamais envoyé. */
  @JavascriptInterface public void widgets(String json) {
    ecran.pourCairn(() -> {
      if (Widget.garder(ecran, "widgets", json)) Widget.toutRedessiner(ecran);
      if (Widget.meteoARefaire(ecran)) ecran.prevenir("cairn-meteo", "");
    });
  }
  @JavascriptInterface public void widgetPeche(String json) { ecran.pourCairn(() -> { if (Widget.garder(ecran, "meteo", json)) Widget.toutRedessiner(ecran); }); }
  /** Android demande lui-même « Ajouter ce widget ? » : rien ne se pose sans un oui. */
  @JavascriptInterface public void poserWidget(String nom) { ecran.pourCairn(() -> ecran.prevenir("cairn-widget", Widget.proposer(ecran, nom) ? "demande" : "impossible")); }
  private static boolean estCouleur(String c) { return c != null && c.matches("#[0-9a-fA-F]{6}"); }
  void fermer() { if (voix != null) voix.shutdown(); }
}
