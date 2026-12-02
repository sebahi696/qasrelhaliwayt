package com.qasralhalaweyat.staff;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Opens the existing staff panel and hands it a small bridge ("QasrNative") so it can turn on background ringing. */
public class MainActivity extends Activity {
    static final String PANEL = "https://qasralhalaweyat.com/app/admin";
    private WebView web;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().setStatusBarColor(Color.parseColor("#331016"));
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUserAgentString(s.getUserAgentString() + " QasrStaff/" + BuildConfigInfo.version(this));
        web.addJavascriptInterface(new Bridge(), "QasrNative");
        web.setWebChromeClient(new WebChromeClient());          // alert / confirm / prompt dialogs used by the panel
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl(); String host = u.getHost();
                if ("qasralhalaweyat.com".equals(host) && u.getPath() != null && u.getPath().startsWith("/app")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }   // WhatsApp, calls, maps…
                return true;
            }
        });
        if (saved != null) web.restoreState(saved); else web.loadUrl(PANEL);
        askPermissions();
        if (Store.token(this) != null) RingService.start(this);
    }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

    @Override protected void onResume() {
        super.onResume(); web.onResume();
        // Staff opened the app: stop the alarm for the orders that are waiting (a NEW order rings again).
        if (Store.token(this) != null) RingService.send(this, RingService.ACTION_SILENCE);
        web.evaluateJavascript("try{window.QASR&&QASR.syncOrders&&QASR.syncOrders()}catch(e){}", null);
    }
    @Override protected void onPause() { web.onPause(); super.onPause(); }

    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else moveTaskToBack(true); }

    private void askPermissions() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        if (!pm.isIgnoringBatteryOptimizations(getPackageName()) && !Store.flag(this, "askedBattery")) {
            Store.setFlag(this, "askedBattery");
            new AlertDialog.Builder(this).setTitle("Keep order alarms working")
                    .setMessage("So the phone can ring for new orders while the app is closed, allow Qasr Staff to run in the background (choose “Allow” on the next screen).")
                    .setPositiveButton("Continue", (d, w) -> {
                        try { startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))); } catch (Exception ignored) { }
                    }).setNegativeButton("Later", null).show();
        }
        if (Build.VERSION.SDK_INT >= 34) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (!nm.canUseFullScreenIntent() && !Store.flag(this, "askedFullScreen")) {
                Store.setFlag(this, "askedFullScreen");
                try { startActivity(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + getPackageName()))); } catch (Exception ignored) { }
            }
        }
    }

    /** Called from the staff panel's JavaScript. */
    class Bridge {
        @JavascriptInterface public boolean hasRingToken() { return Store.token(MainActivity.this) != null; }
        @JavascriptInterface public void setRingToken(String t) {
            Store.setToken(MainActivity.this, t);
            runOnUiThread(() -> RingService.start(MainActivity.this));
        }
        @JavascriptInterface public String clearRingToken() {
            String t = Store.token(MainActivity.this); Store.setToken(MainActivity.this, null);
            runOnUiThread(() -> { try { RingService.send(MainActivity.this, RingService.ACTION_STOP); } catch (Exception ignored) { } });
            return t;
        }
        @JavascriptInterface public String deviceName() { return Build.MANUFACTURER + " " + Build.MODEL; }
        @JavascriptInterface public String version() { return BuildConfigInfo.version(MainActivity.this); }
    }
}
