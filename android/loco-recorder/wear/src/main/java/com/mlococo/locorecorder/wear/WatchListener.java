package com.mlococo.locorecorder.wear;

import com.google.android.gms.wearable.DataEvent;
import com.google.android.gms.wearable.DataEventBuffer;
import com.google.android.gms.wearable.DataMap;
import com.google.android.gms.wearable.DataMapItem;
import com.google.android.gms.wearable.WearableListenerService;

/** Receives the phone's recording status and refreshes the tile. */
public class WatchListener extends WearableListenerService {
    @Override
    public void onDataChanged(DataEventBuffer events) {
        for (DataEvent e : events) {
            if (e.getType() != DataEvent.TYPE_CHANGED) continue;
            if (!Phone.STATUS_PATH.equals(e.getDataItem().getUri().getPath())) continue;
            DataMap m = DataMapItem.fromDataItem(e.getDataItem()).getDataMap();
            Phone.prefs(this).edit()
                    .putBoolean("recording", m.getBoolean("recording"))
                    .putBoolean("paused", m.getBoolean("paused"))
                    .putLong("startedAt", m.getLong("startedAt"))
                    .putString("title", m.getString("title", ""))
                    .putInt("bookmarks", m.getInt("bookmarks"))
                    .apply();
        }
        Phone.refreshTile(this);
        WatchActivity.poke();
    }
}
