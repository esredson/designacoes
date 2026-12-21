package io.github.esredson.smartassignments;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Hosts the interface packed in assets/www and gives it the three things a page cannot do on
 * Android by itself: open the file picker, save a file where the person chooses, and answer
 * the back button. It depends on nothing outside the Android platform.
 */
public class MainActivity extends Activity {
    private static final String HOST = "localhost";
    private static final String START = "https://" + HOST + "/index.html";
    private static final int PICK = 1;
    private static final int SAVE = 2;
    private static final int MIST = 0xFFE9F0F1;

    private WebView web;
    private ValueCallback<Uri[]> picking;
    private byte[] saving;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(MIST);
        web = new WebView(this);
        web.setBackgroundColor(MIST);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        fitSystemBars(root);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Pickers());
        web.addJavascriptInterface(new Host(), "AndroidHost");
        web.loadUrl(START);
    }

    /** Draws behind the system bars, as Android 15 requires, and keeps the page clear of them and of the keyboard. */
    private void fitSystemBars(View root) {
        int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (Build.VERSION.SDK_INT >= 26) flags |= 0x10; // SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        root.setSystemUiVisibility(flags);
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View view, WindowInsets insets) {
                view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
                return insets.consumeSystemWindowInsets();
            }
        });
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.smartAssignmentsBack ? window.smartAssignmentsBack() : false",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String handled) {
                        if (!"true".equals(handled)) moveTaskToBack(true);
                    }
                });
    }

    @Override
    protected void onDestroy() {
        ((FrameLayout) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK && picking != null) {
            Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
            picking.onReceiveValue(uri == null ? null : new Uri[] {uri});
            picking = null;
        } else if (request == SAVE) {
            Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
            final byte[] bytes = saving;
            saving = null;
            if (uri == null || bytes == null) reportSaved(false);
            else write(uri, bytes);
        }
    }

    private void write(final Uri uri, final byte[] bytes) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                boolean written = false;
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    if (out != null) {
                        out.write(bytes);
                        written = true;
                    }
                } catch (IOException | RuntimeException e) {
                    written = false;
                }
                reportSaved(written);
            }
        }).start();
    }

    private void reportSaved(final boolean saved) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (!isDestroyed()) {
                    web.evaluateJavascript("window.smartAssignmentsSaved && window.smartAssignmentsSaved(" + saved + ")", null);
                }
            }
        });
    }

    /** What the page can call. */
    private final class Host {
        @JavascriptInterface
        public void saveFile(final String name, final String type, String base64) {
            final byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    saving = bytes;
                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name);
                    try {
                        startActivityForResult(intent, SAVE);
                    } catch (ActivityNotFoundException e) {
                        saving = null;
                        reportSaved(false);
                    }
                }
            });
        }
    }

    private final class Pickers extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (picking != null) picking.onReceiveValue(null);
            picking = callback;
            String[] accept = params.getAcceptTypes();
            String first = accept != null && accept.length > 0 ? accept[0] : "";
            // Many file apps do not know the type of a .json file and would grey it out.
            String type = first.indexOf('/') > 0 ? first : "*/*";
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type);
            try {
                startActivityForResult(intent, PICK);
                return true;
            } catch (ActivityNotFoundException e) {
                picking = null;
                return false;
            }
        }
    }

    /** Serves assets/www as https://localhost and refuses every other address. */
    private final class Pages extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            String scheme = url.getScheme();
            if ("blob".equals(scheme) || "data".equals(scheme)) return null;
            String path = url.getPath();
            if (HOST.equals(url.getHost()) && path != null) {
                try {
                    InputStream file = getAssets().open("www" + path);
                    String type = typeOf(path);
                    return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, file);
                } catch (IOException e) {
                    // Falls through to the empty answer below.
                }
            }
            WebResourceResponse missing = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
            missing.setStatusCodeAndReasonPhrase(404, "Not Found");
            return missing;
        }

        @Override
        @SuppressWarnings("deprecation")
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            return !url.startsWith("https://" + HOST + "/");
        }

        private String typeOf(String path) {
            if (path.endsWith(".html")) return "text/html";
            if (path.endsWith(".js")) return "text/javascript";
            if (path.endsWith(".css")) return "text/css";
            if (path.endsWith(".ttf")) return "font/ttf";
            return "application/octet-stream";
        }
    }
}
