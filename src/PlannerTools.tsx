import { themedStyles, ThemedTextInput as TextInput } from './theme';
import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import {
  Keyboard, Modal, Platform, Pressable, Text, View,
} from 'react-native';
import type { Today } from './ledger';
import { addCustomCategory, addToIpon, allowanceBalance, releaseSetAside, saveSetAside, setFeaturedIpon,
  setNextBaon, setSchoolException, transferPocket } from './ledger';
import { chooseBackup, exportBackup, restoreBackup } from './backup';
import { dateFromKey, displayedIponGoal, pocketLabels, shiftDate, type Pocket, type SchoolException, type SetAsideKind } from './planning';
import { amount, parseAmount } from './presentation';
import { localDateKey } from './schoolWeek';
import { feedback, PressFeedback } from './motion';
import { TabiCalendar } from './TabiCalendar';
import { DialogBody } from './DialogBody';
import { ConfirmPanel } from './ConfirmPanel';
import { IponGoals } from './IponGoals';

const friendlyDate = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
const backupDate = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short' });

export const plannerTitles = {
  pace: 'Next baon date',
  setAsides: 'Reserves and Ipon',
  ipon: 'Ipon goals',
  pockets: 'Cash and GCash',
  exceptions: 'One-time school changes',
  categories: 'Spending categories',
  backup: 'Backup and restore',
};

export type PlannerTool = keyof typeof plannerTitles;
type Props = {
  tool: PlannerTool;
  today: Today;
  date: Date;
  freeToSpend: number | null;
  onClose: () => void;
  onChanged: () => Promise<void>;
  onRestored: () => void;
};

type CalendarRequest = {
  title: string;
  value: Date;
  minimum?: Date;
  maximum?: Date;
  onConfirm: (date: Date) => void;
};

const CalendarContext = createContext<((request: CalendarRequest) => void) | null>(null);

export function DateField({ value, onChange, label, minimum, maximum }: {
  value: string | null;
  onChange: (date: string) => void;
  label: string;
  minimum?: Date;
  maximum?: Date;
}) {
  const openCalendar = useContext(CalendarContext);
  const picked = value ? dateFromKey(value) : minimum ?? maximum ?? new Date();
  function open() {
    Keyboard.dismiss();
    openCalendar?.({
      title: label === 'Date' ? 'Choose date' : `${label} date`,
      value: picked,
      minimum,
      maximum,
      onConfirm: (day) => onChange(localDateKey(day)),
    });
  }
  return <Action label={value ? `${label} · ${friendlyDate.format(picked)}` : label} onPress={open} />;
}

export function Action({ label, onPress, primary = false, disabled = false }: {
  label: string; onPress: () => void; primary?: boolean; disabled?: boolean;
}) {
  const { styles } = useStyles();
  return (
    <PressFeedback accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} surface={[styles.action, primary && styles.primary]}>
      <Text style={[styles.actionText, primary && styles.primaryText]}>{label}</Text>
    </PressFeedback>
  );
}

export function ToolDialog({ title, onClose, children, footer, closeLabel = 'Done', panel }: {
  title?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; closeLabel?: string;
  panel?: { detail: ReactNode; compact?: { title: string; content: ReactNode } };
}) {
  const { styles } = useStyles();
  const [calendar, setCalendar] = useState<CalendarRequest | null>(null);
  function cancelDate() {
    setCalendar(null);
  }
  function renderHeading(text: string, label: string, pinned = false) {
    return (
      <View style={[styles.header, pinned && styles.panelHeader]}>
        <Text accessibilityRole="header" style={styles.title}>{text}</Text>
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.close}>
          <Text style={styles.actionText}>{label}</Text>
        </Pressable>
      </View>
    );
  }
  const heading = title && renderHeading(title, closeLabel, !!panel);
  const compact = panel?.compact && (
    <>
      {renderHeading(panel.compact.title, 'Cancel')}
      {panel.compact.content}
    </>
  );
  return (
    <Modal transparent onRequestClose={calendar ? cancelDate : onClose}>
      <DialogBody layout={[styles.layout, panel && !calendar && styles.panelLayout]} card={styles.dialog}
        footer={calendar ? undefined : footer}
        panel={panel && !calendar ? { header: heading, detail: panel.detail, compact } : undefined}>
        {calendar ? (
          <TabiCalendar {...calendar} onCancel={cancelDate}
            onConfirm={(picked) => {
              calendar.onConfirm(picked);
              setCalendar(null);
            }} />
        ) : (
          <CalendarContext.Provider value={setCalendar}>
            {!panel && heading}
            {children}
          </CalendarContext.Provider>
        )}
      </DialogBody>
    </Modal>
  );
}

function Field({ label, value, onChange, money = false, maxLength }: {
  label: string; value: string; onChange: (value: string) => void; money?: boolean; maxLength?: number;
}) {
  const { styles } = useStyles();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange}
        keyboardType={money ? 'decimal-pad' : 'default'} maxLength={maxLength ?? (money ? 10 : 45)}
        style={styles.input} />
    </View>
  );
}

export function PlannerTools({ tool, today, date, freeToSpend, onClose, onChanged, onRestored }: Props) {
  const { styles } = useStyles();
  const iponOnly = tool === 'ipon';
  const goals = today.setAsides.filter(({ kind }) => kind === 'goal');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState('');
  const [goalListNotice, setGoalListNotice] = useState('');
  const [restoreRequest, setRestoreRequest] = useState<Awaited<ReturnType<typeof chooseBackup>>>(null);
  const [paceDate, setPaceDate] = useState(today.period?.nextBaonOn ?? null);
  const [name, setName] = useState('');
  const [money, setMoney] = useState('');
  const [target, setTarget] = useState('');
  const [contributionGoalId, setContributionGoalId] = useState<number | null>(null);
  const [contribution, setContribution] = useState('');
  const contributionGoal = goals.find(({ id }) => id === contributionGoalId);
  const contributionCents = parseAmount(contribution);
  const freeAfterIpon = freeToSpend === null ? null : freeToSpend - (contributionCents ?? 0);
  const canContribute = !!contributionCents && freeAfterIpon !== null && freeAfterIpon >= 0;
  const [setAside, setSetAside] = useState<{ kind: SetAsideKind; id?: number } | null>(
    () => iponOnly && goals.length === 0 ? { kind: 'goal' } : null,
  );
  const [pocket, setPocket] = useState<Pocket>('cash');
  const tomorrow = shiftDate(date, 1);
  const [exceptionDate, setExceptionDate] = useState(localDateKey(tomorrow));
  const [exceptionMode, setExceptionMode] = useState<SchoolException['mode']>('release');
  const [exceptionReason, setExceptionReason] = useState<NonNullable<SchoolException['reason']>>('online');

  async function run(operation: () => Promise<void>, notice: string, refresh = true) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      await operation();
      if (refresh) {
        feedback('confirm');
        await onChanged();
      }
      setMessage(notice);
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Couldn’t save that change. Try again.');
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function editSetAside(kind: SetAsideKind, id?: number) {
    const item = today.setAsides.find((entry) => entry.id === id);
    setMessage('');
    setSetAside({ kind, id });
    setName(item?.name ?? '');
    setMoney(item ? String(item.cents / 100) : '');
    setTarget(item?.targetCents ? String(item.targetCents / 100) : '');
  }

  async function saveAllocation() {
    if (!setAside) return;
    const cents = money.trim() === '' ? 0 : parseAmount(money);
    const targetCents = setAside.kind === 'goal' ? parseAmount(target) : null;
    if (!name.trim() || cents === null || (setAside.kind === 'goal' && !targetCents)) {
      setMessage('Enter a name and valid amounts.');
      return;
    }
    Keyboard.dismiss();
    const saved = await run(
      () => saveSetAside({ name: name.trim(), cents, kind: setAside.kind, targetCents }, setAside.id),
      '',
    );
    if (saved) {
      setGoalListNotice('Set-aside saved.');
      setSetAside(null);
    }
  }

  function saveException() {
    const cents = exceptionMode === 'extra' ? parseAmount(money) : null;
    if (exceptionMode === 'extra' && cents === null) {
      setMessage('Enter the total fare for that day.');
      return;
    }
    if (exceptionDate < localDateKey(new Date())) {
      setMessage('Choose today or a future date.');
      return;
    }
    void run(() => setSchoolException(exceptionDate, exceptionMode, cents,
      exceptionMode === 'extra' ? null : exceptionReason), 'School exception saved.');
  }

  async function importFile() {
    await run(async () => {
      const backup = await chooseBackup();
      if (backup) setRestoreRequest(backup);
    }, '', false);
  }

  function closeContribution() {
    Keyboard.dismiss();
    setContributionGoalId(null);
    setContribution('');
  }

  function close() {
    if (lock.current) return;
    if (restoreRequest) {
      setMessage('');
      setRestoreRequest(null);
    } else if (contributionGoal) {
      setMessage('');
      closeContribution();
    } else if (setAside && (setAside.id !== undefined || goals.length > 0 || !iponOnly)) {
      Keyboard.dismiss();
      setMessage('');
      setSetAside(null);
    } else {
      onClose();
    }
  }

  if (restoreRequest) {
    const expenses = restoreRequest.data.lunches.length + restoreRequest.data.fare_payments.length;
    const saved = restoreRequest.createdAt === undefined
      ? 'Backup date unavailable' : `Saved ${backupDate.format(restoreRequest.createdAt)}`;
    return (
      <ToolDialog onClose={close}>
        <ConfirmPanel title="Restore this backup?" description="This replaces the records currently on this phone."
          details={`${saved} · ${expenses} ${expenses === 1 ? 'expense' : 'expenses'}`}
          icon="cloud-download-outline" cancelLabel="Cancel" confirmLabel="Restore" busyLabel="Restoring…"
          busy={busy} error={message} onCancel={close} onConfirm={() => void run(async () => {
            await restoreBackup(restoreRequest);
            onRestored();
          }, 'Backup restored.', false)} />
      </ToolDialog>
    );
  }

  const period = today.period;
  const gcash = period?.gcashCents ?? 0;
  const cash = period ? allowanceBalance(period) - gcash : 0;
  const status = (
    <>
      {message !== '' && <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>}
      {busy && <Text accessibilityLiveRegion="polite" style={styles.secondary}>Working…</Text>}
    </>
  );
  if (tool === 'setAsides' || iponOnly) {
    const editedGoal = setAside?.kind === 'goal' ? goals.find(({ id }) => id === setAside.id) : undefined;
    const pinned = editedGoal !== undefined && editedGoal.id === today.featuredIponId;
    const shown = editedGoal !== undefined && editedGoal.id === displayedIponGoal(goals, today.featuredIponId)?.id;
    const detail = contributionGoal ? (
      <>
        <View style={styles.goalSummary}>
          <Text style={styles.metric}>{contributionGoal.name}</Text>
          <Text style={styles.secondary}>{amount(contributionGoal.cents)} saved so far</Text>
        </View>
        <Field label="Amount to add" money value={contribution} onChange={(value) => {
          setContribution(value);
          setMessage('');
        }} />
        {freeAfterIpon === null ? (
          <Text style={styles.secondary}>Set your allowance before adding to Ipon.</Text>
        ) : (
          <View style={styles.preview}>
            <Text style={styles.label}>{contributionCents ? 'Free to spend after adding' : 'Free to spend now'}</Text>
            <Text style={styles.previewValue}>{amount(Math.max(0, freeAfterIpon))}</Text>
            {freeAfterIpon < 0 && (
              <Text style={styles.warning}>
                {contributionCents
                  ? `Choose up to ${amount(Math.max(0, freeToSpend ?? 0))} to keep your set-asides covered.`
                  : `${amount(-freeAfterIpon)} short of your set-asides.`}
              </Text>
            )}
          </View>
        )}
        {contribution.trim() !== '' && !contributionCents && (
          <Text style={styles.warning}>Enter an amount above ₱0 with up to two decimal places.</Text>
        )}
        <Action label="Confirm addition" primary disabled={busy || !canContribute} onPress={async () => {
          if (!canContribute || !contributionCents) return;
          Keyboard.dismiss();
          const saved = await run(() => addToIpon(contributionGoal.id, contributionCents), '');
          if (saved) {
            setGoalListNotice(`${amount(contributionCents)} added to ${contributionGoal.name}.`);
            closeContribution();
          }
        }} />
        {status}
      </>
    ) : null;
    const editor = setAside && (
      <>
        <Field label="Name" value={name} onChange={setName} />
        {setAside.kind === 'goal' ? (
          <View style={styles.row}>
            <View style={styles.amountField}><Field label="Saved so far" value={money} onChange={setMoney} money /></View>
            <View style={styles.amountField}><Field label="Target amount" value={target} onChange={setTarget} money /></View>
          </View>
        ) : <Field label="Amount to reserve" value={money} onChange={setMoney} money />}
        <Action label={setAside.kind === 'goal' ? 'Save Ipon goal' : 'Save reserve'}
          primary disabled={busy} onPress={saveAllocation} />
        {setAside.id !== undefined && (
          <View style={styles.editorLinks}>
            {editedGoal && (
              <Pressable accessibilityRole="button" disabled={busy} style={styles.editorLink} onPress={() => {
                Keyboard.dismiss();
                void run(() => setFeaturedIpon(pinned ? null : editedGoal.id),
                  pinned ? 'Today will pick a goal automatically.' : 'Goal shown on Today.');
              }}>
                <Text style={styles.actionText}>{pinned ? 'Unpin from Today' : shown ? 'Pin to Today' : 'Show on Today'}</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" disabled={busy} style={styles.editorLink} onPress={async () => {
              const id = setAside.id;
              if (id === undefined) return;
              Keyboard.dismiss();
              const released = await run(() => releaseSetAside(id), '');
              if (released) {
                setGoalListNotice('Set-aside released.');
                setSetAside(null);
              }
            }}>
              <Text style={styles.releaseLink}>{setAside.kind === 'goal' ? 'Release money and remove goal' : 'Release reserve'}</Text>
            </Pressable>
          </View>
        )}
        {status}
      </>
    );
    const editorTitle = setAside
      ? `${setAside.id === undefined ? 'New' : 'Edit'} ${setAside.kind === 'goal' ? 'Ipon goal' : 'reserve'}` : null;
    return (
      <ToolDialog title={contributionGoal ? 'Add to Ipon' : plannerTitles[tool]}
        onClose={close} closeLabel={detail ? 'Back' : 'Done'}
        panel={{ detail, compact: editorTitle ? { title: editorTitle, content: editor } : undefined }}
        footer={(
          <View style={styles.goalActions}>
            {goalListNotice !== '' && <Text accessibilityLiveRegion="polite" style={styles.message}>{goalListNotice}</Text>}
            <View style={styles.row}>
              {!iponOnly && <Action label="New reserve" disabled={busy} onPress={() => editSetAside('reserve')} />}
              <Action label="New Ipon goal" primary disabled={busy} onPress={() => editSetAside('goal')} />
            </View>
          </View>
        )}>
        {!iponOnly && today.setAsides.filter(({ kind }) => kind === 'reserve').map((item) => (
          <Action key={item.id} disabled={busy} label={`${item.name} · ${amount(item.cents)}`}
            onPress={() => editSetAside('reserve', item.id)} />
        ))}
        <IponGoals goals={goals} featuredId={today.featuredIponId} disabled={busy}
          onEdit={(id) => editSetAside('goal', id)}
          onAdd={(id) => {
            setMessage('');
            setContributionGoalId(id);
          }} />
      </ToolDialog>
    );
  }
  return (
    <ToolDialog title={plannerTitles[tool]} onClose={close}>
      {tool === 'pace' && (
        <>
          <Text style={styles.secondary}>Pick the day you expect more baon. Today will show a suggested amount to spend per day until then.</Text>
          <DateField value={paceDate} onChange={setPaceDate} label="Next baon" minimum={date} />
          <Action label="Save date" primary disabled={busy || !period || !paceDate} onPress={() => {
            if (period && paceDate) void run(() => setNextBaon(period.id, paceDate), 'Next baon date saved.');
          }} />
          {period?.nextBaonOn && <Action label="Clear date" disabled={busy} onPress={() => void run(async () => {
            await setNextBaon(period.id, null);
            setPaceDate(null);
          }, 'Next baon date cleared.')} />}
        </>
      )}

      {tool === 'pockets' && (
        <>
          <Text style={styles.metric}>Cash · {amount(cash)}</Text>
          <Text style={styles.metric}>GCash · {amount(gcash)}</Text>
          <Text style={styles.secondary}>Choose Cash or GCash when you log spending or add baon. Use a transfer when you move money between them.</Text>
          <Text style={styles.label}>Transfer between pockets</Text>
          <View style={styles.row}>
            <Action label={pocket === 'cash' ? '✓ Cash to GCash' : 'Cash to GCash'} onPress={() => setPocket('cash')} />
            <Action label={pocket === 'gcash' ? '✓ GCash to Cash' : 'GCash to Cash'} onPress={() => setPocket('gcash')} />
          </View>
          <Field label="Transfer amount" money value={money} onChange={setMoney} />
          <Action label="Record transfer" primary disabled={busy || !period} onPress={() => {
            const cents = parseAmount(money);
            if (!cents) { setMessage('Enter an amount above ₱0.'); return; }
            if (cents > (pocket === 'cash' ? cash : gcash)) {
              setMessage(`${pocketLabels[pocket]} has ${amount(pocket === 'cash' ? cash : gcash)} available.`);
              return;
            }
            void run(async () => { await transferPocket(pocket, cents); setMoney(''); }, 'Transfer recorded.');
          }} />
        </>
      )}

      {tool === 'exceptions' && (
        <>
          <Text style={styles.secondary}>Pick a date for an online class, cancellation, or extra campus day.</Text>
          {today.schoolExceptions.map((entry) => (
            <Action key={entry.dateKey} disabled={busy}
              label={`${friendlyDate.format(dateFromKey(entry.dateKey))} · ${entry.reason === 'online' ? 'Online class'
                : entry.reason === 'canceled' ? 'Class canceled' : exceptionLabel(entry.mode)}`}
              onPress={() => {
                setExceptionDate(entry.dateKey);
                setExceptionMode(entry.mode);
                setExceptionReason(entry.reason ?? 'online');
                setMoney(entry.fareCents === null ? '' : String(entry.fareCents / 100));
              }} />
          ))}
          <DateField value={exceptionDate} onChange={setExceptionDate} label="Date" minimum={date} />
          {(['release', 'keep', 'extra'] as const).map((mode) => (
            <Action key={mode} label={`${exceptionMode === mode ? '✓ ' : ''}${exceptionLabel(mode)}`}
              onPress={() => setExceptionMode(mode)} />
          ))}
          {exceptionMode !== 'extra' && (
            <View style={styles.row}>
              <Action label={`${exceptionReason === 'online' ? '✓ ' : ''}Online class`}
                onPress={() => setExceptionReason('online')} />
              <Action label={`${exceptionReason === 'canceled' ? '✓ ' : ''}Class canceled`}
                onPress={() => setExceptionReason('canceled')} />
            </View>
          )}
          {exceptionMode === 'extra' && <Field label="Total fare that day" money value={money} onChange={setMoney} />}
          <Action label="Save exception" primary disabled={busy} onPress={saveException} />
          {today.schoolExceptions.some((entry) => entry.dateKey === exceptionDate) && (
            <Action label="Remove this exception" disabled={busy}
              onPress={() => void run(() => setSchoolException(exceptionDate, null, null), 'School exception removed.')} />
          )}
        </>
      )}

      {tool === 'categories' && (
        <>
          <Text style={styles.secondary}>New categories appear when you log an expense.</Text>
          <Text style={styles.secondary}>{today.categories.map((entry) => entry.name).join(' · ')}</Text>
          <Field label="New category name" value={name} onChange={setName} />
          <Action label="Add category" primary disabled={busy || !name.trim()} onPress={() => void run(async () => {
            await addCustomCategory(name.trim());
            setName('');
          }, 'Category added. Set a usual price from Log an expense.')} />
        </>
      )}

      {tool === 'backup' && (
        <>
          <Text style={styles.secondary}>Save a backup file to your phone, or restore one you already saved.</Text>
          <Action label="Save backup file" primary disabled={busy}
            onPress={() => void run(() => exportBackup(Platform.OS === 'android'), 'Backup saved.', false)} />
          <Action label="Restore from file" disabled={busy} onPress={() => void importFile()} />
        </>
      )}
      {status}
    </ToolDialog>
  );
}

function exceptionLabel(mode: SchoolException['mode']) {
  if (mode === 'extra') return 'Extra campus day';
  return mode === 'keep' ? 'No campus · keep fare' : 'No campus · release fare';
}

const useStyles = themedStyles((colors) => ({
  layout: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  dialog: { width: '100%', maxWidth: 440, backgroundColor: colors.surface, borderRadius: 24, padding: 20, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  panelLayout: { paddingHorizontal: 14, paddingVertical: 18 },
  panelHeader: { paddingHorizontal: 16, paddingVertical: 6,
    borderBottomWidth: 1, borderBottomColor: colors.line },
  title: { color: colors.text, fontSize: 23, fontWeight: '700', flexShrink: 1 },
  close: { minHeight: 44, justifyContent: 'center', paddingLeft: 8 },
  action: { minHeight: 46, paddingVertical: 8, paddingHorizontal: 11, justifyContent: 'center',
    borderRadius: 11, backgroundColor: colors.tint, flexShrink: 1 },
  actionText: { color: colors.accent, fontSize: 15, fontWeight: '600' },
  primary: { backgroundColor: colors.primary },
  primaryText: { color: colors.onPrimary },
  field: { gap: 4 },
  amountField: { flex: 1, minWidth: 120 },
  editorLinks: { borderTopWidth: 1, borderTopColor: colors.line },
  editorLink: { minHeight: 44, justifyContent: 'center' },
  releaseLink: { color: colors.danger, fontSize: 14, fontWeight: '600' },
  label: { color: colors.text, fontSize: 14, fontWeight: '600' },
  input: { color: colors.text, fontSize: 17, minHeight: 48, paddingHorizontal: 12, borderRadius: 11,
    borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.background },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  goalActions: { gap: 6 },
  metric: { color: colors.text, fontSize: 18, fontWeight: '700' },
  secondary: { color: colors.muted, fontSize: 14, lineHeight: 19 },
  goalSummary: { padding: 14, gap: 4, backgroundColor: colors.background, borderRadius: 14 },
  preview: { backgroundColor: colors.tint, padding: 16, borderRadius: 14, gap: 5 },
  previewValue: { color: colors.text, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  warning: { color: colors.danger, fontSize: 14, lineHeight: 19 },
  message: { color: colors.accent, fontSize: 14, fontWeight: '600' },
}));
