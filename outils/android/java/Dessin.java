package io.github.simeongarinstar.cairn;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.DashPathEffect;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.text.TextPaint;
import android.text.TextUtils;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.time.format.TextStyle;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Dessine un widget. Tout est pensé pour une case de 162 de haut (162 ou 342 de large), puis agrandi à la taille du téléphone. */
final class Dessin {
  static final int AUTO = 0, TRANSPARENT = 1, TEINTE = 2, CLAIR = 3, SOMBRE = 4;
  // Transparent veut dire voilé : assez sombre pour que le blanc se lise même sur un fond d'écran blanc.
  private static final int BLANC = 0xFFFFFFFF, BLANC_2 = 0xE0FFFFFF, M = 16;
  private static final String SPORTS = "[{\"id\":\"rando\",\"nom\":\"Randonnée\"},{\"id\":\"muscu\",\"nom\":\"Muscu\"},{\"id\":\"basket\",\"nom\":\"Basket\"},{\"id\":\"peche\",\"nom\":\"Pêche\"}]";

  String phrase = "Cairn", route = "#/accueil";
  String[] routes, noms; // seulement pour les quatre boutons de « Démarrer »

  private final Context c;
  private final Bitmap toile;
  private final Canvas t;
  private final TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG);
  private final float L, H, arrondi;
  private final boolean large, mono, sombre;
  private final int fond, encre, encre2, creux, accent;
  private final JSONObject d;
  private final LocalDate auj = LocalDate.now();

  Dessin(Context c, String nom, float l, float h, int style, JSONObject d, JSONObject meteo) {
    this.c = c;
    this.d = d;
    float dp = c.getResources().getDisplayMetrics().density, pixels = Math.min(dp, (float) Math.sqrt(1_400_000 / (l * h))); // un widget trop lourd serait refusé
    large = l / h >= 1.5f;
    float k = Math.min(1.35f, large ? Math.min(l / 342, h / 162) : Math.min(l, h) / 162);
    L = l / k;
    H = h / k;
    arrondi = (Build.VERSION.SDK_INT >= 31 ? c.getResources().getDimension(android.R.dimen.system_app_widget_background_radius) / dp : 24) / k;
    mono = style == TRANSPARENT || style == TEINTE;
    sombre = style != CLAIR;
    boolean couleurs = style == TEINTE && Build.VERSION.SDK_INT >= 31; // les couleurs du fond d'écran
    accent = mono ? (style == TRANSPARENT ? BLANC : couleurs ? c.getColor(android.R.color.system_accent1_100) : 0xFFBFDDFF) : Couleurs.de("accent", sombre);
    fond = mono ? (style == TRANSPARENT ? 0x940E182C : voile(couleurs ? c.getColor(android.R.color.system_accent1_900) : 0xFF0E2340, 0.8f)) : Couleurs.de("surface", sombre);
    encre = mono ? BLANC : Couleurs.de("encre", sombre);
    encre2 = mono ? BLANC_2 : Couleurs.de("encre-2", sombre);
    creux = mono ? 0x2EFFFFFF : Couleurs.de("surface-2", sombre);
    toile = Bitmap.createBitmap(Math.max(1, Math.round(l * pixels)), Math.max(1, Math.round(h * pixels)), Bitmap.Config.ARGB_8888);
    t = new Canvas(toile);
    t.scale(k * pixels, k * pixels);
    Path coins = new Path();
    coins.addRoundRect(new RectF(0, 0, L, H), arrondi, arrondi, Path.Direction.CW);
    t.clipPath(coins);
    try {
      switch (nom) {
        case "Demarrer": demarrer(); break;
        case "Semaine": semaine(); break;
        case "Seance": seance(); break;
        case "Rang": rang(); break;
        case "Detente": detente(); break;
        default: peche(meteo);
      }
    } catch (RuntimeException e) { vide(nom, "Ouvre Cairn", "pour remplir ce widget"); } // données d'une autre version de l'appli
  }
  Bitmap image() { return toile; }

  // ---- Outils ----
  private static int voile(int couleur, float part) { return Color.argb(Math.round(Color.alpha(couleur) * part), Color.red(couleur), Color.green(couleur), Color.blue(couleur)); }
  private int sport(String id) { return mono ? accent : Couleurs.de("sport-" + id, false); }
  private int ton(String id) { return mono ? accent : Couleurs.de("ton-" + id, sombre); }
  private int rangClair(String r) { // sur le noir, les couleurs des rangs sont éclaircies
    int x = Couleurs.de("rang-" + r.toLowerCase(Locale.ROOT), false);
    if (mono) return accent;
    return !sombre ? x : Color.rgb((Color.red(x) * 6 + 255 * 4) / 10, (Color.green(x) * 6 + 255 * 4) / 10, (Color.blue(x) * 6 + 255 * 4) / 10);
  }
  private Paint plein(int couleur) { p.reset(); p.setAntiAlias(true); p.setSubpixelText(true); p.setLinearText(true); p.setColor(couleur); return p; }
  private Paint trait(int couleur, float epais) { plein(couleur); p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(epais); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND); return p; }
  private void rond(float x, float y, float l, float h, float r, int couleur) { t.drawRoundRect(new RectF(x, y, x + l, y + h), r, r, plein(couleur)); }
  private void fondUni() { t.drawRect(0, 0, L, H, plein(fond)); }
  private void degrade(int haut, int bas) {
    if (mono) { fondUni(); return; }
    plein(haut).setShader(new LinearGradient(0, 0, 0, H, haut, bas, Shader.TileMode.CLAMP));
    t.drawRect(0, 0, L, H, p);
  }
  /** Écrit sur une ligne et renvoie la largeur. sens : 0 à gauche, 1 centré, 2 à droite. y : la ligne de base. */
  private float texte(String s, float x, float y, float taille, int couleur, int gras, int sens, float max) {
    plein(couleur);
    p.setTextSize(taille);
    p.setTypeface(Build.VERSION.SDK_INT >= 28 ? Typeface.create(Typeface.DEFAULT, gras, false) : gras >= 600 ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
    if (taille >= 28) p.setLetterSpacing(-0.02f);
    float l = p.measureText(s);
    if (l > max && l < max * 1.2f) { p.setTextSize(taille * max / l); l = p.measureText(s); } // un peu trop long : plus petit
    String court = l > max + 1 ? TextUtils.ellipsize(s, p, max, TextUtils.TruncateAt.END).toString() : s;
    l = p.measureText(court);
    t.drawText(court, sens == 0 ? x : sens == 1 ? x - l / 2 : x - l, y, p);
    return l;
  }
  private void icone(String nom, float x, float y, float cote, int couleur) {
    int id = c.getResources().getIdentifier("i_" + nom, "drawable", R.class.getPackage().getName());
    if (id == 0) id = c.getResources().getIdentifier("i_" + nom, "drawable", c.getPackageName());
    if (id == 0) id = R.drawable.i_autre;
    Drawable i = c.getDrawable(id).mutate();
    i.setTint(couleur);
    t.save();
    t.translate(x, y);
    t.scale(cote / 96, cote / 96);
    i.setBounds(0, 0, 96, 96);
    i.draw(t);
    t.restore();
  }
  /** Une pierre du logo, posée sur (x, bas). */
  private void pierre(float x, float bas, float l, float h, int couleur, int ombre, boolean retournee) {
    Path f = new Path();
    f.moveTo(58, -2);
    f.cubicTo(58.3f, 3.4f, 55.8f, 11.1f, 46.3f, 14.9f); f.cubicTo(36.7f, 18.8f, 15.3f, 20.7f, 0.7f, 21); f.cubicTo(-13.8f, 21.3f, -31.4f, 19.7f, -41.2f, 16.6f);
    f.cubicTo(-51, 13.4f, -57, 7.3f, -58, 2); f.cubicTo(-58.9f, -3.3f, -56.2f, -11.3f, -46.7f, -15.1f); f.cubicTo(-37.2f, -18.9f, -15.9f, -20.1f, -0.7f, -20.6f);
    f.cubicTo(14.4f, -21, 34.5f, -20.9f, 44.2f, -17.8f); f.cubicTo(54, -14.7f, 57.6f, -7.5f, 58, -2);
    f.close();
    t.save();
    t.translate(x, bas - h / 2);
    t.scale(l / 116 * (retournee ? -1 : 1), h / 42);
    if (ombre != 0) { t.drawPath(f, plein(ombre)); t.translate(-1.5f, -3.5f); t.scale(0.95f, 0.8f); }
    t.drawPath(f, plein(couleur));
    t.restore();
  }
  private void vide(String titre, String gros, String petit) {
    fondUni();
    float x = L / 2, y = H / 2;
    pierre(x, y - 8, 62, 18, creux, 0, false);
    pierre(x + 2, y - 27, 48, 17, creux, 0, true);
    pierre(x - 1, y - 45, 32, 15, creux, 0, false);
    texte(gros, x, y + 20, 15, encre, 600, 1, L - 2 * M);
    texte(petit, x, y + 38, 12, encre2, 400, 1, L - 2 * M);
    phrase = titre + ". " + gros + " " + petit;
  }
  private static String jour(LocalDate j, LocalDate auj, boolean relatif) {
    if (relatif && j.equals(auj)) return "Aujourd’hui";
    if (relatif && j.equals(auj.plusDays(1))) return "Demain";
    String n = j.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.FRANCE);
    return n.substring(0, 1).toUpperCase(Locale.FRANCE) + n.substring(1);
  }
  private static LocalDate date(String x) { try { return LocalDate.parse(x); } catch (DateTimeParseException e) { return LocalDate.MIN; } }

  // ---- Démarrer ----
  private void demarrer() {
    JSONArray s = d.optJSONArray("demarrer");
    if (s == null || s.length() < 4) try { s = new JSONArray(SPORTS); } catch (org.json.JSONException e) { return; }
    if (!large) {
      JSONObject un = s.optJSONObject(0);
      int k = sport(un.optString("id"));
      degrade(eclaircir(k), k);
      t.drawCircle(M + 26, M + 26, 26, plein(mono ? accent : BLANC));
      Path f = new Path();
      f.moveTo(M + 20.5f, M + 16.5f); f.lineTo(M + 20.5f, M + 35.5f); f.lineTo(M + 36, M + 26); f.close();
      int dedans = mono ? 0xFF14233A : k;
      t.drawPath(f, plein(dedans));
      t.drawPath(f, trait(dedans, 3));
      icone(un.optString("id"), L - M - 34, M + 9, 34, voile(BLANC, 0.5f));
      texte("Démarrer", M, H - M - 20, 18, BLANC, 700, 0, L - 2 * M);
      texte(un.optString("nom"), M, H - M - 2, 13, BLANC_2, 500, 0, L - 2 * M);
      route = "#/lancer/" + un.optString("id");
      phrase = "Démarrer : " + un.optString("nom");
      return;
    }
    fondUni();
    routes = new String[4];
    noms = new String[4];
    float g = 10, m = 12, l = (L - 2 * m - g) / 2, h = (H - 2 * m - g) / 2;
    for (int i = 0; i < 4; i++) {
      JSONObject x = s.optJSONObject(i);
      String id = x.optString("id");
      float X = m + (i % 2) * (l + g), Y = m + (i / 2) * (h + g);
      rond(X, Y, l, h, Math.max(10, arrondi - m), mono ? creux : sport(id));
      icone(id, X + 12, Y + h / 2 - 13, 26, mono ? accent : BLANC);
      texte(x.optString("nom"), X + 46, Y + h / 2 + 5.5f, 15.5f, BLANC, 600, 0, l - 54);
      routes[i] = "#/lancer/" + id;
      noms[i] = "Démarrer : " + x.optString("nom");
    }
    phrase = "Démarrer une séance";
    route = "#/sports";
  }
  private static int eclaircir(int x) { return Color.rgb((Color.red(x) * 82 + 255 * 18) / 100, (Color.green(x) * 82 + 255 * 18) / 100, (Color.blue(x) * 82 + 255 * 18) / 100); }

  // ---- Ma semaine : une pierre par jour où tu as bougé ----
  private void semaine() {
    JSONObject s = d.optJSONObject("semaine");
    LocalDate lundi = auj.minusDays(auj.getDayOfWeek().getValue() - 1);
    boolean cette = s != null && date(s.optString("lundi")).equals(lundi); // lundi matin, on repart de zéro sans attendre l'appli
    int but = s == null ? 3 : Math.max(1, Math.min(7, s.optInt("but", 3))), faits = cette ? s.optInt("faits") : 0;
    paysage();
    texte("Ma semaine", M, M + 11, 13, BLANC_2, 600, 0, L - 2 * M);
    float n = texte(String.valueOf(faits), M, M + 47, 38, BLANC, 700, 0, 60);
    texte("/" + but, M + n + 1, M + 47, 24, BLANC_2, 600, 0, 40);
    int pierres = Math.max(but, Math.min(7, faits));
    float haut = Math.min(24, (H - 62) / pierres), base = H - 15, x = large ? L - 74 : L - 58;
    for (int i = 0; i < pierres; i++) {
      float l = 88 * (1 - i * (pierres > 5 ? 0.09f : 0.13f)), dx = new float[] { 0, 3, -3, 2, -2, 2, 0 }[i];
      if (i < faits) pierre(x + dx, base, l, haut + 1.5f, mono ? accent : Couleurs.de("scene-pierre", sombre), mono ? voile(accent, 0.55f) : Couleurs.de("scene-pierre-ombre", sombre), i % 2 == 1);
      else pierre(x + dx, base, l, haut - 1, voile(BLANC, 0.24f), 0, i % 2 == 1);
      base -= haut - 0.5f;
    }
    int serie = s == null ? 0 : s.optInt("serie");
    phrase = "Ma semaine : " + faits + " sur " + but;
    route = "#/planning";
    if (!large) return;
    texte(faits >= but ? "Objectif atteint" : serie > 1 ? serie + " semaines d’affilée" : "jours actifs", M, M + 67, 13, BLANC_2, 500, 0, L - 160);
    JSONArray jours = cette ? s.optJSONArray("jours") : null;
    float pas = Math.min(29, (L - 150) / 7), y = H - M - 13;
    for (int i = 0; i < 7; i++) {
      JSONObject j = jours == null ? null : jours.optJSONObject(i);
      float cx = M + 11 + i * pas;
      boolean ici = i == auj.getDayOfWeek().getValue() - 1, fait = j != null && "fait".equals(j.optString("e"));
      texte("LMMJVSD".substring(i, i + 1), cx, y - 17, 11, ici ? BLANC : voile(BLANC, 0.8f), ici ? 800 : 500, 1, 20);
      t.drawCircle(cx, y, 11, plein(fait ? (mono ? accent : BLANC) : voile(BLANC, 0.2f)));
      if (j != null) icone(j.optString("s"), cx - 7.5f, y - 7.5f, 15, fait ? (mono ? 0xFF14233A : Couleurs.de("scene-lettre", sombre)) : BLANC);
      if (ici && !fait) t.drawCircle(cx, y, 11, trait(BLANC, 1.5f));
    }
  }
  private void paysage() {
    degrade(Couleurs.de("scene-ciel", sombre), Couleurs.de("scene-loin-2", sombre));
    crete(new float[] { 0, .62f, .16f, .5f, .3f, .6f, .47f, .42f, .62f, .56f, .8f, .36f, 1, .55f }, mono ? voile(BLANC, 0.07f) : Couleurs.de("scene-milieu", sombre));
    crete(new float[] { 0, .78f, .2f, .7f, .42f, .8f, .66f, .66f, .85f, .77f, 1, .7f }, mono ? voile(BLANC, 0.07f) : Couleurs.de("scene-colline", sombre));
    Path f = new Path();
    f.moveTo(0, H * 0.9f); f.cubicTo(L * 0.3f, H * 0.82f, L * 0.65f, H * 0.95f, L, H * 0.88f); f.lineTo(L, H); f.lineTo(0, H); f.close();
    t.drawPath(f, plein(mono ? voile(BLANC, 0.08f) : Couleurs.de("scene-pres", sombre)));
  }
  private void crete(float[] xy, int couleur) {
    Path f = new Path();
    f.moveTo(0, H);
    for (int i = 0; i < xy.length; i += 2) f.lineTo(xy[i] * L, xy[i + 1] * H);
    f.lineTo(L, H);
    f.close();
    t.drawPath(f, plein(couleur));
  }

  // ---- Prochaines séances ----
  private void seance() {
    fondUni();
    List<JSONObject> l = new ArrayList<>();
    JSONArray a = d.optJSONArray("prochaines");
    for (int i = 0; a != null && i < a.length(); i++) if (!date(a.optJSONObject(i).optString("date")).isBefore(auj)) l.add(a.optJSONObject(i));
    route = "#/planning";
    LocalDate j = !large && !l.isEmpty() ? date(l.get(0).optString("date")) : auj;
    texte(large ? jour(auj, auj, false) : jour(j, auj, true), M, M + 12, 13, ton("muscu"), 600, 0, 100);
    texte(String.valueOf(j.getDayOfMonth()), M - 1, M + 53, 44, encre, 300, 0, 90);
    phrase = l.isEmpty() ? "Aucune séance prévue" : "Prochaine séance : " + l.get(0).optString("titre") + ", " + quand(l.get(0));
    float x = large ? 122 : 12, larg = L - x - 12, h = large ? (H - 24 - 10) / 2 : 52;
    if (l.isEmpty()) {
      float y = large ? H / 2 - 28 : H - 12 - 52;
      rond(x, y, larg, large ? 56 : 52, 14, creux);
      texte("Rien de prévu", x + 14, y + (large ? 25 : 23), 14, encre, 600, 0, larg - 24);
      texte("Ajoute une séance", x + 14, y + (large ? 43 : 40), 12, encre2, 400, 0, larg - 24);
      return;
    }
    if (!large) route = "#/prevue/" + l.get(0).optString("id");
    for (int i = 0; i < Math.min(large ? 2 : 1, l.size()); i++) {
      JSONObject s = l.get(i);
      float y = large ? 12 + i * (h + 10) : H - 12 - h;
      int k = ton(s.optString("sport"));
      rond(x, y, larg, h, Math.max(12, arrondi - 12), mono ? creux : voile(k, sombre ? 0.2f : 0.13f));
      rond(x + 9, y + 10, 4, h - 20, 2, k);
      texte(s.optString("titre"), x + 22, y + h / 2 - 2, large ? 15 : 13.5f, encre, 600, 0, larg - 32);
      texte(large ? quand(s) : heure(s), x + 22, y + h / 2 + 15, large ? 13 : 12, encre2, 400, 0, larg - 32);
    }
  }
  private static String heure(JSONObject s) {
    String h = s.optString("heure");
    return h.matches("\\d\\d:\\d\\d") ? Integer.parseInt(h.substring(0, 2)) + " h" + (h.endsWith("00") ? "" : " " + h.substring(3)) : "Quand tu veux";
  }
  private String quand(JSONObject s) {
    LocalDate j = date(s.optString("date"));
    String n = ChronoUnit.DAYS.between(auj, j) < 7 ? jour(j, auj, true) : j.getDayOfMonth() + " " + j.getMonth().getDisplayName(TextStyle.FULL, Locale.FRANCE);
    return s.optString("heure").isEmpty() ? n : n + ", " + heure(s);
  }

  // ---- Mon rang ----
  private void rang() {
    JSONObject r = d.optJSONObject("rang");
    if (r == null) { vide("Mon rang", "Ton rang", "Ouvre Cairn une fois"); return; }
    route = "#/profil";
    String lettre = r.optString("rang");
    if (lettre.isEmpty()) { int n = r.optInt("manque", 3); vide("Mon rang", "Ton rang arrive", large ? "Mesure encore " + n + (n > 1 ? " stats" : " stat") + " dans Cairn" : n + (n > 1 ? " stats à mesurer" : " stat à mesurer")); route = "#/profil"; return; }
    fondUni();
    float rayon = large ? Math.min(56, H / 2 - 22) : Math.min(L, H) / 2 - 24, x = large ? M + rayon + 8 : L / 2, y = H / 2;
    RectF cercle = new RectF(x - rayon, y - rayon, x + rayon, y + rayon);
    t.drawOval(cercle, trait(creux, 13));
    t.drawArc(cercle, -90, 360 * (float) Math.max(0.03, Math.min(1, r.optDouble("part", 1))), false, trait(rangClair(lettre), 13));
    texte(lettre, x, y + rayon * 0.38f, rayon * 1.08f, encre, 700, 1, 200);
    phrase = "Rang " + lettre + ", niveau " + r.optInt("niveau");
    if (!large) return;
    JSONArray s = r.optJSONArray("stats");
    if (s == null) return;
    float x0 = x + rayon + 20, pas = (L - x0 - 10) / 3;
    int lignes = (s.length() + 2) / 3;
    for (int i = 0; i < Math.min(6, s.length()); i++) {
      JSONObject un = s.optJSONObject(i);
      String q = un.optString("rang");
      float cx = x0 + pas * (i % 3 + 0.5f), cy = H / 2 + (i / 3 - (lignes - 1) / 2f) * 66 - 6;
      boolean mesuree = !q.isEmpty();
      pierre(cx, cy + 15, 42, 32, !mesuree ? creux : mono ? voile(accent, 0.28f) : Couleurs.de("rang-" + q.toLowerCase(Locale.ROOT), false), 0, i % 2 == 1);
      texte(mesuree ? q : "–", cx, cy + 6, 18, !mesuree ? encre2 : mono ? BLANC : Couleurs.de("sur-rang-" + q.toLowerCase(Locale.ROOT), false), 700, 1, 40);
      texte(un.optString("nom"), cx, cy + 32, 11.5f, encre2, 500, 1, pas - 3);
    }
  }

  // ---- Détente : tes derniers sauts ----
  private void detente() {
    JSONObject x = d.optJSONObject("detente");
    JSONArray v = x == null ? null : x.optJSONArray("points");
    route = "#/stat/detente";
    if (v == null || v.length() == 0) { vide("Ma détente", "Ta détente", large ? "Mesure ton premier saut dans Cairn" : "Mesure ton premier saut"); return; }
    fondUni();
    int n = v.length(), k = ton("basket");
    double dernier = v.optDouble(n - 1), min = dernier, max = dernier;
    for (int i = 0; i < n; i++) { min = Math.min(min, v.optDouble(i)); max = Math.max(max, v.optDouble(i)); }
    String valeur = String.format(Locale.FRANCE, dernier % 1 == 0 ? "%.0f" : "%.1f", dernier);
    texte("Détente", M, M + 12, 13, k, 600, 0, 100);
    float l = texte(valeur, M - 1, M + 49, 38, encre, 700, 0, L - 60);
    texte("cm", M + l + 4, M + 49, 17, encre2, 600, 0, 40);
    phrase = "Détente : " + valeur + " centimètres";
    double gain = x.optDouble("gain", 0);
    float x0 = M, haut = M + 62, bas = H - M, larg = L - 2 * M;
    if (large) {
      if (gain > 0) {
        texte("+" + String.format(Locale.FRANCE, gain % 1 == 0 ? "%.0f" : "%.1f", gain) + " cm", M, H - M - 18, 15, encre, 700, 0, 120);
        texte("depuis " + x.optString("depuis"), M, H - M, 12.5f, encre2, 400, 0, 122);
      } else texte("Continue, ça monte", M, H - M, 12.5f, encre2, 400, 0, 122);
      x0 = 150; haut = M + 26; larg = L - x0 - M;
      String but = x.optString("rangVise");
      if (!but.isEmpty()) {
        float w = texte("Rang " + but + " : " + x.optString("vise"), L - M, M + 12, 12.5f, encre2, 600, 2, 110);
        trait(voile(encre2, 0.6f), 1.6f).setPathEffect(new DashPathEffect(new float[] { 1, 5 }, 0));
        t.drawLine(x0, M + 8, L - M - w - 8, M + 8, p);
      }
    }
    float pas = larg / Math.max(n, 6), b = Math.min(16, pas * 0.62f);
    for (int i = 0; i < n; i++) {
      float part = max - min < 0.1 ? 1 : (float) ((v.optDouble(i) - min) / (max - min)), h = (bas - haut) * (0.3f + 0.7f * part);
      rond(x0 + larg - (n - i) * pas + (pas - b), bas - h, b, h, b / 2, i == n - 1 ? k : voile(k, sombre ? 0.4f : 0.32f));
    }
  }

  // ---- Pêche : les bonnes heures ----
  private void peche(JSONObject meteo) {
    route = "#/peche/meteo";
    LocalDateTime la = LocalDateTime.now();
    JSONArray jours = meteo.optJSONArray("jours");
    JSONObject j = null, creneau = null;
    // Aujourd'hui tant qu'il reste un bon moment, sinon le jour suivant.
    for (int i = 0; jours != null && i < jours.length() && creneau == null; i++) {
      JSONObject un = jours.optJSONObject(i);
      LocalDate q = date(un.optString("date"));
      if (q.isBefore(auj)) continue;
      JSONArray cr = un.optJSONArray("creneaux");
      for (int n = 0; cr != null && n < cr.length() && creneau == null; n++) if (!q.equals(auj) || cr.optJSONObject(n).optInt("a") > la.getHour()) { creneau = cr.optJSONObject(n); j = un; }
    }
    int haut = Couleurs.de("sport-peche", false);
    if (creneau == null) {
      if (jours != null && jours.length() > 0 && !date(jours.optJSONObject(jours.length() - 1).optString("date")).isBefore(auj)) vide("Pêche", "Mauvais temps", "Aucun bon moment en vue"); else vide("Pêche", "Ouvre Cairn", large ? "pour voir les bonnes heures près de toi" : "pour voir les heures");
      return;
    }
    if (sombre) degrade(0xFF0F5468, 0xFF0A2F3D); else degrade(eclaircir(haut), haut);
    LocalDate q = date(j.optString("date"));
    String niveau = creneau.optString("niveau"), horaire = creneau.optInt("de") + " h à " + creneau.optInt("a") + " h";
    texte(q.equals(auj) ? "Pêche" : "Pêche, " + jour(q, auj, true).toLowerCase(Locale.FRANCE), M, M + 12, 13, BLANC_2, 600, 0, L - 2 * M - (large ? 110 : 26));
    texte(niveau, M - 1, M + 46, 32, BLANC, 700, 0, L - 2 * M);
    phrase = "Pêche " + jour(q, auj, true).toLowerCase(Locale.FRANCE) + " : " + niveau + ", de " + horaire;
    if (large) {
      texte(horaire, L - M, M + 13, 16, BLANC, 700, 2, 140);
      if (j.has("eau")) texte("Eau à " + j.optInt("eau") + " °C environ", L - M, M + 32, 12.5f, BLANC_2, 500, 2, 160);
    } else icone("peche", L - M - 24, M - 3, 24, BLANC);
    JSONArray hs = j.optJSONArray("heures");
    int n = hs == null ? 0 : hs.length();
    float bas = H - M - 19, sommet = M + 60, pas = (L - 2 * M) / Math.max(1, n), b = Math.min(15, pas * 0.6f);
    for (int i = 0; i < n; i++) {
      JSONArray un = hs.optJSONArray(i);
      int h = un.optInt(0);
      boolean bon = h >= creneau.optInt("de") && h < creneau.optInt("a"), passe = q.equals(auj) && h < la.getHour();
      float taille = Math.max(b, (bas - sommet) * un.optInt(1) / 95f), x = M + pas * i + (pas - b) / 2;
      rond(x, bas - taille, b, taille, b / 2, bon ? (mono ? accent : BLANC) : voile(BLANC, passe ? 0.18f : 0.4f));
      if (large && i % 2 == 0) texte(h + " h", x + b / 2, H - M, 11.5f, bon ? BLANC : BLANC_2, bon ? 700 : 500, 1, 40);
    }
    if (!large) texte(horaire, M, H - M, 14, BLANC, 600, 0, L - 2 * M);
  }
}
