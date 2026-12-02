package com.qasralhalaweyat.staff;

import android.content.Context;
import android.content.SharedPreferences;

import java.util.HashSet;
import java.util.Set;

/** Small persistent settings: the ring token for this phone and the orders already silenced. */
final class Store {
    private static SharedPreferences p(Context c) { return c.getSharedPreferences("qasr", Context.MODE_PRIVATE); }

    static String token(Context c) { return p(c).getString("ringToken", null); }
    static void setToken(Context c, String t) { p(c).edit().putString("ringToken", t).apply(); }

    static Set<String> silenced(Context c) { return new HashSet<>(p(c).getStringSet("silenced", new HashSet<>())); }
    static void setSilenced(Context c, Set<String> ids) { p(c).edit().putStringSet("silenced", new HashSet<>(ids)).apply(); }

    static boolean flag(Context c, String k) { return p(c).getBoolean(k, false); }
    static void setFlag(Context c, String k) { p(c).edit().putBoolean(k, true).apply(); }

    private Store() {}
}
