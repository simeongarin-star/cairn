package io.github.simeongarinstar.cairn;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.Intent;
import android.os.Bundle;
import android.widget.Button;
import android.widget.LinearLayout;

/** Le choix du style d'un widget : clair ou sombre comme le téléphone, transparent, ou aux couleurs du fond d'écran. */
public final class Style extends Activity {
  @Override protected void onCreate(Bundle memoire) {
    super.onCreate(memoire);
    int id = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
    Intent retour = new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
    setResult(RESULT_CANCELED, retour);
    AppWidgetManager m = AppWidgetManager.getInstance(this);
    AppWidgetProviderInfo info = m.getAppWidgetInfo(id);
    if (info == null || !info.provider.getPackageName().equals(getPackageName())) { finish(); return; } // seulement nos widgets
    setTitle("Style du widget");
    int e = Math.round(16 * getResources().getDisplayMetrics().density);
    LinearLayout l = new LinearLayout(this);
    l.setOrientation(LinearLayout.VERTICAL);
    l.setPadding(e, e / 2, e, e);
    String[] noms = { "Comme le téléphone (clair ou sombre)", "Transparent", "Couleurs du fond d’écran" };
    int[] styles = { Dessin.AUTO, Dessin.TRANSPARENT, Dessin.TEINTE };
    for (int i = 0; i < noms.length; i++) {
      int style = styles[i];
      Button b = new Button(this);
      b.setText(noms[i]);
      b.setAllCaps(false);
      b.setOnClickListener(x -> {
        Widget.notes(this).edit().putInt("style" + id, style).apply();
        Widget.dessiner(this, m, id, info.provider.getClassName().replaceAll(".*\\$", ""));
        setResult(RESULT_OK, retour);
        finish();
      });
      l.addView(b, new LinearLayout.LayoutParams(-1, -2));
    }
    setContentView(l);
  }
}
