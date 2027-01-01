package com.jameshyatt.beatracer;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.CapConfig;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.Collectors;
import org.json.JSONObject;

/**
 * Debug builds only: plays the game from `pnpm app:dev` on the Mac instead of the copy in the
 * app, switched in the game's options (LOAD GAME FROM). If the Mac can't be found, the app's own copy plays.
 */
final class DevServer {

    private static final String PREFS = "devServer";
    private static final String WANTED = "wanted";
    private static final int TIMEOUT_MS = 1500;

    /** Whether the game now running came from the Mac */
    private static boolean active = false;

    private DevServer() {}

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Where to load the game from: null is the copy in the app. Call before the activity's onCreate. */
    static CapConfig choose(BridgeActivity activity) {
        activity.registerPlugin(Switch.class);
        active = false;
        if (!prefs(activity).getBoolean(WANTED, false)) return null;
        String url = find();
        if (url != null) {
            try (InputStream in = activity.getAssets().open("capacitor.config.json")) {
                String text = new BufferedReader(new InputStreamReader(in)).lines().collect(Collectors.joining("\n"));
                JSONObject json = new JSONObject(text);
                json.put("server", new JSONObject().put("url", url).put("cleartext", true));
                JSONObject android = json.optJSONObject("android");
                json.put("android", (android == null ? new JSONObject() : android).put("webContentsDebuggingEnabled", true));
                CapConfig config = new CapConfig(activity.getAssets(), json);
                active = true;
                Toast.makeText(activity, "Playing from " + url, Toast.LENGTH_SHORT).show();
                return config;
            } catch (Exception e) {
                Log.e("DevServer", "Could not use " + url, e);
            }
        }
        Toast.makeText(activity, "Mac not found (is pnpm app:dev running?). Playing the built-in game.", Toast.LENGTH_LONG).show();
        return null;
    }

    /** Tries every address the Mac had when this was built, all at once; the first in the list that answers wins */
    private static String find() {
        ExecutorService pool = Executors.newCachedThreadPool();
        List<Future<Boolean>> answers = new ArrayList<>();
        for (String url : BuildConfig.DEV_SERVERS) answers.add(pool.submit(() -> isGame(url)));
        long end = System.currentTimeMillis() + TIMEOUT_MS * 2;
        String found = null;
        for (int i = 0; i < answers.size() && found == null; i++) {
            try {
                long left = Math.max(1, end - System.currentTimeMillis());
                if (answers.get(i).get(left, java.util.concurrent.TimeUnit.MILLISECONDS)) found = BuildConfig.DEV_SERVERS[i];
            } catch (Exception e) {
                Log.d("DevServer", "No answer from " + BuildConfig.DEV_SERVERS[i]);
            }
        }
        pool.shutdownNow();
        return found;
    }

    /** (A forwarded USB port accepts connections even with no server behind it, so look for the page itself) */
    private static boolean isGame(String url) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(TIMEOUT_MS);
        connection.setReadTimeout(TIMEOUT_MS);
        connection.setRequestProperty("Accept", "text/html");
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(connection.getInputStream()))) {
            return reader.lines().collect(Collectors.joining("\n")).contains("/@vite/client");
        } finally {
            connection.disconnect();
        }
    }

    /** Puts `window.BeatRacerDev` in the page, for the game's options (see src/app.ts) */
    @CapacitorPlugin(name = "DevServerSwitch")
    public static class Switch extends Plugin {

        @Override
        public void load() {
            getBridge().getWebView().addJavascriptInterface(this, "BeatRacerDev");
        }

        @JavascriptInterface
        public boolean isOn() {
            return active;
        }

        /** Saves the choice and starts the game again from there */
        @JavascriptInterface
        public void setOn(boolean on) {
            prefs(getContext()).edit().putBoolean(WANTED, on).commit();
            // A whole new process: recreating the activity leaves the old game running behind it
            getActivity().startActivity(Intent.makeRestartActivityTask(getActivity().getComponentName()));
            Runtime.getRuntime().exit(0);
        }
    }
}
