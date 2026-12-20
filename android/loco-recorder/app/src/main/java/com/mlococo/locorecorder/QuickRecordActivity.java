package com.mlococo.locorecorder;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.widget.Toast;

/**
 * Invisible screen behind the Quick Settings tile and the home-screen
 * shortcut: starts recording, or stops it if one is running.
 */
public class QuickRecordActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (RecorderService.isRecording()) {
            startService(new Intent(this, RecorderService.class).setAction(RecorderService.ACT_STOP));
            Toast.makeText(this, "Recording saved", Toast.LENGTH_SHORT).show();
        } else if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            startActivity(new Intent(this, MainActivity.class));
        } else {
            startForegroundService(new Intent(this, RecorderService.class)
                    .setAction(RecorderService.ACT_START).putExtra("title", ""));
            Toast.makeText(this, "Recording started", Toast.LENGTH_SHORT).show();
        }
        finish();
    }
}
