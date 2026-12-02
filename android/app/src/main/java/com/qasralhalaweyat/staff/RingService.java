package com.qasralhalaweyat.staff;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Foreground service that keeps checking for orders waiting to be accepted (every 15 s) and rings like an alarm
 * — looping sound on the alarm channel, vibration and a full-screen alert — until the order is handled or silenced.
 * It keeps running when the app is closed, the screen is off, and after a reboot.
 */
public class RingService extends Service {
    static final String API = "https://qasralhalaweyat.com/api/ring";
    static final String CH_LISTEN = "listen", CH_ALARM = "orders_alarm_v1";
    static final int ID_LISTEN = 1, ID_ALARM = 2;
    static final long EVERY_MS = 15_000;
    static final String ACTION_SILENCE = "silence", ACTION_STOP = "stop";

    private HandlerThread thread; private Handler h;
    private MediaPlayer player; private Vibrator vibrator;
    private PowerManager.WakeLock wake; private WifiManager.WifiLock wifi;
    private final Set<String> ringingFor = new HashSet<>();
    private int failures = 0; private boolean running = false;

    static void start(Context c) {
        Intent i = new Intent(c, RingService.class);
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
    }
    static void send(Context c, String action) {
        Intent i = new Intent(c, RingService.class).setAction(action);
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public void onCreate() {
        super.onCreate();
        NotificationManager nm = getSystemService(NotificationManager.class);
        NotificationChannel listen = new NotificationChannel(CH_LISTEN, "Listening for orders", NotificationManager.IMPORTANCE_MIN);
        listen.setShowBadge(false); nm.createNotificationChannel(listen);
        NotificationChannel alarm = new NotificationChannel(CH_ALARM, "New orders (alarm)", NotificationManager.IMPORTANCE_HIGH);
        alarm.setSound(null, null); alarm.enableVibration(false);           // we play our own looping alarm + vibration
        alarm.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); alarm.setBypassDnd(true);
        nm.createNotificationChannel(alarm);
        vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        goForeground("Waiting for new orders…");
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "qasr:listen"); wake.setReferenceCounted(false); wake.acquire();
        WifiManager wm = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
        if (wm != null) { wifi = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "qasr:wifi"); wifi.setReferenceCounted(false); wifi.acquire(); }
        thread = new HandlerThread("qasr-poll"); thread.start(); h = new Handler(thread.getLooper());
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        goForeground(null);
        String a = intent != null ? intent.getAction() : null;
        if (ACTION_STOP.equals(a) || Store.token(this) == null) { stopEverything(); return START_NOT_STICKY; }
        if (ACTION_SILENCE.equals(a)) {
            Set<String> s = Store.silenced(this); s.addAll(ringingFor); Store.setSilenced(this, s);
            stopAlarm();
        }
        if (!running) { running = true; h.post(poll); } else { h.removeCallbacks(poll); h.post(poll); }
        return START_STICKY;
    }

    private final Runnable poll = new Runnable() {
        @Override public void run() {
            try {
                String token = Store.token(RingService.this);
                if (token == null) { stopEverything(); return; }
                JSONObject j = get(token);
                JSONArray p = j.getJSONArray("pending");
                Set<String> ids = new HashSet<>(); JSONObject first = null;
                for (int i = 0; i < p.length(); i++) { JSONObject o = p.getJSONObject(i); ids.add(o.getString("id")); if (first == null) first = o; }
                Set<String> silenced = Store.silenced(RingService.this); silenced.retainAll(ids); Store.setSilenced(RingService.this, silenced);
                Set<String> fresh = new HashSet<>(ids); fresh.removeAll(silenced);
                if (!fresh.isEmpty()) startAlarm(fresh, ids.size(), first); else stopAlarm();
                failures = 0;
                updateListening("Waiting for new orders · checked " + new SimpleDateFormat("HH:mm", Locale.US).format(new Date()));
            } catch (Unauthorized u) {
                Store.setToken(RingService.this, null);
                notifyText("Qasr Staff stopped ringing", "Open the app and sign in again to keep getting order alarms.");
                stopEverything(); return;
            } catch (Exception e) {
                failures++;
                if (failures == 4) updateListening("No connection — retrying… (check Wi-Fi / data)");
            }
            if (running) h.postDelayed(this, EVERY_MS);
        }
    };

    static class Unauthorized extends Exception {}

    private JSONObject get(String token) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(API).openConnection();
        c.setConnectTimeout(10_000); c.setReadTimeout(10_000); c.setUseCaches(false);
        c.setRequestProperty("X-Ring-Token", token); c.setRequestProperty("Accept", "application/json");
        int code = c.getResponseCode();
        if (code == 401) throw new Unauthorized();
        if (code != 200) throw new Exception("HTTP " + code);
        try (InputStream in = c.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream(); byte[] b = new byte[4096]; int n;
            while ((n = in.read(b)) > 0) out.write(b, 0, n);
            return new JSONObject(out.toString("UTF-8"));
        } finally { c.disconnect(); }
    }

    private void startAlarm(Set<String> fresh, int total, JSONObject first) {
        boolean changed = !ringingFor.equals(fresh);
        ringingFor.clear(); ringingFor.addAll(fresh);
        if (player == null) {
            try {
                player = new MediaPlayer();
                player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
                player.setDataSource(this, Uri.parse("android.resource://" + getPackageName() + "/" + R.raw.ring));
                player.setLooping(true); player.prepare(); player.start();
            } catch (Exception e) { player = null; }
            if (vibrator != null && vibrator.hasVibrator()) {
                long[] pattern = {0, 700, 300, 700, 300, 700, 1200};
                vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0),
                        new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
            }
            changed = true;
        }
        if (changed) {
            String title = total == 1 ? "🔔 New order" : "🔔 " + total + " orders waiting";
            String text = "";
            if (first != null) {
                text = "#" + first.optString("id") + " · " + first.optString("customer_name") + " · $" + String.format(Locale.US, "%.2f", first.optDouble("total", 0))
                        + " · " + first.optString("branch") + " · " + first.optString("type");
            }
            Notification n = new Notification.Builder(this, CH_ALARM)
                    .setSmallIcon(R.drawable.ic_bell).setContentTitle(title).setContentText(text)
                    .setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC)
                    .setOngoing(true).setAutoCancel(false)
                    .setContentIntent(openApp(10)).setFullScreenIntent(openApp(11), true)
                    .addAction(new Notification.Action.Builder(null, "Stop ringing", silenceIntent()).build())
                    .build();
            getSystemService(NotificationManager.class).notify(ID_ALARM, n);
        }
    }

    private void stopAlarm() {
        ringingFor.clear();
        if (player != null) { try { player.stop(); } catch (Exception ignored) { } player.release(); player = null; }
        if (vibrator != null) vibrator.cancel();
        getSystemService(NotificationManager.class).cancel(ID_ALARM);
    }

    private PendingIntent openApp(int rc) {
        Intent i = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("fromAlarm", true);
        return PendingIntent.getActivity(this, rc, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    private PendingIntent silenceIntent() {
        Intent i = new Intent(this, RingService.class).setAction(ACTION_SILENCE);
        return PendingIntent.getForegroundService(this, 20, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Notification listening(String text) {
        return new Notification.Builder(this, CH_LISTEN).setSmallIcon(R.drawable.ic_bell)
                .setContentTitle("Qasr Staff is on").setContentText(text).setOngoing(true).setContentIntent(openApp(12)).build();
    }
    private String lastText = "Waiting for new orders…";
    private void goForeground(String text) {
        if (text != null) lastText = text;
        if (Build.VERSION.SDK_INT >= 34) startForeground(ID_LISTEN, listening(lastText), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(ID_LISTEN, listening(lastText));
    }
    private void updateListening(String text) { lastText = text; getSystemService(NotificationManager.class).notify(ID_LISTEN, listening(text)); }
    private void notifyText(String title, String text) {
        getSystemService(NotificationManager.class).notify(3, new Notification.Builder(this, CH_ALARM).setSmallIcon(R.drawable.ic_bell)
                .setContentTitle(title).setContentText(text).setContentIntent(openApp(13)).setAutoCancel(true).build());
    }

    private void stopEverything() {
        running = false; if (h != null) h.removeCallbacks(poll);
        stopAlarm(); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf();
    }

    @Override public void onDestroy() {
        running = false; if (h != null) h.removeCallbacksAndMessages(null);
        stopAlarm();
        if (thread != null) thread.quitSafely();
        if (wake != null && wake.isHeld()) wake.release();
        if (wifi != null && wifi.isHeld()) wifi.release();
        super.onDestroy();
    }
}
