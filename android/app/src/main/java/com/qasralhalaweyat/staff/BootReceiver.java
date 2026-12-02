package com.qasralhalaweyat.staff;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Restart the order listener after the phone reboots or the app is updated. */
public class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        if (Store.token(c) != null) {
            try { RingService.start(c); } catch (Exception ignored) { }
        }
    }
}
