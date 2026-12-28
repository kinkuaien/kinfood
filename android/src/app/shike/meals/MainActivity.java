package app.shike.meals;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.AtomicFile;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Arrays;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Only the bundled page is allowed to use the file picker. No storage permission is needed. */
public final class MainActivity extends Activity {
    private static final String HOME = "file:///android_asset/web/index.html";
    private static final int LOAD = 201, SAVE = 202;
    private static final int LIMIT = 5 * 1024 * 1024;
    // A meal snapshot holds the current and previous JSON strings, including escapes.
    private static final int SNAPSHOT_LIMIT = LIMIT * 4 + 1024;
    private static final Object STATE_LOCK = new Object();
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private WebView web;
    private String pendingExport, theme = "auto";
    private boolean picking;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
        loadPage();
    }

    private boolean isNight() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
    }
    private void applyTheme() {
        boolean dark = "dark".equals(theme) || "auto".equals(theme) && isNight();
        int background = Color.parseColor(dark ? "#11201c" : "#f5f8f4");
        getWindow().setStatusBarColor(background);
        getWindow().setNavigationBarColor(Color.parseColor(dark ? "#1a2e28" : "#ffffff"));
        getWindow().getDecorView().setSystemUiVisibility(dark ? 0 :
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        web.setBackgroundColor(background);
        web.evaluateJavascript("window.kinfoodNight?.(" + isNight() + ")", null);
    }
    @Override public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        if (web != null) applyTheme();
    }
    private void loadPage() {
        web = new WebView(this);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(true);
        settings.setTextZoom(100);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setHorizontalScrollBarEnabled(false);
        web.addJavascriptInterface(new FileBridge(), "KinfoodFiles");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !HOME.equals(request.getUrl().toString()) || !request.isForMainFrame();
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (HOME.equals(url)) applyTheme();
            }
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (web == view && !isFinishing() && !isDestroyed()) {
                    setContentView(new View(MainActivity.this));
                    view.destroy();
                    loadPage();
                }
                return true;
            }
        });
        setContentView(web);
        applyTheme();
        web.loadUrl(HOME);
    }
    private boolean localPage() {
        return !isDestroyed() && !isFinishing() && web != null && HOME.equals(web.getUrl());
    }
    private AtomicFile stateFile(String slot) {
        if ("meals".equals(slot)) return new AtomicFile(new File(getFilesDir(), "meals-v1.json"));
        if ("poem".equals(slot)) return new AtomicFile(new File(getFilesDir(), "poem-v1.json"));
        throw new IllegalArgumentException();
    }
    private final class FileBridge {
        // WebView invokes these synchronous methods on its bridge thread. Only two
        // fixed, private files are exposed. Empty means first run, null means I/O error.
        @JavascriptInterface public String readState(String slot) {
            synchronized (STATE_LOCK) {
                try {
                    AtomicFile file = stateFile(slot);
                    byte[] bytes;
                    try {
                        bytes = file.readFully();
                    } catch (FileNotFoundException missing) {
                        File base = file.getBaseFile();
                        if (base.exists() || new File(base.getPath() + ".bak").exists()) return null;
                        return "";
                    }
                    if (bytes.length == 0 || bytes.length > SNAPSHOT_LIMIT) return null;
                    return StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes)).toString();
                } catch (Exception failure) {
                    return null;
                }
            }
        }
        @JavascriptInterface public boolean writeState(String slot, String text) {
            if (text == null || text.isEmpty() || text.length() > SNAPSHOT_LIMIT) return false;
            synchronized (STATE_LOCK) {
                try {
                    final int max = "poem".equals(slot) ? 65536 : SNAPSHOT_LIMIT;
                    byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
                    if (bytes.length > max) return false;
                    AtomicFile file = stateFile(slot);
                    FileOutputStream out = file.startWrite();
                    try {
                        out.write(bytes);
                        file.finishWrite(out);
                    } catch (Exception failure) {
                        file.failWrite(out);
                        return false;
                    }
                    return Arrays.equals(bytes, file.readFully());
                } catch (Exception failure) {
                    return false;
                }
            }
        }
        @JavascriptInterface public void open() {
            runOnUiThread(() -> chooseFile(null));
        }
        @JavascriptInterface public void save(String text) {
            if (text != null) runOnUiThread(() -> chooseFile(text));
        }
        @JavascriptInterface public void theme(String value) {
            runOnUiThread(() -> {
                if (!localPage() || !("dark".equals(value) || "light".equals(value) || "auto".equals(value))) return;
                theme = value;
                applyTheme();
            });
        }
    }
    private void chooseFile(String content) {
        if (picking || !localPage()) return;
        if (content != null && content.getBytes(StandardCharsets.UTF_8).length > LIMIT) {
            reply("error",""); return;
        }
        boolean saving = content != null;
        Intent intent = new Intent(saving ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType(saving ? "application/json" : "*/*");
        if (saving) intent.putExtra(Intent.EXTRA_TITLE, "kinfood-" +
                new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(new Date()) + ".json");
        try {
            pendingExport = content;
            picking = true;
            startActivityForResult(intent, saving ? SAVE : LOAD);
        } catch (RuntimeException e) {
            picking = false; pendingExport = null;
            reply("error","");
        }
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        if (request != LOAD && request != SAVE) return;
        String content = pendingExport;
        pendingExport = null; picking = false;
        if (result != RESULT_OK || data == null) return;
        Uri uri = data.getData();
        if (uri == null || !"content".equals(uri.getScheme()) || request == SAVE && content == null) {
            reply("error",""); return;
        }
        io.execute(() -> {
            try {
                if (request == SAVE) {
                    try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                        if (out == null) throw new java.io.IOException();
                        out.write(content.getBytes(StandardCharsets.UTF_8));
                    }
                    reply("saved","");
                } else {
                    try (InputStream in = getContentResolver().openInputStream(uri)) {
                        if (in == null) throw new java.io.IOException();
                        byte[] buffer = new byte[8192];
                        ByteArrayOutputStream out = new ByteArrayOutputStream();
                        int n;
                        while ((n = in.read(buffer)) != -1) {
                            if (out.size() + n > LIMIT) throw new java.io.IOException();
                            out.write(buffer,0,n);
                        }
                        String text = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(out.toByteArray())).toString();
                        reply("opened",text);
                    }
                }
            } catch (Exception e) { reply("error",""); }
        });
    }
    private void reply(String status, String message) {
        String callback = "window.kinfoodFileResult(" + JSONObject.quote(status) + "," +
                JSONObject.quote(message) + ")";
        runOnUiThread(() -> { if (localPage()) web.evaluateJavascript(callback, null); });
    }
    @Override public void onBackPressed() { goBack(); }
    private void goBack() {
        if (!localPage()) { finish(); return; }
        web.evaluateJavascript("window.kinfoodBack?.() || false", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }
    @Override protected void onDestroy() {
        io.shutdown();
        if (web != null) {
            web.removeJavascriptInterface("KinfoodFiles");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
