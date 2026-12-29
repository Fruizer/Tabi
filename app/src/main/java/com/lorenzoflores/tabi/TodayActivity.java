package com.lorenzoflores.tabi;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Currency;
import java.util.Locale;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

public final class TodayActivity extends Activity {
    private static final int PAPER = 0xFFF7F5ED;
    private static final int INK = 0xFF21342B;
    private static final int MUTED = 0xFF546359;
    private static final int GREEN = 0xFF254638;
    private static final int LIGHT_GREEN = 0xFFD3E3D7;
    private static final int LIME = 0xFFE7EFAD;
    private static final int WHITE = 0xFFFFFEF8;
    private static final int LINE = 0xFFE3E6D9;
    private static final Locale PHILIPPINES = Locale.forLanguageTag("en-PH");
    private static final DateTimeFormatter TODAY_DATE =
            DateTimeFormatter.ofPattern("EEEE, MMMM d", PHILIPPINES);
    private static final DateTimeFormatter LUNCH_DATE =
            DateTimeFormatter.ofPattern("MMM d · h:mm a", PHILIPPINES);
    private static final Pattern PESOS = Pattern.compile("(?:[0-9]{1,7}(?:\\.[0-9]{0,2})?|\\.[0-9]{1,2})");
    private static final Executor DATABASE = Executors.newSingleThreadExecutor();

    private AllowanceStore store;
    private AllowanceStore.Today today;
    private TextView date;
    private TextView balance;
    private TextView allowance;
    private TextView spent;
    private TextView shortfall;
    private TextView storageStatus;
    private Button allowanceButton;
    private Button lunchButton;
    private LinearLayout activityList;
    private EditText formAmount;
    private Boolean editingAllowance;
    private boolean busy;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        store = new AllowanceStore(getApplicationContext());
        setContentView(createToday());
        loadToday(savedInstanceState);
    }

    @Override
    protected void onResume() {
        super.onResume();
        date.setText(TODAY_DATE.format(LocalDate.now()));
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        if (formAmount != null && editingAllowance != null) {
            state.putBoolean("editing_allowance", editingAllowance);
            state.putString("draft", formAmount.getText().toString());
        }
    }

    @Override
    protected void onDestroy() {
        DATABASE.execute(store::close);
        super.onDestroy();
    }

    private View createToday() {
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(PAPER);
        scroll.setFillViewport(true);
        scroll.setVerticalScrollBarEnabled(false);
        scroll.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                var bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            }
            return insets;
        });

        FrameLayout frame = new FrameLayout(this);
        scroll.addView(frame, new ScrollView.LayoutParams(-1, -2));
        LinearLayout page = column();
        page.setPadding(dp(22), dp(18), dp(22), dp(28));
        frame.addView(page, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP | Gravity.CENTER_HORIZONTAL));
        frame.addOnLayoutChangeListener((view, left, top, right, bottom, oldLeft, oldTop, oldRight, oldBottom) -> {
            int width = Math.min(right - left, dp(540));
            if (width > 0 && page.getLayoutParams().width != width) {
                var params = page.getLayoutParams();
                params.width = width;
                page.setLayoutParams(params);
            }
        });

        LinearLayout brand = row();
        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.tabi_icon);
        brand.addView(icon, new LinearLayout.LayoutParams(dp(34), dp(34)));
        LinearLayout.LayoutParams brandName = new LinearLayout.LayoutParams(-2, -2);
        brandName.setMarginStart(dp(10));
        brand.addView(label(getString(R.string.app_name), 24, INK, true), brandName);
        add(page, brand, 0);

        TextView title = label(getString(R.string.today), 39, INK, true);
        title.setLetterSpacing(-0.045f);
        if (Build.VERSION.SDK_INT >= 28) {
            title.setAccessibilityHeading(true);
        }
        add(page, title, 27);
        date = label("", 15, MUTED, false);
        add(page, date, 3);

        LinearLayout card = column();
        card.setBackground(shape(GREEN, 25));
        card.setPadding(dp(20), dp(14), dp(20), dp(20));
        add(page, card, 22);

        LinearLayout cardTop = row();
        cardTop.addView(label(getString(R.string.balance), 15, LIGHT_GREEN, true),
                new LinearLayout.LayoutParams(0, -2, 1));
        allowanceButton = button(R.string.set_allowance, WHITE, 0xFF3B5C4D, 20);
        cardTop.addView(allowanceButton, new LinearLayout.LayoutParams(-2, -2));
        allowanceButton.setOnClickListener(view -> {
            if (today == null) {
                loadToday(null);
            } else {
                openAmountForm(true, null);
            }
        });
        add(card, cardTop, 0);

        balance = amountLabel(54, 23, WHITE);
        balance.setLetterSpacing(-0.045f);
        balance.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        add(card, balance, 4);
        shortfall = label("", 14, LIME, true);
        shortfall.setVisibility(View.GONE);
        add(card, shortfall, 4);

        View divider = new View(this);
        divider.setBackgroundColor(0xFF557064);
        LinearLayout.LayoutParams rule = new LinearLayout.LayoutParams(-1, dp(1));
        rule.topMargin = dp(17);
        card.addView(divider, rule);

        LinearLayout summary = row();
        summary.setGravity(Gravity.TOP);
        allowance = addMetric(summary, R.string.allowance);
        spent = addMetric(summary, R.string.spent);
        add(card, summary, 16);

        lunchButton = button(R.string.log_lunch, INK, LIME, 18);
        lunchButton.setTextSize(17);
        lunchButton.setMinHeight(dp(56));
        lunchButton.setOnClickListener(view -> openAmountForm(false, null));
        add(page, lunchButton, 14);

        TextView recent = label(getString(R.string.recent), 21, INK, true);
        if (Build.VERSION.SDK_INT >= 28) {
            recent.setAccessibilityHeading(true);
        }
        add(page, recent, 29);
        activityList = column();
        activityList.setPadding(dp(14), 0, dp(14), 0);
        activityList.setBackground(shape(WHITE, 18));
        add(page, activityList, 12);

        storageStatus = label("", 13, MUTED, false);
        storageStatus.setGravity(Gravity.CENTER);
        add(page, storageStatus, 18);
        return scroll;
    }

    private TextView addMetric(LinearLayout parent, int title) {
        LinearLayout metric = column();
        parent.addView(metric, new LinearLayout.LayoutParams(0, -2, 1));
        add(metric, label(getString(title), 13, LIGHT_GREEN, false), 0);
        TextView value = amountLabel(20, 13, WHITE);
        add(metric, value, 3);
        return value;
    }

    private void loadToday(Bundle savedState) {
        if (busy) {
            return;
        }
        busy = true;
        render();
        DATABASE.execute(() -> {
            try {
                AllowanceStore.Today snapshot = store.readToday();
                runOnUiThread(() -> {
                    if (isDestroyed() || isFinishing()) {
                        return;
                    }
                    today = snapshot;
                    busy = false;
                    render();
                    if (savedState != null && savedState.containsKey("draft")) {
                        openAmountForm(savedState.getBoolean("editing_allowance"), savedState.getString("draft"));
                    }
                });
            } catch (RuntimeException error) {
                Log.e("Tabi", "Could not read allowance", error);
                runOnUiThread(() -> {
                    if (!isDestroyed() && !isFinishing()) {
                        busy = false;
                        render();
                    }
                });
            }
        });
    }

    private void render() {
        boolean hasAllowance = today != null && today.allowance() != null;
        allowanceButton.setEnabled(!busy);
        allowanceButton.setText(today == null && !busy ? R.string.retry
                : hasAllowance ? R.string.edit_allowance : R.string.set_allowance);
        lunchButton.setEnabled(!busy && hasAllowance);
        lunchButton.setAlpha(lunchButton.isEnabled() ? 1f : 0.55f);
        balance.setText(hasAllowance ? currency(today.balance()) : "—");
        allowance.setText(hasAllowance ? currency(today.allowance()) : "—");
        spent.setText(today == null ? "—" : currency(today.spent()));
        boolean over = hasAllowance && today.balance() < 0;
        shortfall.setVisibility(over ? View.VISIBLE : View.GONE);
        if (over) {
            shortfall.setText(getString(R.string.over_allowance, currency(-today.balance())));
        }
        storageStatus.setText(busy ? (today == null ? R.string.loading : R.string.saving)
                : today == null ? R.string.read_error : R.string.offline);
        activityList.removeAllViews();
        if (today == null || today.recent().isEmpty()) {
            if (today == null) {
                activityList.setVisibility(View.GONE);
                return;
            }
            activityList.setVisibility(View.VISIBLE);
            TextView empty = label(getString(hasAllowance ? R.string.empty_lunch : R.string.empty_setup),
                    15, MUTED, false);
            empty.setPadding(dp(2), dp(17), dp(2), dp(17));
            add(activityList, empty, 0);
            return;
        }
        activityList.setVisibility(View.VISIBLE);
        for (AllowanceStore.Lunch lunch : today.recent()) {
            if (activityList.getChildCount() > 0) {
                View divider = new View(this);
                divider.setBackgroundColor(LINE);
                activityList.addView(divider, new LinearLayout.LayoutParams(-1, dp(1)));
            }
            add(activityList, lunchRow(lunch), 0);
        }
    }

    private View lunchRow(AllowanceStore.Lunch lunch) {
        LinearLayout row = row();
        row.setPadding(0, dp(11), 0, dp(11));
        ImageView icon = new ImageView(this);
        icon.setPadding(dp(8), dp(8), dp(8), dp(8));
        icon.setImageResource(R.drawable.lunch_icon);
        icon.setBackground(shape(0xFFE8EFE1, 12));
        row.addView(icon, new LinearLayout.LayoutParams(dp(39), dp(39)));

        LinearLayout details = column();
        LinearLayout.LayoutParams detailsSize = new LinearLayout.LayoutParams(0, -2, 1);
        detailsSize.setMarginStart(dp(10));
        detailsSize.setMarginEnd(dp(8));
        row.addView(details, detailsSize);
        add(details, label(getString(R.string.lunch), 16, INK, true), 0);
        String timestamp = LUNCH_DATE.format(Instant.ofEpochMilli(lunch.loggedAt()).atZone(ZoneId.systemDefault()));
        add(details, label(timestamp, 12, MUTED, false), 3);
        row.addView(label(currency(-lunch.cents()), 15, INK, true));
        return row;
    }

    private void openAmountForm(boolean editAllowance, String draft) {
        if (busy || today == null || (!editAllowance && today.allowance() == null)) {
            return;
        }
        int title = editAllowance
                ? (today.allowance() == null ? R.string.set_allowance : R.string.edit_allowance)
                : R.string.log_lunch;
        LinearLayout fields = column();
        fields.setPadding(dp(24), dp(12), dp(24), 0);
        if (!editAllowance || today.allowance() != null) {
            add(fields, label(getString(editAllowance ? R.string.allowance_help : R.string.lunch_help),
                    15, MUTED, false), 0);
        }

        EditText amount = new EditText(this);
        amount.setId(View.generateViewId());
        TextView amountLabel = label(getString(R.string.amount), 13, INK, true);
        amountLabel.setLabelFor(amount.getId());
        add(fields, amountLabel, 14);
        amount.setSingleLine(true);
        amount.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        amount.setImeOptions(EditorInfo.IME_ACTION_DONE);
        amount.setHint(R.string.amount_hint);
        amount.setTextSize(24);
        amount.setMinHeight(dp(54));
        amount.setSelectAllOnFocus(draft == null);
        if (draft != null) {
            amount.setText(draft);
            amount.setSelection(amount.length());
        } else if (editAllowance && today.allowance() != null) {
            amount.setText(BigDecimal.valueOf(today.allowance(), 2).stripTrailingZeros().toPlainString());
        }
        add(fields, amount, 2);

        AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle(title)
                .setView(fields)
                .setNegativeButton(R.string.cancel, null)
                .setPositiveButton(R.string.save, null)
                .create();
        formAmount = amount;
        editingAllowance = editAllowance;
        dialog.setOnDismissListener(ignored -> {
            formAmount = null;
            editingAllowance = null;
        });
        amount.requestFocus();
        dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE
                | WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        dialog.show();
        Button save = dialog.getButton(AlertDialog.BUTTON_POSITIVE);
        save.setAllCaps(false);
        dialog.getButton(AlertDialog.BUTTON_NEGATIVE).setAllCaps(false);
        save.setOnClickListener(view -> {
            String entry = amount.getText().toString().trim().replace(',', '.');
            long cents = PESOS.matcher(entry).matches()
                    ? new BigDecimal(entry).movePointRight(2).longValueExact() : -1;
            if (cents < 0 || (!editAllowance && cents == 0)) {
                amount.setError(getString(editAllowance ? R.string.allowance_error : R.string.lunch_error));
                return;
            }
            dialog.dismiss();
            saveAmount(editAllowance, cents);
        });
        amount.setOnEditorActionListener((view, action, event) -> {
            if (action == EditorInfo.IME_ACTION_DONE) {
                save.performClick();
                return true;
            }
            return false;
        });
    }

    private void saveAmount(boolean editAllowance, long cents) {
        busy = true;
        render();
        DATABASE.execute(() -> {
            try {
                if (editAllowance) {
                    store.setAllowance(cents);
                } else {
                    store.logLunch(cents);
                }
                AllowanceStore.Today snapshot = store.readToday();
                runOnUiThread(() -> {
                    if (!isDestroyed() && !isFinishing()) {
                        today = snapshot;
                        busy = false;
                        render();
                    }
                });
            } catch (RuntimeException error) {
                Log.e("Tabi", "Could not save or reload allowance", error);
                runOnUiThread(() -> {
                    if (!isDestroyed() && !isFinishing()) {
                        Toast.makeText(this, R.string.save_error, Toast.LENGTH_LONG).show();
                        today = null;
                        busy = false;
                        loadToday(null);
                    }
                });
            }
        });
    }

    private String currency(long cents) {
        NumberFormat currency = NumberFormat.getCurrencyInstance(PHILIPPINES);
        currency.setCurrency(Currency.getInstance("PHP"));
        currency.setMinimumFractionDigits(cents % 100 == 0 ? 0 : 2);
        return currency.format(BigDecimal.valueOf(cents, 2));
    }

    private TextView label(String text, int size, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextSize(size);
        view.setTextColor(color);
        view.setIncludeFontPadding(false);
        view.setTypeface(Typeface.create(bold ? "sans-serif-medium" : "sans-serif", Typeface.NORMAL));
        return view;
    }

    private TextView amountLabel(int maxSize, int minSize, int color) {
        TextView view = label("", maxSize, color, true);
        view.setMaxLines(1);
        view.setAutoSizeTextTypeUniformWithConfiguration(minSize, maxSize, 1, TypedValue.COMPLEX_UNIT_SP);
        return view;
    }

    private Button button(int text, int foreground, int background, int radius) {
        Button button = new Button(this);
        button.setText(text);
        button.setTextColor(foreground);
        button.setTextSize(14);
        button.setAllCaps(false);
        button.setLetterSpacing(0);
        button.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        button.setMinHeight(dp(48));
        button.setMinimumHeight(dp(48));
        button.setPadding(dp(14), dp(8), dp(14), dp(8));
        button.setStateListAnimator(null);
        button.setBackground(new RippleDrawable(ColorStateList.valueOf(0x3321342B),
                shape(background, radius), null));
        return button;
    }

    private GradientDrawable shape(int color, int radius) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(radius));
        return shape;
    }

    private LinearLayout column() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        return layout;
    }

    private LinearLayout row() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.HORIZONTAL);
        layout.setGravity(Gravity.CENTER_VERTICAL);
        return layout;
    }

    private void add(LinearLayout parent, View view, int top) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.topMargin = dp(top);
        parent.addView(view, params);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
