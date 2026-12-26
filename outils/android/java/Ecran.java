package io.github.simeongarinstar.cairn;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.CookieManager;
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
import java.io.IOException;
import java.io.OutputStream;
import org.json.JSONObject;

/** Le seul écran de l'enveloppe : il affiche Cairn et lui prête la caméra, le GPS et les fichiers. */
public final class Ecran extends Activity {
  private static final int CAMERA = 1, POSITION = 2, CHOISIR = 3, ENREGISTRER = 4, PHOTO = 5;

  private final Fond fond = new Fond();
  private FrameLayout cadre;
  private WebView page;
  private View panne;
  private Pont pont;
  private PermissionRequest demandeCamera;
  private GeolocationPermissions.Callback demandePosition;
  private String originePosition;
  private ValueCallback<Uri[]> demandeFichier;
  private Intent choixFichier;
  private Uri photo;
  private byte[] aEnregistrer;
  private boolean seConnecte;
  private Demenagement etape = Demenagement.NON;
  private String bagages;
  private final Runnable tropLong = this::demenagementRate;

  @Override protected void onCreate(Bundle memoire) {
    super.onCreate(memoire);
    Adresse.choisir(this);
    Partage.oublierPhoto(this);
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
    if (memoire != null && page.restoreState(memoire) != null) return;
    if (aDemenager()) demenager(); else page.loadUrl(adresseDe(getIntent()));
  }

  // ---- Ouvrir le bon écran depuis un widget ----
  /** N'importe quelle appli peut nous envoyer un message : on n'accepte que ces écrans, qui ne font rien tout seuls. */
  private static String route(Intent i) {
    try {
      String r = i == null ? null : i.getStringExtra("route");
      return r != null && r.matches("#/(accueil|sports|planning|profil|stat/detente|peche/meteo|lancer/[a-z]{2,10}|prevue/[A-Za-z0-9-]{1,60})") ? r : null;
    } catch (RuntimeException e) { return null; }
  }
  private static String adresseDe(Intent i) { return Reglages.ADRESSE + (route(i) == null ? "" : route(i)); }
  @Override protected void onNewIntent(Intent i) {
    super.onNewIntent(i);
    String r = route(i);
    if (r == null || etape != Demenagement.NON) return;
    if (panne == null && surCairn()) page.evaluateJavascript("location.hash=" + JSONObject.quote(r), null); else { fermerPanne(); page.loadUrl(Reglages.ADRESSE + r); }
  }

  // ---- Déménagement : une page web ne voit que les données de sa propre adresse. L'APK 1.1 ouvrait l'ancienne,
  // celle-ci en ouvre une autre : au premier lancement, les séances passent de l'une à l'autre, sans quitter le téléphone.
  private enum Demenagement { NON, DEPART, LECTURE, ARRIVEE, POSE }
  private static final String MODULES = "(async()=>{const a=document.baseURI.split(/[?#]/)[0],[m,s]=await Promise.all(['donnees/magasin.js','logique/sauvegarde.js'].map(f=>import(a+'js/'+f)));await m.charger();";
  private static final String SINON = "})().catch(()=>CairnAndroid.demenager('erreur'))";
  private SharedPreferences notes() { return getSharedPreferences("cairn", MODE_PRIVATE); }
  private boolean aDemenager() {
    if (Reglages.ANCIENNE.isEmpty() || notes().getBoolean("demenage", false)) return false;
    try {
      PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0);
      if (p.lastUpdateTime > p.firstInstallTime) return true; // une APK plus vieille était là avant
    } catch (PackageManager.NameNotFoundException e) { /* impossible : c'est nous */ }
    notes().edit().putBoolean("demenage", true).apply();
    return false;
  }
  private void demenager() {
    etape = Demenagement.DEPART;
    montrerTexte("Cairn change d’adresse.\nJe reprends tes séances…");
    cadre.postDelayed(tropLong, 40000);
    page.loadUrl(Reglages.ANCIENNE);
  }
  private void demenagementSuite(String url) {
    if (etape == Demenagement.DEPART && url.startsWith(Reglages.ANCIENNE)) {
      etape = Demenagement.LECTURE;
      page.evaluateJavascript(MODULES + "const e=m.etat;CairnAndroid.demenager(e.profil||e.activites.length||e.mesures.length?JSON.stringify(s.creerSauvegarde(e)):'rien')" + SINON, null);
    } else if (etape == Demenagement.ARRIVEE && chezNous(Uri.parse(url))) {
      etape = Demenagement.POSE;
      page.evaluateJavascript(MODULES + "const r=s.lireSauvegarde(" + JSONObject.quote(bagages) + ");if(r.erreur)throw 0;await m.importer(r.donnees,'fusion');CairnAndroid.demenager('fait')" + SINON, null);
    }
  }
  void bagage(String x) {
    String ici = page.getUrl();
    if (ici == null || x == null) return;
    boolean lu = etape == Demenagement.LECTURE && ici.startsWith(Reglages.ANCIENNE), pose = etape == Demenagement.POSE && surCairn();
    if (!lu && !pose) return;
    if ("erreur".equals(x)) { demenagementRate(); return; }
    if (lu && !"rien".equals(x)) { bagages = x; etape = Demenagement.ARRIVEE; page.loadUrl(Reglages.ADRESSE); return; }
    notes().edit().putBoolean("demenage", true).apply();
    finDuDemenagement();
  }
  // Rien n'est perdu : les séances restent à l'ancienne adresse, et on réessaie à la prochaine ouverture.
  private void demenagementRate() {
    if (etape == Demenagement.NON) return;
    etape = Demenagement.NON;
    cadre.removeCallbacks(tropLong);
    page.stopLoading();
    montrerTexte("Je n’ai pas réussi à reprendre tes séances. Elles sont toujours là : vérifie ta connexion et réessaie.",
      bouton("Réessayer", this::demenager), bouton("Plus tard", this::finDuDemenagement));
  }
  private void finDuDemenagement() {
    etape = Demenagement.NON;
    bagages = null;
    cadre.removeCallbacks(tropLong);
    fermerPanne();
    seConnecte = true; // l'ancienne adresse sort aussi de l'historique
    page.loadUrl("about:blank"); // sinon la même adresse ne se rechargerait pas
    page.loadUrl(Reglages.ADRESSE);
  }

  /** Vrai seulement pour les pages de Cairn : tout le reste s'ouvre dans le navigateur. */
  private static boolean chezNous(Uri u) {
    return memeSite(u) && u.getPath() != null && u.getPath().startsWith(Uri.parse(Reglages.ADRESSE).getPath());
  }
  private static boolean memeSite(Uri u) {
    Uri site = Uri.parse(Reglages.ADRESSE);
    return site.getScheme().equals(u.getScheme()) && site.getAuthority().equals(u.getAuthority());
  }

  /** Les pages de connexion au compte partagé : elles s'ouvrent ici pour que Cairn reçoive la réponse, mais n'ont droit à rien d'autre. */
  private static boolean connexion(Uri u) {
    for (String debut : Reglages.CONNEXION) if (u.toString().startsWith(debut)) return true;
    return false;
  }
  private boolean surCairn() { return page.getUrl() != null && chezNous(Uri.parse(page.getUrl())); }
  /** Tout ce que demande une page passe par ici : la page de connexion ne peut ni partager, ni enregistrer, ni parler. */
  void pourCairn(Runnable action) { runOnUiThread(() -> { if (etape == Demenagement.NON && surCairn()) action.run(); }); }

  private final class Client extends WebViewClient {
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest d) {
      Uri u = d.getUrl();
      if (chezNous(u)) return false;
      if (d.isForMainFrame() && connexion(u)) { seConnecte = true; return false; }
      if (d.isForMainFrame() && ("https".equals(u.getScheme()) || "http".equals(u.getScheme()))) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (ActivityNotFoundException e) { /* aucun navigateur */ }
      }
      return true;
    }
    @Override public void onPageFinished(WebView v, String url) {
      if (etape != Demenagement.NON) { demenagementSuite(url); return; }
      // Une fois connecté, le bouton retour ne doit pas ramener à la page de connexion.
      if (seConnecte && chezNous(Uri.parse(url))) { seConnecte = false; v.clearHistory(); CookieManager.getInstance().flush(); } // et la connexion est gardée tout de suite
    }
    // La première ouverture demande internet. Ensuite, Cairn garde sa propre copie.
    @Override public void onReceivedError(WebView v, WebResourceRequest d, WebResourceError e) {
      if (!d.isForMainFrame()) return;
      if (etape != Demenagement.NON) demenagementRate();
      else if (connexion(d.getUrl()) || (d.getUrl().getPath() + "").contains("/api/")) montrerPanne("La page de connexion ne répond pas. Réessaie plus tard : tes séances marchent sans compte.");
      else montrerPanne("Cairn a besoin d’internet pour sa première ouverture. Ensuite, elle marche aussi sans réseau.");
    }
    // Quelqu'un se fait passer pour le site (faux wifi…) : on n'ouvre jamais, et on ne propose pas de continuer quand même.
    @Override public void onReceivedSslError(WebView v, SslErrorHandler h, SslError e) {
      h.cancel();
      // Seulement si c'est la page elle-même : une appli déjà gardée hors ligne continue de marcher.
      if (e.getUrl() != null && e.getUrl().split("#")[0].equals(Reglages.ADRESSE) || e.getUrl() != null && connexion(Uri.parse(e.getUrl()))) montrerPanne("La connexion à Cairn n’est pas sûre ici. Change de wifi, ou vérifie la date et l’heure du téléphone.");
    }
    @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
      cadre.removeView(v);
      v.destroy();
      ouvrir(null);
      return true;
    }
  }

  private void montrerPanne(String texte) {
    if (panne == null) montrerTexte(texte, bouton("Réessayer", () -> { fermerPanne(); page.loadUrl(Reglages.ADRESSE); }));
  }
  private void fermerPanne() {
    if (panne != null) cadre.removeView(panne);
    panne = null;
    page.setVisibility(View.VISIBLE);
  }
  private Button bouton(String nom, Runnable action) {
    Button b = new Button(this);
    b.setText(nom);
    b.setAllCaps(false);
    b.setTextSize(16);
    b.setTextColor(Color.WHITE);
    b.setStateListAnimator(null);
    float dp = getResources().getDisplayMetrics().density;
    GradientDrawable bleu = new GradientDrawable();
    bleu.setColor(getColor(R.color.bleu));
    bleu.setCornerRadius(16 * dp);
    b.setBackground(new RippleDrawable(ColorStateList.valueOf(0x40FFFFFF), bleu, null));
    b.setOnClickListener(x -> action.run());
    return b;
  }
  /** Un message sans la page : pas de réseau, ou déménagement. */
  private void montrerTexte(String texte, Button... boutons) {
    fermerPanne();
    page.setVisibility(View.GONE);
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
    l.addView(t);
    for (Button b : boutons) {
      LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, e * 2);
      p.topMargin = e / 2;
      l.addView(b, p);
    }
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
      choixFichier = i;
      photo = null;
      boolean image = type.startsWith("image/") && getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY);
      if (image && !permis(Manifest.permission.CAMERA)) { requestPermissions(new String[] { Manifest.permission.CAMERA }, PHOTO); return true; }
      return choisir(image);
    }
  }

  /** Pour une image : la galerie ou l'appareil photo, au choix. Sans l'accord pour la caméra, la galerie seulement. */
  private boolean choisir(boolean appareil) {
    Intent i = choixFichier;
    choixFichier = null;
    if (i == null || demandeFichier == null) return false;
    if (appareil) try {
      photo = Partage.preparerPhoto(this);
      Intent prendre = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, photo).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
      prendre.setClipData(ClipData.newRawUri(null, photo));
      i = Intent.createChooser(i, null).putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { prendre });
    } catch (IOException e) { photo = null; }
    try { startActivityForResult(i, CHOISIR); return true; } catch (ActivityNotFoundException e) { demandeFichier.onReceiveValue(null); demandeFichier = null; return true; }
  }

  @Override public void onRequestPermissionsResult(int code, String[] noms, int[] reponses) {
    boolean oui = false;
    for (int r : reponses) oui |= r == PackageManager.PERMISSION_GRANTED;
    if (code == CAMERA && demandeCamera != null) {
      if (oui) demandeCamera.grant(demandeCamera.getResources()); else demandeCamera.deny();
      demandeCamera = null;
    }
    if (code == PHOTO) choisir(oui);
    if (code == POSITION && demandePosition != null) {
      demandePosition.invoke(originePosition, oui, false);
      demandePosition = null;
    }
  }

  /** Ouvre l'écran d'Android qui demande où ranger le fichier. */
  void enregistrer(String nom, byte[] contenu, String type) {
    aEnregistrer = contenu;
    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, nom);
    try { startActivityForResult(i, ENREGISTRER); } catch (ActivityNotFoundException e) { repondre("erreur"); }
  }
  private void repondre(String etat) {
    aEnregistrer = null;
    prevenir("cairn-fichier", etat);
  }
  /** Prévient la page. Le nom et le détail sont écrits dans ce fichier, jamais reçus d'ailleurs. */
  void prevenir(String evenement, String detail) {
    if (surCairn()) page.evaluateJavascript("dispatchEvent(new CustomEvent('" + evenement + "', { detail: '" + detail + "' }))", null);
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
      if (photo != null) revokeUriPermission(photo, Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
      if (choix == null && resultat == RESULT_OK && photo != null && Partage.photoPrise(this, photo)) choix = new Uri[] { photo };
      photo = null;
      // Seulement ce que l'explorateur de fichiers prête, jamais un chemin interne au téléphone.
      if (choix != null) for (Uri u : choix) if (!"content".equals(u.getScheme())) { choix = null; break; }
      demandeFichier.onReceiveValue(choix);
      demandeFichier = null;
    }
    if (code == ENREGISTRER) {
      if (resultat != RESULT_OK || donnees == null || donnees.getData() == null) { repondre("annule"); return; }
      if (aEnregistrer == null) { repondre("erreur"); return; }
      try (OutputStream s = getContentResolver().openOutputStream(donnees.getData(), "wt")) {
        s.write(aEnregistrer);
        repondre("fait");
      } catch (Exception e) { repondre("erreur"); }
    }
  }

  void appelerSecours() {
    try { startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:112"))); } catch (ActivityNotFoundException e) { /* une tablette sans téléphone */ }
  }
  void partager(String texte) {
    startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, texte), null));
  }
  void partagerImage(String nom, byte[] image) {
    try { startActivity(Partage.preparer(this, nom, image)); prevenir("cairn-fichier", "fait"); } catch (Exception e) { prevenir("cairn-fichier", "erreur"); }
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
  @Override protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); } // on reste connecté
  @Override protected void onSaveInstanceState(Bundle memoire) { super.onSaveInstanceState(memoire); if (etape == Demenagement.NON) page.saveState(memoire); }
  @Override protected void onDestroy() {
    pont.fermer();
    cadre.removeCallbacks(tropLong);
    cadre.removeAllViews();
    page.destroy();
    super.onDestroy();
  }
}
