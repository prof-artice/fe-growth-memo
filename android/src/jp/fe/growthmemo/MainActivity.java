package jp.fe.growthmemo;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    private static final String PAGE = "https://appassets.androidplatform.net/assets/index.html";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView webView = new WebView(this);
        webView.setBackgroundColor(0xFF14110E);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null || !"/assets/index.html".equals(uri.getPath())) return null;
                try {
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Content-Type", "text/html; charset=utf-8");
                    headers.put("Cache-Control", "no-cache");
                    return new WebResourceResponse(
                            "text/html",
                            "utf-8",
                            200,
                            "OK",
                            headers,
                            getAssets().open("index.html"));
                } catch (IOException error) {
                    return null;
                }
            }
        });
        setContentView(webView);
        webView.loadUrl(PAGE);
    }
}
