package com.ntv.quanlykho;

import android.Manifest;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.content.pm.PackageManager;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends BridgeActivity {
    private volatile boolean exitCompleted = false;

    private String sanitizeFileName(String rawName) {
        if (rawName == null) return "file.bin";
        // Chống Path Traversal (../, /, \) bằng cách chỉ giữ tên file thuần và ký tự an toàn
        String base = new File(rawName).getName();
        String cleaned = base.replaceAll("[^a-zA-Z0-9._\\- ]", "_").trim();
        if (cleaned.isEmpty() || cleaned.equals(".") || cleaned.equals("..")) {
            return "file.bin";
        }
        return cleaned;
    }

    private void cleanupOldSharedFiles(File dir) {
        if (dir == null || !dir.exists() || !dir.isDirectory()) return;
        File[] files = dir.listFiles();
        if (files == null) return;
        long cutoff = System.currentTimeMillis() - (24L * 60L * 60L * 1000L);
        for (File f : files) {
            if (f != null && f.isFile() && f.lastModified() < cutoff) {
                try { f.delete(); } catch (Exception ignore) {}
            }
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            getWindow().setNavigationBarColor(Color.parseColor("#141b17"));
            getWindow().setStatusBarColor(Color.parseColor("#141b17"));
        }

        boolean isDebuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(isDebuggable);
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
            webView.getSettings().setCacheMode(WebSettings.LOAD_DEFAULT);
            webView.getSettings().setDomStorageEnabled(true);
            webView.getSettings().setDatabaseEnabled(true);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                webView.getSettings().setForceDark(WebSettings.FORCE_DARK_OFF);
            }
            webView.addJavascriptInterface(new Object() {
                @JavascriptInterface
                public void confirmExit() {
                    runOnUiThread(() -> {
                        if (!exitCompleted) {
                            exitCompleted = true;
                            finishAffinity();
                        }
                    });
                }

                @JavascriptInterface
                public void exitApp() {
                    runOnUiThread(() -> {
                        exitCompleted = false;
                        // Đợi async auto-backup hoàn tất (tối đa 2.5s rồi tự thoát an toàn)
                        new Handler(Looper.getMainLooper()).postDelayed(() -> {
                            if (!exitCompleted) {
                                exitCompleted = true;
                                finishAffinity();
                            }
                        }, 2500);

                        if (getBridge() != null && getBridge().getWebView() != null) {
                            getBridge().getWebView().evaluateJavascript(
                                "(function(){ try { if (window.thucHienAutoBackup) { Promise.resolve(window.thucHienAutoBackup('app_exit')).finally(function(){ if (window.AndroidNative && window.AndroidNative.confirmExit) window.AndroidNative.confirmExit(); }); } else if (window.AndroidNative && window.AndroidNative.confirmExit) { window.AndroidNative.confirmExit(); } } catch(e) { if (window.AndroidNative && window.AndroidNative.confirmExit) window.AndroidNative.confirmExit(); } })();",
                                null
                            );
                        } else if (!exitCompleted) {
                            exitCompleted = true;
                            finishAffinity();
                        }
                    });
                }

                @JavascriptInterface
                public String saveFileToDownload(String fileName, String base64Data, String mimeType) {
                    try {
                        String safeName = sanitizeFileName(fileName);
                        byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                            Uri targetUri = null;
                            String[] projection = new String[]{MediaStore.MediaColumns._ID, MediaStore.MediaColumns.DISPLAY_NAME};
                            String selection = MediaStore.MediaColumns.DISPLAY_NAME + "=?";
                            String[] selectionArgs = new String[]{safeName};

                            // 1. Tìm xem file cùng tên chính xác đã có trong MediaStore hay chưa
                            try (Cursor cursor = getContentResolver().query(
                                    MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                                    projection,
                                    selection,
                                    selectionArgs,
                                    MediaStore.MediaColumns._ID + " DESC")) {
                                if (cursor != null && cursor.moveToFirst()) {
                                    long id = cursor.getLong(cursor.getColumnIndexOrThrow(MediaStore.MediaColumns._ID));
                                    targetUri = ContentUris.withAppendedId(MediaStore.Downloads.EXTERNAL_CONTENT_URI, id);
                                }
                            } catch (Exception ignore) {}

                            // 2. Nếu đã tồn tại file cũ, mở trực tiếp với mode "rwt" để ghi đè sạch sẽ (truncate về 0 và ghi mới)
                            if (targetUri != null) {
                                try {
                                    try (OutputStream os = getContentResolver().openOutputStream(targetUri, "rwt")) {
                                        if (os != null) {
                                            os.write(bytes);
                                            os.flush();
                                            donDepFileBackupTrungLap(safeName);
                                            return "OK:Download/" + safeName;
                                        }
                                    }
                                } catch (Exception e) {
                                    // Nếu bản ghi cũ bị hỏng hoặc mất quyền, xóa bản ghi cũ đi để insert lại
                                    try {
                                        getContentResolver().delete(targetUri, null, null);
                                    } catch (Exception ignore) {}
                                    targetUri = null;
                                }
                            }

                            // 3. Nếu chưa có file nào hoặc bản ghi cũ đã xóa, tạo mới đúng 1 lần
                            if (targetUri == null) {
                                ContentValues values = new ContentValues();
                                values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName);
                                values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType != null ? mimeType : "application/octet-stream");
                                values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                                if (uri != null) {
                                    try (OutputStream os = getContentResolver().openOutputStream(uri, "rwt")) {
                                        if (os != null) {
                                            os.write(bytes);
                                            os.flush();
                                            donDepFileBackupTrungLap(safeName);
                                            return "OK:Download/" + safeName;
                                        }
                                    }
                                }
                            }
                        }

                        // Fallback cho Android cũ (< Q) với bảo vệ đường dẫn tuyệt đối trong thư mục Downloads
                        File downloadDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                        if (!downloadDir.exists()) {
                            downloadDir.mkdirs();
                        }
                        File destFile = new File(downloadDir, safeName);
                        if (!destFile.getCanonicalPath().startsWith(downloadDir.getCanonicalPath() + File.separator)) {
                            return "ERR:Tên file không hợp lệ";
                        }
                        if (destFile.exists()) {
                            destFile.delete();
                        }
                        try (FileOutputStream fos = new FileOutputStream(destFile)) {
                            fos.write(bytes);
                            fos.flush();
                        }
                        MediaScannerConnection.scanFile(MainActivity.this, new String[]{destFile.getAbsolutePath()}, new String[]{mimeType}, null);
                        return "OK:" + destFile.getAbsolutePath();
                    } catch (Exception e) {
                        return "ERR:" + e.getMessage();
                    }
                }

                private void donDepFileBackupTrungLap(String fileName) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && fileName != null && fileName.contains("AutoBackup")) {
                        try {
                            int dotIndex = fileName.lastIndexOf('.');
                            if (dotIndex <= 0) return;
                            String namePrefix = fileName.substring(0, dotIndex);
                            String ext = fileName.substring(dotIndex);
                            String pattern = namePrefix + " (%)" + ext;
                            try (Cursor cursor = getContentResolver().query(
                                    MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                                    new String[]{MediaStore.MediaColumns._ID},
                                    MediaStore.MediaColumns.DISPLAY_NAME + " LIKE ?",
                                    new String[]{pattern},
                                    null)) {
                                if (cursor != null) {
                                    while (cursor.moveToNext()) {
                                        long id = cursor.getLong(cursor.getColumnIndexOrThrow(MediaStore.MediaColumns._ID));
                                        Uri dupUri = ContentUris.withAppendedId(MediaStore.Downloads.EXTERNAL_CONTENT_URI, id);
                                        try {
                                            getContentResolver().delete(dupUri, null, null);
                                        } catch (Exception ignore) {}
                                    }
                                }
                            }
                        } catch (Exception ignore) {}
                    }
                }

                @JavascriptInterface
                public boolean shareFile(String fileName, String base64Data, String mimeType) {
                    try {
                        String safeName = sanitizeFileName(fileName);
                        byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                        File cacheDir = new File(getCacheDir(), "shared_files");
                        if (!cacheDir.exists()) {
                            cacheDir.mkdirs();
                        }
                        cleanupOldSharedFiles(cacheDir);
                        File destFile = new File(cacheDir, safeName);
                        if (!destFile.getCanonicalPath().startsWith(cacheDir.getCanonicalPath() + File.separator)) {
                            return false;
                        }
                        try (FileOutputStream fos = new FileOutputStream(destFile)) {
                            fos.write(bytes);
                            fos.flush();
                        }

                        Uri contentUri = FileProvider.getUriForFile(
                            MainActivity.this,
                            getPackageName() + ".fileprovider",
                            destFile
                        );

                        Intent shareIntent = new Intent(Intent.ACTION_SEND);
                        shareIntent.setType(mimeType != null ? mimeType : "*/*");
                        shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                        shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                        Intent chooser = Intent.createChooser(shareIntent, "Chia sẻ hoặc lưu file");
                        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(chooser);
                        return true;
                    } catch (Exception e) {
                        return false;
                    }
                }

                @JavascriptInterface
                public void setKeepScreenOn(boolean keepOn) {
                    runOnUiThread(() -> {
                        if (keepOn) {
                            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                        } else {
                            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                        }
                    });
                }

                @JavascriptInterface
                public void vibrate(long ms) {
                    try {
                        Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
                        if (v != null && v.hasVibrator()) {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                v.vibrate(VibrationEffect.createOneShot(ms > 0 ? ms : 70, VibrationEffect.DEFAULT_AMPLITUDE));
                            } else {
                                v.vibrate(ms > 0 ? ms : 70);
                            }
                        }
                    } catch (Exception ignore) {}
                }
            }, "AndroidNative");
        }
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.CAMERA}, 1001);
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
            webView.getSettings().setCacheMode(WebSettings.LOAD_DEFAULT);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                webView.getSettings().setForceDark(WebSettings.FORCE_DARK_OFF);
            }
        }
    }

    @Override
    public void onPause() {
        super.onPause();
        runOnUiThread(() -> {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().evaluateJavascript(
                "if (window.thucHienAutoBackup) { window.thucHienAutoBackup('app_pause'); } if (window.ngatTatCaCamera) { window.ngatTatCaCamera(); }",
                null
            );
        }
    }

    @Override
    public void onDestroy() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().evaluateJavascript(
                "if (window.thucHienAutoBackup) { window.thucHienAutoBackup('app_destroy'); } if (window.ngatTatCaCamera) { window.ngatTatCaCamera(); }",
                null
            );
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().evaluateJavascript(
                "if (window.handleNativeBackButton) { window.handleNativeBackButton(); } else { history.back(); }",
                null
            );
        } else {
            super.onBackPressed();
        }
    }
}

