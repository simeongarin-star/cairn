package io.github.simeongarinstar.cairn;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Les widgets de l'écran d'accueil. Ils affichent ce que l'appli a noté la dernière fois qu'elle était ouverte :
 * ils ne vont jamais sur internet, ne lisent pas la position, et rien ne quitte le téléphone.
 */
public abstract class Widget extends AppWidgetProvider {
  public static final class Demarrer extends Widget { }
  public static final class Semaine extends Widget { }
  public static final class Seance extends Widget { }
  public static final class Rang extends Widget { }
  public static final class Detente extends Widget { }
  public static final class Peche extends Widget { }
  private static final Class<?>[] TOUS = { Demarrer.class, Semaine.class, Seance.class, Rang.class, Detente.class, Peche.class };
  private static final int[] TOUCHES = { R.id.t0, R.id.t1, R.id.t2, R.id.t3 };
  private static final long METEO_VIEILLE = 3 * 3600_000L;

  @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) dessiner(c, m, id, getClass().getSimpleName()); }
  @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { dessiner(c, m, id, getClass().getSimpleName()); }
  @Override public void onDeleted(Context c, int[] ids) {
    SharedPreferences.Editor e = notes(c).edit();
    for (int id : ids) e.remove("style" + id);
    e.apply();
  }

  static SharedPreferences notes(Context c) { return c.getSharedPreferences("widgets", Context.MODE_PRIVATE); }
  /** Garde ce que l'appli envoie, si c'est lisible et pas trop gros. Renvoie true si quelque chose a changé. */
  static boolean garder(Context c, String cle, String json) {
    if (json == null || json.length() > 20000) return false;
    try { new JSONObject(json); } catch (JSONException e) { return false; }
    if ("meteo".equals(cle)) notes(c).edit().putLong("meteoLe", System.currentTimeMillis()).apply();
    if (json.equals(notes(c).getString(cle, null))) return false;
    notes(c).edit().putString(cle, json).apply();
    return true;
  }
  static JSONObject lire(Context c, String cle) {
    try { return new JSONObject(notes(c).getString(cle, "{}")); } catch (JSONException e) { return new JSONObject(); }
  }
  private static int[] poses(Context c, Class<?> x) { return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, x)); }
  static void toutRedessiner(Context c) {
    for (Class<?> x : TOUS) for (int id : poses(c, x)) dessiner(c, AppWidgetManager.getInstance(c), id, x.getSimpleName());
  }
  /** La météo n'est demandée que si le widget Pêche est posé. */
  static boolean meteoARefaire(Context c) { return poses(c, Peche.class).length > 0 && Math.abs(System.currentTimeMillis() - notes(c).getLong("meteoLe", 0)) > METEO_VIEILLE; }
  static boolean proposer(Context c, String nom) {
    AppWidgetManager m = AppWidgetManager.getInstance(c);
    for (Class<?> x : TOUS) if (x.getSimpleName().equals(nom)) return m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(new ComponentName(c, x), null, null);
    return false;
  }

  static void dessiner(Context c, AppWidgetManager m, int id, String nom) {
    float dp = c.getResources().getDisplayMetrics().density;
    Bundle o = m.getAppWidgetOptions(id);
    float l = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT); // téléphone debout
    if (l < 40 || h < 40) {
      AppWidgetProviderInfo i = m.getAppWidgetInfo(id);
      if (i == null) return;
      l = i.minWidth / dp; h = i.minHeight / dp;
    }
    int style = notes(c).getInt("style" + id, Dessin.AUTO);
    JSONObject d = lire(c, "widgets"), meteo = lire(c, "meteo");
    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
    // Clair et sombre sont dessinés d'avance : Android montre le bon tout seul quand le thème change.
    Dessin jour = new Dessin(c, nom, l, h, style == Dessin.AUTO ? Dessin.CLAIR : style, d, meteo);
    Bitmap image = jour.image();
    v.setImageViewBitmap(R.id.jour, image);
    v.setImageViewBitmap(R.id.nuit, style == Dessin.AUTO ? new Dessin(c, nom, l, h, Dessin.SOMBRE, d, meteo).image() : image);
    v.setContentDescription(R.id.cadre, jour.phrase);
    v.setOnClickPendingIntent(R.id.cadre, vers(c, jour.route));
    v.setViewVisibility(R.id.touches, jour.routes == null ? View.GONE : View.VISIBLE);
    if (jour.routes != null) for (int i = 0; i < 4; i++) {
      v.setOnClickPendingIntent(TOUCHES[i], vers(c, jour.routes[i]));
      v.setContentDescription(TOUCHES[i], jour.noms[i]);
    }
    m.updateAppWidget(id, v);
  }
  private static PendingIntent vers(Context c, String route) {
    Intent i = new Intent(c, Ecran.class).setAction("widget " + route).putExtra("route", route).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }
}
