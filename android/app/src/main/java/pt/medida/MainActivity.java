package pt.medida;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.AtomicFile;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Collections;

/** Mostra a interface web guardada dentro do APK e trata do que ela não faz sozinha: guardar, exportar e abrir ficheiros. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net"; // domínio reservado pelo Android para ficheiros da app
    private static final int EXPORT = 1, OPEN = 2;

    private WebView web;
    private ValueCallback<Uri[]> chooser;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bg));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return asset(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !HOST.equals(r.getUrl().getHost());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                return launch(i, OPEN);
            }
        });
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private WebResourceResponse asset(Uri u) {
        String path = u.getPath() == null ? "" : u.getPath().substring(1);
        try {
            if (!HOST.equals(u.getHost()) || path.contains("..")) throw new IOException();
            return new WebResourceResponse(mime(path), path.endsWith(".woff2") || path.endsWith(".png") ? null : "utf-8", getAssets().open("web/" + path));
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private static String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".png")) return "image/png";
        return "application/json";
    }

    private boolean launch(Intent i, int code) {
        try {
            startActivityForResult(i, code);
            return true;
        } catch (RuntimeException e) { // telemóvel sem gestor de ficheiros
            onActivityResult(code, RESULT_CANCELED, null);
            return true;
        }
    }

    private File pending() {
        return new File(getCacheDir(), "exportar");
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == OPEN && chooser != null) {
            chooser.onReceiveValue(uri == null ? null : new Uri[]{uri});
            chooser = null;
        }
        if (code == EXPORT) {
            boolean ok = false;
            if (uri != null) {
                try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                    Files.copy(pending().toPath(), out);
                    ok = true;
                } catch (IOException | RuntimeException e) {
                    ok = false;
                }
            }
            pending().delete();
            web.evaluateJavascript("window.appExported && window.appExported(" + ok + ")", null);
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.appBack && window.appBack())", handled -> {
            if (!"true".equals(handled)) finish();
        });
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    /** Funções que a interface chama. A escrita é atómica: ou fica tudo gravado, ou fica o que lá estava. */
    private class Bridge {
        private final AtomicFile db = new AtomicFile(new File(getFilesDir(), "medida.json"));

        @JavascriptInterface
        public synchronized String load() {
            try {
                return new String(db.readFully(), StandardCharsets.UTF_8);
            } catch (IOException e) {
                return null;
            }
        }

        @JavascriptInterface
        public synchronized boolean store(String text) {
            FileOutputStream out = null;
            try {
                out = db.startWrite();
                out.write(text.getBytes(StandardCharsets.UTF_8));
                db.finishWrite(out);
                return true;
            } catch (IOException e) {
                db.failWrite(out);
                return false;
            }
        }

        @JavascriptInterface
        public void export(String name, String text, String type) {
            runOnUiThread(() -> {
                try {
                    Files.write(pending().toPath(), text.getBytes(StandardCharsets.UTF_8));
                    launch(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), EXPORT);
                } catch (IOException e) {
                    onActivityResult(EXPORT, RESULT_CANCELED, null);
                }
            });
        }
    }
}
