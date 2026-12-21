// The task panel's field controls (#35 "任务属性面板"): status buttons,
// seven-cell ratings, dates and the note. Each change is one write. Verified
// by hand in Orca (docs/ARCHITECTURE.md §5).
import * as React from "react";
import type { RecurrenceRead } from "../../domain/recurrence/recurrence";
import type {
  CalendarDate,
  DependencyMode,
  Rating,
  TaskStatus,
} from "../../domain/task/task";
import { defaultRating, ratings, taskStatuses } from "../../domain/task/task";
import { t } from "../../shared/l10n/l10n";
import { ruleText } from "../../shared/l10n/recurrence-text";
import { formatDate } from "../components/format";
import { DatePicker } from "../components/popup-controls";
import { readFailureText } from "../components/read-failure";
import { statusLabel } from "../components/status-label";
import { statusIcons } from "../task-menu/status-icons";

/** A labelled field: label to the left on a wide panel, above it otherwise (CSS). */
export function Field(props: {
  label: string;
  /** Labels the control group, e.g. a radio group's `aria-labelledby`. */
  labelId: string;
  /** What the field means, shown on the icon beside the label. */
  hint?: string;
  children: React.ReactNode;
}) {
  const { Tooltip } = orca.components;
  return (
    <div className="nextaction-task-field">
      <div className="nextaction-task-field-label" id={props.labelId}>
        {props.label}
        {props.hint && (
          <Tooltip text={props.hint}>
            <i
              className="ti ti-info-circle nextaction-field-hint"
              role="img"
              aria-label={props.hint}
            />
          </Tooltip>
        )}
      </div>
      <div className="nextaction-task-field-control">{props.children}</div>
    </div>
  );
}

/**
 * Six buttons in the status colours; the current one stands out. None does
 * while the notes hold an empty or unknown status (`markedStatus`).
 */
export function StatusField(props: {
  labelId: string;
  status: TaskStatus | undefined;
  onChange: (status: TaskStatus) => void;
}) {
  return (
    <fieldset
      className="nextaction-status-buttons"
      aria-labelledby={props.labelId}
    >
      {taskStatuses.map((status) => {
        const icon = statusIcons[status];
        const current = status === props.status;
        return (
          <button
            key={status}
            type="button"
            aria-pressed={current}
            className="nextaction-status-button"
            data-current={current || undefined}
            style={
              {
                "--nextaction-status-color": icon.color,
              } as React.CSSProperties
            }
            // Choosing the current status writes nothing.
            onClick={() => current || props.onChange(status)}
          >
            <i className={icon.className} aria-hidden="true" />
            <span className="nextaction-status-button-label">
              {statusLabel(status)}
            </span>
          </button>
        );
      })}
    </fieldset>
  );
}

/** Seven cells; the chosen level's name beside them, the default 4 marked. */
export function RatingField(props: {
  labelId: string;
  value: Rating;
  name: (level: Rating) => string;
  onChange: (level: Rating) => void;
}) {
  const { Tooltip } = orca.components;
  return (
    <div className="nextaction-rating">
      <fieldset
        className="nextaction-rating-cells"
        aria-labelledby={props.labelId}
      >
        {ratings.map((level) => {
          const hint = t("${value} · ${name}", {
            value: String(level),
            name: props.name(level),
          });
          return (
            <Tooltip key={level} text={hint}>
              <button
                type="button"
                aria-pressed={level === props.value}
                aria-label={hint}
                className="nextaction-rating-cell"
                data-filled={level <= props.value || undefined}
                data-current={level === props.value || undefined}
                data-default={level === defaultRating || undefined}
                onClick={() => level === props.value || props.onChange(level)}
              />
            </Tooltip>
          );
        })}
      </fieldset>
      <span className="nextaction-rating-name">{props.name(props.value)}</span>
    </div>
  );
}

export function toCalendarDate(date: Date): CalendarDate {
  // The picker gives a local date; only its local year, month and day count (ADR 0012).
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  };
}

export function toLocalDate(date: CalendarDate): Date {
  return new Date(date.year, date.month - 1, date.day);
}

/**
 * A date with Orca's date picker, its weekday beside it, and a clear button.
 * `overdue` shows it in red.
 */
export function DateField(props: {
  labelId: string;
  value: CalendarDate | null;
  today: CalendarDate;
  overdue?: boolean;
  onChange: (date: CalendarDate | null) => void;
}) {
  const { Button } = orca.components;
  const [picking, setPicking] = React.useState(false);
  // A wrapper element anchors the picker: whether Orca's Button forwards a ref is unknown.
  const anchor = React.useRef<HTMLSpanElement>(null);
  const { value } = props;
  const valueId = `${props.labelId}-value`;

  return (
    <div className="nextaction-date-field">
      <span ref={anchor} className="nextaction-date-trigger">
        <Button
          id={valueId}
          className="nextaction-date-button"
          variant="outline"
          // Named by the field label and the date it shows.
          aria-labelledby={`${props.labelId} ${valueId}`}
          aria-haspopup="dialog"
          aria-expanded={picking}
          data-overdue={props.overdue || undefined}
          data-empty={value ? undefined : true}
          onClick={() => setPicking((open) => !open)}
        >
          <i className="ti ti-calendar" aria-hidden="true" />
          {value ? formatDate(value, props.today) : t("Not set")}
        </Button>
      </span>
      {props.overdue && (
        <span className="nextaction-property-overdue">{t("Overdue")}</span>
      )}
      {value && (
        <Button
          variant="plain"
          aria-label={t("Clear date")}
          title={t("Clear date")}
          onClick={() => props.onChange(null)}
        >
          <i className="ti ti-x" aria-hidden="true" />
        </Button>
      )}
      {picking && (
        <DatePicker
          mode="date"
          // The picker needs a date: an empty value starts on today.
          value={toLocalDate(value ?? props.today)}
          refElement={anchor}
          visible={true}
          onClose={() => setPicking(false)}
          onChange={(picked) => {
            setPicking(false);
            if (!(picked instanceof Date)) return;
            const date = toCalendarDate(picked);
            const same =
              value &&
              value.year === date.year &&
              value.month === date.month &&
              value.day === date.day;
            if (!same) props.onChange(date);
          }}
        />
      )}
    </div>
  );
}

/**
 * The note: one line is saved on Enter; several lines (`multiline`) take
 * Enter as a new line. Either is saved when it loses focus or the panel is
 * left, then "Saved" shows briefly; a failed save shows what the notes hold again.
 * While it has focus, what the notes hold does not replace what is being
 * typed. Leaving the panel with unsaved text saves it when `saveOnLeave()`
 * allows (not after the task went away, nor while the plugin unloads).
 */
export function NoteField(props: {
  labelId: string;
  note: string | null;
  /** Resolves to whether the write succeeded. */
  onSave: (note: string | null) => Promise<boolean>;
  saveOnLeave: () => boolean;
  /** Defaults to the note's own hint (a text custom property passes its own). */
  placeholder?: string;
  /**
   * Several lines (a project's goal, #232): Enter starts a new line, and
   * only leaving the field saves.
   */
  multiline?: boolean;
}) {
  const { CompositionInput, CompositionTextArea } = orca.components;
  const fromNotes = props.note ?? "";
  const [draft, setDraft] = React.useState(fromNotes);
  const focused = React.useRef(false);
  /** What was last read or written, so one edit is written once. */
  const saved = React.useRef(fromNotes);
  /** Counts saves: each one restarts the "Saved" fade-out (a CSS animation, no timer). */
  const [savedCount, setSavedCount] = React.useState(0);

  const latestFromNotes = React.useRef(fromNotes);
  latestFromNotes.current = fromNotes;
  // The notes changed (e.g. elsewhere): show it, unless the user is typing.
  React.useEffect(() => {
    if (focused.current) return;
    saved.current = fromNotes;
    setDraft(fromNotes);
  }, [fromNotes]);

  const save = React.useCallback(
    async (text: string) => {
      if (text === saved.current) return;
      saved.current = text;
      if (await props.onSave(text === "" ? null : text)) {
        setSavedCount((count) => count + 1);
        return;
      }
      // Not saved: show what the notes hold (#35 story 76), so the text
      // typed is not taken for saved, nor written again on the next blur.
      saved.current = latestFromNotes.current;
      setDraft(latestFromNotes.current);
    },
    [props.onSave],
  );

  // Leaving with unsaved text (Esc, the close button, a click outside,
  // another task) still saves it; unmounting during unload does not.
  const latest = React.useRef({ draft, save, saveOnLeave: props.saveOnLeave });
  latest.current = { draft, save, saveOnLeave: props.saveOnLeave };
  React.useEffect(
    () => () => {
      const { draft: text, save: write, saveOnLeave } = latest.current;
      if (text !== saved.current && saveOnLeave()) void write(text);
    },
    [],
  );

  const onFocus = () => {
    focused.current = true;
  };
  const onBlur = () => {
    focused.current = false;
    if (draft !== saved.current) {
      void save(draft);
      return;
    }
    // Nothing typed: show what the notes came to hold meanwhile.
    saved.current = latestFromNotes.current;
    setDraft(latestFromNotes.current);
  };
  const placeholder = props.placeholder;

  return (
    <div className="nextaction-note-field">
      {props.multiline ? (
        <CompositionTextArea
          aria-labelledby={props.labelId}
          placeholder={placeholder}
          rows={3}
          value={draft}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
            setDraft(e.target.value)
          }
          onFocus={onFocus}
          onBlur={onBlur}
        />
      ) : (
        <CompositionInput
          aria-labelledby={props.labelId}
          placeholder={placeholder}
          value={draft}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setDraft(e.target.value)
          }
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
            // Enter that confirms an IME composition is not a save.
            if (e.nativeEvent.isComposing || e.key !== "Enter") return;
            e.preventDefault();
            void save(draft);
          }}
        />
      )}
      {savedCount > 0 && (
        <span key={savedCount} className="nextaction-note-saved" role="status">
          {t("Saved")}
        </span>
      )}
    </div>
  );
}

/** What the task panel's row shows for a task's rule as read. */
function recurrenceText(recurrence: RecurrenceRead): string {
  switch (recurrence.kind) {
    case "none":
      return t("Does not repeat");
    case "rule":
      return ruleText(recurrence.rule, t);
    case "unreadable":
      return t("Cannot be read (${reason})", {
        reason: readFailureText(recurrence.reason),
      });
  }
}

/**
 * Repeat (GLOSSARY: 重复规则, #95): the rule's summary ("每 2 周 · 按固定日程", or
 * "不重复"), as a button that opens the recurrence rule popup.
 */
export function RecurrenceField(props: {
  labelId: string;
  recurrence: RecurrenceRead;
  onOpen: () => void;
}) {
  const { Button } = orca.components;
  const valueId = `${props.labelId}-value`;
  return (
    <div className="nextaction-recurrence-field">
      <Button
        id={valueId}
        className="nextaction-recurrence-button"
        variant="outline"
        aria-labelledby={`${props.labelId} ${valueId}`}
        aria-haspopup="dialog"
        data-empty={props.recurrence.kind === "none" || undefined}
        data-unreadable={props.recurrence.kind === "unreadable" || undefined}
        onClick={props.onOpen}
      >
        <i className="ti ti-repeat" aria-hidden="true" />
        {recurrenceText(props.recurrence)}
      </Button>
    </div>
  );
}

/**
 * A recurring task not advanced (GLOSSARY: 未自动重复, #93): it was marked
 * done outside the plugin and did not advance. "Advance" moves it to the
 * next occurrence in one undo, recording no completion.
 */
export function NotAdvancedNotice(props: { onAdvance: () => void }) {
  const { Button } = orca.components;
  const why = t(
    "Marked done outside the plugin, so this recurring task did not advance.",
  );
  return (
    <div className="nextaction-not-advanced" role="status">
      <i className="ti ti-alert-triangle" aria-hidden="true" />
      <orca.components.Tooltip text={why}>
        <span className="nextaction-not-advanced-text">
          {t("Did not advance")}
        </span>
      </orca.components.Tooltip>
      <Button variant="outline" onClick={props.onAdvance}>
        {t("Advance")}
      </Button>
    </div>
  );
}

/**
 * Sequential (GLOSSARY: 顺序执行): Orca's switch, with what it does beside it.
 * Each change is one write, undone in Orca.
 */
export function SequentialField(props: {
  labelId: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const { Switch } = orca.components;
  return (
    <div className="nextaction-sequential-field">
      <Switch
        role="switch"
        aria-checked={props.on}
        aria-labelledby={props.labelId}
        on={props.on}
        onChange={(on) => {
          if (on !== props.on) props.onChange(on);
        }}
      />
    </div>
  );
}

/**
 * A choice shown as soon as it is made, while its write is under way. Given
 * the value from the notes, the control would show the new choice, fall back
 * to the old one until the notes are read again, then show the new one (the
 * dependency mode flickered so). It follows `value` again once no write is
 * under way; after a failed write it shows what the notes hold.
 */
function useChosen<T>(
  value: T,
  write: (next: T) => Promise<boolean>,
): [T, (next: T) => void] {
  const [shown, setShown] = React.useState(value);
  const writing = React.useRef(0);
  const latest = React.useRef(value);
  latest.current = value;
  React.useEffect(() => {
    if (writing.current === 0) setShown(value);
  }, [value]);
  const choose = (next: T) => {
    setShown(next);
    writing.current += 1;
    void write(next).then((written) => {
      writing.current -= 1;
      if (writing.current === 0 && !written) setShown(latest.current);
    });
  };
  return [shown, choose];
}

/**
 * Dependency mode (GLOSSARY: 依赖模式, #58): Orca's segmented control, all or
 * any. Choosing the current mode writes nothing; each change is one write,
 * undone in Orca.
 */
export function DependencyModeField(props: {
  labelId: string;
  mode: DependencyMode;
  /** Resolves to whether the write succeeded. */
  onChange: (mode: DependencyMode) => Promise<boolean>;
}) {
  const { Segmented } = orca.components;
  const [shown, choose] = useChosen(props.mode, props.onChange);
  const options: { value: DependencyMode; label: string }[] = [
    { value: "all", label: t("All") },
    { value: "any", label: t("Any") },
  ];
  return (
    <Segmented
      role="group"
      aria-labelledby={props.labelId}
      selected={shown}
      options={options}
      onChange={(value) => {
        const mode = options.find((option) => option.value === value)?.value;
        if (mode !== undefined && mode !== shown) choose(mode);
      }}
    />
  );
}

/**
 * Whole days typed into the dependency delay field (#77): empty clears it
 * (`null`), a whole number from 0 up is kept, anything else is refused
 * (`undefined`).
 */
function typedDays(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  if (!/^\d+$/.test(trimmed)) return undefined;
  return Number(trimmed);
}

/**
 * Dependency delay (GLOSSARY: 依赖延迟, #77): whole days, saved on Enter or
 * when it loses focus, each save one write undone in Orca. Empty clears it;
 * what is not a whole number from 0 up shows what the notes hold again.
 */
export function DependencyDelayField(props: {
  labelId: string;
  /** As read; 0 shows as empty. */
  days: number;
  onSave: (days: number | null) => void;
}) {
  const { Input } = orca.components;
  const fromNotes = props.days > 0 ? String(props.days) : "";
  const [draft, setDraft] = React.useState(fromNotes);
  const focused = React.useRef(false);
  // The notes changed (e.g. elsewhere): show it, unless the user is typing.
  React.useEffect(() => {
    if (!focused.current) setDraft(fromNotes);
  }, [fromNotes]);

  const save = () => {
    const days = typedDays(draft);
    // Not whole days, or no change: show what the notes hold, write nothing.
    if (days === undefined || (days ?? 0) === props.days) {
      setDraft(fromNotes);
      return;
    }
    props.onSave(days);
  };

  return (
    <div className="nextaction-delay-field">
      <Input
        type="number"
        min={0}
        step={1}
        inputMode="numeric"
        aria-labelledby={props.labelId}
        placeholder="0"
        value={draft}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
          setDraft(e.target.value)
        }
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          save();
        }}
        onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          save();
        }}
      />
      <span className="nextaction-delay-hint">{t("days")}</span>
    </div>
  );
}
