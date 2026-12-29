package com.lorenzoflores.tabi;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

import java.util.ArrayList;
import java.util.List;

final class AllowanceStore extends SQLiteOpenHelper {
    record Lunch(long cents, long loggedAt) {}

    record Today(Long allowance, long spent, List<Lunch> recent) {
        long balance() {
            return allowance - spent;
        }
    }

    AllowanceStore(Context context) {
        super(context, "tabi.db", null, 1);
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE allowance (id INTEGER PRIMARY KEY CHECK (id = 1), "
                + "cents INTEGER NOT NULL CHECK (cents >= 0))");
        db.execSQL("CREATE TABLE lunches (id INTEGER PRIMARY KEY, "
                + "cents INTEGER NOT NULL CHECK (cents > 0), logged_at INTEGER NOT NULL)");
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        throw new IllegalStateException("Missing database migration");
    }

    void setAllowance(long cents) {
        ContentValues values = new ContentValues();
        values.put("id", 1);
        values.put("cents", cents);
        getWritableDatabase().replaceOrThrow("allowance", null, values);
    }

    void logLunch(long cents) {
        ContentValues values = new ContentValues();
        values.put("cents", cents);
        values.put("logged_at", System.currentTimeMillis());
        getWritableDatabase().insertOrThrow("lunches", null, values);
    }

    Today readToday() {
        SQLiteDatabase db = getReadableDatabase();
        db.beginTransaction();
        try {
            Long allowance = null;
            try (Cursor row = db.rawQuery("SELECT cents FROM allowance WHERE id = 1", null)) {
                if (row.moveToFirst()) {
                    allowance = row.getLong(0);
                }
            }

            long spent;
            try (Cursor total = db.rawQuery("SELECT COALESCE(SUM(cents), 0) FROM lunches", null)) {
                total.moveToFirst();
                spent = total.getLong(0);
            }

            List<Lunch> recent = new ArrayList<>();
            try (Cursor rows = db.rawQuery(
                    "SELECT cents, logged_at FROM lunches ORDER BY id DESC LIMIT 5", null)) {
                while (rows.moveToNext()) {
                    recent.add(new Lunch(rows.getLong(0), rows.getLong(1)));
                }
            }
            db.setTransactionSuccessful();
            return new Today(allowance, spent, recent);
        } finally {
            db.endTransaction();
        }
    }
}
