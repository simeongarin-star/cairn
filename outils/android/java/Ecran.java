package io.github.simeongarinstar.cairn;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Le seul écran de l'enveloppe : il affiche Cairn et lui prête la caméra, le GPS et les fichiers. */
public final class Ecran extends Activity {
  private static final int CAMERA = 1, POSITION = 2, CHOISIR = 3, ENREGISTRER = 4;
  private static final Uri SITE = Uri.parse(Reglages.ADRESSE);

  private final Fond fond = new Fond();
  private FrameLayout cadre;
  private WebView page;
  private View panne;
  private Pont pont;
  private PermissionRequest demandeCamera;
  private GeolocationPermissions.Callback demandePosition;
  private String originePosition;
  private ValueCallback<Uri[]> demandeFichier;
  private String texteAEnregistrer;

  @Override protected void onCreate(Bundle memoire) {
    super.onCreate(memoire);
    cadre = new FrameLayout(this);
    fond.haut = fond.bas = getColor(R.color.fond);
    cadre.setBackground(fond);
    setContentView(cadre);
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      // L'appli s'arrête sous l'heure et au-dessus de la barre du bas ou du clavier.
      cadre.setOnApplyWindowInsetsListener((v, i) -> {
        android.graphics.Insets m = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
        v.setPadding(m.left, m.top, m.right, m.bottom);
        fond.hauteurBas = m.bottom;
        fond.invalidateSelf();
        return WindowInsets.CONSUMED;
      });
    }
    if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::retour);
    pont = new Pont(this);
    ouvrir(memoire);
  }

  private void ouvrir(Bundle memoire) {
    // Pas de porte de debug, sauf dans la version d'essai. (Un Android de développeur la force, un téléphone du commerce non.)
    WebView.setWebContentsDebuggingEnabled(Reglages.ESSAI);
    page = new WebView(this);
    page.setBackgroundColor(Color.TRANSPARENT);
    WebSettings r = page.getSettings();
    r.setJavaScriptEnabled(true);
    r.setDomStorageEnabled(true);
    r.setMediaPlaybackRequiresUserGesture(false);
    r.setAllowFileAccess(false);
    r.setAllowContentAccess(false);
    r.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    page.setWebViewClient(new Client());
    page.setWebChromeClient(new Demandes());
    page.addJavascriptInterface(pont, "CairnAndroid");
    cadre.addView(page, new FrameLayout.LayoutParams(-1, -1));
    if (memoire == null || page.restoreState(memoire) == null) page.loadUrl(Reglages.ADRESSE);
  }

  /** Vrai seulement pour les pages de Cairn : tout le reste s'ouvre dans le navigateur. */
  private static boolean chezNous(Uri u) {
    return memeSite(u) && u.getPath() != null && u.getPath().startsWith(SITE.getPath());
  }
  private static boolean memeSite(Uri u) {
    return SITE.getScheme().equals(u.getScheme()) && SITE.getAuthority().equals(u.getAuthority());
  }

  private final class Client extends WebViewClient {
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest d) {
      Uri u = d.getUrl();
      if (chezNous(u)) return false;
      if (d.isForMainFrame() && ("https".equals(u.getScheme()) || "http".equals(u.getScheme()))) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (ActivityNotFoundException e) { /* aucun navigateur */ }
      }
      return true;
    }
    // La première ouverture demande internet. Ensuite, Cairn garde sa propre copie.
    @Override public void onReceivedError(WebView v, WebResourceRequest d, WebResourceError e) {
      if (d.isForMainFrame()) montrerPanne("Cairn a besoin d’internet pour sa première ouverture. Ensuite, elle marche aussi sans réseau.");
    }
    // Quelqu'un se fait passer pour le site (faux wifi…) : on n'ouvre jamais, et on ne propose pas de continuer quand même.
    @Override public void onReceivedSslError(WebView v, SslErrorHandler h, SslError e) {
      h.cancel();
      // Seulement si c'est la page elle-même : une appli déjà gardée hors ligne continue de marcher.
      if (e.getUrl() != null && e.getUrl().split("#")[0].equals(Reglages.ADRESSE)) montrerPanne("La connexion à Cairn n’est pas sûre ici. Change de wifi, ou vérifie la date et l’heure du téléphone.");
    }
    @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
      cadre.removeView(v);
      v.destroy();
      ouvrir(null);
      return true;
    }
  }

  private void montrerPanne(String texte) {
    page.setVisibility(View.GONE);
    if (panne != null) return;
    colorer(getColor(R.color.fond), getColor(R.color.fond));
    int e = Math.round(24 * getResources().getDisplayMetrics().density);
    LinearLayout l = new LinearLayout(this);
    l.setOrientation(LinearLayout.VERTICAL);
    l.setGravity(Gravity.CENTER);
    l.setPadding(e, e, e, e);
    TextView t = new TextView(this);
    t.setText(texte);
    t.setTextSize(17);
    t.setTextColor(getColor(R.color.encre));
    t.setGravity(Gravity.CENTER);
    t.setPadding(0, 0, 0, e);
    Button b = new Button(this);
    b.setText("Réessayer");
    b.setAllCaps(false);
    b.setOnClickListener(x -> {
      cadre.removeView(panne);
      panne = null;
      page.setVisibility(View.VISIBLE);
      page.loadUrl(Reglages.ADRESSE);
    });
    l.addView(t);
    l.addView(b, new LinearLayout.LayoutParams(-2, -2));
    panne = l;
    cadre.addView(l, new FrameLayout.LayoutParams(-1, -1));
  }

  private boolean permis(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

  private final class Demandes extends WebChromeClient {
    @Override public void onPermissionRequest(PermissionRequest d) {
      boolean camera = d.getResources().length == 1 && PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(d.getResources()[0]);
      if (!camera || !memeSite(d.getOrigin())) { d.deny(); return; }
      if (permis(Manifest.permission.CAMERA)) { d.grant(d.getResources()); return; }
      if (demandeCamera != null) demandeCamera.deny();
      demandeCamera = d;
      requestPermissions(new String[] { Manifest.permission.CAMERA }, CAMERA);
    }
    @Override public void onPermissionRequestCanceled(PermissionRequest d) { if (d == demandeCamera) demandeCamera = null; }

    // L'accord n'est pas mémorisé par la page : c'est celui d'Android qui compte, et il se retire dans les réglages du téléphone.
    @Override public void onGeolocationPermissionsShowPrompt(String origine, GeolocationPermissions.Callback reponse) {
      if (!memeSite(Uri.parse(origine))) { reponse.invoke(origine, false, false); return; }
      if (permis(Manifest.permission.ACCESS_FINE_LOCATION) || permis(Manifest.permission.ACCESS_COARSE_LOCATION)) { reponse.invoke(origine, true, false); return; }
      if (demandePosition != null) demandePosition.invoke(originePosition, false, false);
      demandePosition = reponse;
      originePosition = origine;
      requestPermissions(new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, POSITION);
    }
    @Override public void onGeolocationPermissionsHidePrompt() { demandePosition = null; }

    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> reponse, FileChooserParams p) {
      if (demandeFichier != null) demandeFichier.onReceiveValue(null);
      demandeFichier = reponse;
      String type = "*/*"; // une sauvegarde ou un GPX n'a pas de type fiable sur Android
      if (p.getAcceptTypes().length == 1 && p.getAcceptTypes()[0].matches("(image|video)/[*a-z0-9]+")) type = p.getAcceptTypes()[0];
      Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type)
        .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
      try { startActivityForResult(i, CHOISIR); return true; } catch (ActivityNotFoundException e) { demandeFichier = null; return false; }
    }
  }

  @Override public void onRequestPermissionsResult(int code, String[] noms, int[] reponses) {
    boolean oui = false;
    for (int r : reponses) oui |= r == PackageManager.PERMISSION_GRANTED;
    if (code == CAMERA && demandeCamera != null) {
      if (oui) demandeCamera.grant(demandeCamera.getResources()); else demandeCamera.deny();
      demandeCamera = null;
    }
    if (code == POSITION && demandePosition != null) {
      demandePosition.invoke(originePosition, oui, false);
      demandePosition = null;
    }
  }

  /** Ouvre l'écran d'Android qui demande où ranger le fichier. */
  void enregistrer(String nom, String texte, String type) {
    texteAEnregistrer = texte;
    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, nom);
    try { startActivityForResult(i, ENREGISTRER); } catch (ActivityNotFoundException e) { repondre("erreur"); }
  }
  private void repondre(String etat) {
    texteAEnregistrer = null;
    page.evaluateJavascript("dispatchEvent(new CustomEvent('cairn-fichier', { detail: '" + etat + "' }))", null);
  }

  @Override protected void onActivityResult(int code, int resultat, Intent donnees) {
    if (code == CHOISIR && demandeFichier != null) {
      Uri[] choix = null;
      if (resultat == RESULT_OK && donnees != null) {
        if (donnees.getClipData() != null) {
          choix = new Uri[donnees.getClipData().getItemCount()];
          for (int n = 0; n < choix.length; n++) choix[n] = donnees.getClipData().getItemAt(n).getUri();
        } else if (donnees.getData() != null) choix = new Uri[] { donnees.getData() };
      }
      // Seulement ce que l'explorateur de fichiers prête, jamais un chemin interne au téléphone.
      if (choix != null) for (Uri u : choix) if (!"content".equals(u.getScheme())) { choix = null; break; }
      demandeFichier.onReceiveValue(choix);
      demandeFichier = null;
    }
    if (code == ENREGISTRER) {
      if (resultat != RESULT_OK || donnees == null || donnees.getData() == null) { repondre("annule"); return; }
      if (texteAEnregistrer == null) { repondre("erreur"); return; }
      try (OutputStream s = getContentResolver().openOutputStream(donnees.getData(), "wt")) {
        s.write(texteAEnregistrer.getBytes(StandardCharsets.UTF_8));
        repondre("fait");
      } catch (Exception e) { repondre("erreur"); }
    }
  }

  void partager(String texte) {
    startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, texte), null));
  }
  void garderAllume(boolean oui) {
    if (oui) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  }
  /** Les barres du téléphone prennent la couleur de l'appli, et l'heure reste lisible dessus. */
  void colorer(int haut, int bas) {
    fond.haut = haut;
    fond.bas = bas;
    fond.invalidateSelf();
    boolean clairHaut = Color.luminance(haut) > 0.4, clairBas = Color.luminance(bas) > 0.4;
    if (Build.VERSION.SDK_INT >= 30) {
      int h = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS, b = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
      getWindow().getInsetsController().setSystemBarsAppearance((clairHaut ? h : 0) | (clairBas ? b : 0), h | b);
    } else {
      getWindow().setStatusBarColor(haut);
      getWindow().setNavigationBarColor(bas);
      cadre.setSystemUiVisibility((clairHaut ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : 0) | (clairBas ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0));
    }
  }
  /** Une couleur derrière l'heure, une autre derrière la barre du bas. */
  private static final class Fond extends Drawable {
    private final Paint pinceau = new Paint();
    int haut, bas, hauteurBas;
    @Override public void draw(Canvas c) {
      Rect r = getBounds();
      pinceau.setColor(haut);
      c.drawRect(r, pinceau);
      pinceau.setColor(bas);
      c.drawRect(r.left, r.bottom - hauteurBas, r.right, r.bottom, pinceau);
    }
    @Override public void setAlpha(int a) { }
    @Override public void setColorFilter(ColorFilter f) { }
    @Override public int getOpacity() { return PixelFormat.OPAQUE; }
  }

  private void retour() {
    if (panne == null && page.canGoBack()) page.goBack(); else moveTaskToBack(true);
  }
  @Override public void onBackPressed() { retour(); }
  @Override protected void onSaveInstanceState(Bundle memoire) { super.onSaveInstanceState(memoire); page.saveState(memoire); }
  @Override protected void onDestroy() {
    pont.fermer();
    cadre.removeAllViews();
    page.destroy();
    super.onDestroy();
  }
}
