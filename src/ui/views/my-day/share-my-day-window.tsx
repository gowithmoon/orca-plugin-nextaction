import * as React from "react";
import { applyShareEdits } from "../../../application/share/share-edits";
import type {
  MyDayShareItem,
  MyDayShareSnapshot,
} from "../../../application/share/share-snapshot";
import {
  formatShareText,
  shareTextLines,
} from "../../../application/share/share-text";
import type { ReadMyDayShare } from "../../../application/usecases/read-my-day-share";
import type { WriteShareToJournal } from "../../../application/usecases/write-share-to-journal";
import { describeError } from "../../../shared/describe-error";
import { t } from "../../../shared/l10n/l10n";
import type { MemoryStore } from "../../components/memory-store";
import {
  PluginWindow,
  WindowFooter,
  WindowHeader,
  WindowSpacer,
} from "../../components/plugin-window";
import { useReadMyDayShare } from "../../hooks/use-read-my-day-share";
import { useWriteShareToJournal } from "../../hooks/use-write-share-to-journal";
import { type Notify, notifyActionFailure } from "../../notify";
import type { ShareCardTheme } from "../../share/share-card";
import { copyShareImage } from "../../share/share-card-png";
import {
  type ShareFormat,
  ShareFormatSwitch,
} from "../../share/share-format-switch";
import { MyDayShareCard } from "./my-day-share-card";

export function ShareMyDayWindow(props: {
  readMyDayShare: ReadMyDayShare;
  shareCardTheme: MemoryStore<ShareCardTheme>;
  writeShareToJournal: WriteShareToJournal;
  notify: Notify;
  onClose: () => void;
}) {
  const { Button } = orca.components;
  const readMyDayShare = useReadMyDayShare(props);
  const writeShareToJournal = useWriteShareToJournal(props);
  const theme = React.useSyncExternalStore(
    props.shareCardTheme.subscribe,
    props.shareCardTheme.current,
  );
  const cardRef = React.useRef<HTMLElement>(null);
  const [format, setFormat] = React.useState<ShareFormat>("image");
  const [snapshot, setSnapshot] = React.useState<MyDayShareSnapshot>();
  const [title, setTitle] = React.useState("");
  const [note, setNote] = React.useState("");
  const [hidden, setHidden] = React.useState<ReadonlySet<number>>(
    () => new Set(),
  );
  const [notice, setNotice] = React.useState("");
  const [failure, setFailure] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const busyNow = React.useRef(false);
  const closed = React.useRef(false);
  const titleId = React.useId();

  React.useEffect(() => {
    let mounted = true;
    void readMyDayShare().then(
      (read) => {
        if (mounted) {
          setSnapshot(read);
          setTitle(read.defaultTitle);
        }
      },
      (error: unknown) => {
        if (mounted)
          setFailure(
            t("Failed to load: ${reason}", { reason: describeError(error) }),
          );
      },
    );
    return () => {
      mounted = false;
    };
  }, [readMyDayShare]);

  const edited = React.useMemo(
    () =>
      snapshot &&
      applyShareEdits(snapshot, { hiddenTaskIds: hidden, title, note }),
    [snapshot, hidden, title, note],
  );
  const hide = (id: number) =>
    setHidden((current) => new Set([...current, id]));
  const restore = (id: number) =>
    setHidden((current) => new Set([...current].filter((item) => item !== id)));
  const close = () => {
    if (closed.current) return;
    closed.current = true;
    props.onClose();
  };
  const beginAction = () => {
    busyNow.current = true;
    setBusy(true);
    setNotice("");
    setFailure("");
  };
  const finishAction = () => {
    busyNow.current = false;
    setBusy(false);
  };
  const copy = async () => {
    if (!edited || busyNow.current) return;
    beginAction();
    try {
      if (format === "image") {
        if (!cardRef.current)
          throw new Error(t("The share card is not visible."));
        await copyShareImage(cardRef.current);
      } else {
        if (!navigator.clipboard?.writeText)
          throw new Error(t("The text clipboard is not available."));
        await navigator.clipboard.writeText(formatShareText(edited, t));
      }
      setNotice(t("Copied"));
    } catch (error) {
      setFailure(
        t("Could not copy: ${reason}", { reason: describeError(error) }),
      );
    } finally {
      finishAction();
    }
  };
  const journalUnavailable =
    format === "image"
      ? t("Switch to text to write this share to the journal.")
      : undefined;
  const write = async () => {
    if (!edited || busyNow.current || journalUnavailable) return;
    beginAction();
    try {
      await writeShareToJournal(edited);
      props.notify("success", t("The share was written to today's journal"));
      close();
    } catch (error) {
      notifyActionFailure(props.notify, error, (reason) =>
        t("Could not write the share to the journal: ${reason}", { reason }),
      );
    } finally {
      finishAction();
    }
  };
  const renderItem = (item: MyDayShareItem, line: string) => (
    <li className="nextaction-share-item" key={item.taskId}>
      <span>{line}</span>
      <button
        type="button"
        aria-label={t("Hide ${name}", { name: item.name })}
        onClick={() => hide(item.taskId)}
      >
        ×
      </button>
    </li>
  );
  const renderLines = (lines: ReturnType<typeof shareTextLines>) => {
    const occurrences = new Map<string, number>();
    return lines.map((line) => {
      const base =
        line.taskId === undefined ? `text-${line.text}` : `task-${line.taskId}`;
      const occurrence = occurrences.get(base) ?? 0;
      occurrences.set(base, occurrence + 1);
      const key = `${base}-${occurrence}`;
      if (line.taskId !== undefined) {
        const item = snapshot?.sections
          .flatMap((section) => section.items)
          .find((entry) => entry.taskId === line.taskId);
        return item ? (
          <React.Fragment key={key}>
            {renderItem(item, line.text)}
          </React.Fragment>
        ) : null;
      }
      return line.text === "" ? (
        <div className="nextaction-share-gap" key={key} />
      ) : (
        <div key={key}>{line.text}</div>
      );
    });
  };

  return (
    <PluginWindow
      label={t("Share My Day")}
      className="nextaction-share-window"
      onClose={close}
      onKeyDown={(event) => {
        if (event.key === "Enter" && event.target instanceof HTMLInputElement)
          event.preventDefault();
      }}
    >
      <WindowHeader
        title={t("Share My Day")}
        titleId={titleId}
        onClose={close}
      />
      <ShareFormatSwitch format={format} onChange={setFormat} />
      <div className="nextaction-share-body">
        {!snapshot || !edited ? (
          <div role={failure ? "alert" : "status"}>
            {failure || t("Loading the share preview")}
          </div>
        ) : (
          <>
            {format === "image" ? (
              <section
                className="nextaction-share-image-preview"
                aria-label={t("Image preview")}
              >
                <MyDayShareCard
                  snapshot={edited}
                  theme={theme}
                  cardRef={cardRef}
                  onHide={hide}
                />
              </section>
            ) : (
              <section
                className="nextaction-share-preview"
                aria-label={t("Text preview")}
              >
                {renderLines(shareTextLines(edited, t))}
              </section>
            )}
            <div className="nextaction-share-controls">
              <label>
                {t("Title")}
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>
              <label>
                {t("Note (optional)")}
                <input
                  value={note}
                  placeholder={t("Add a note under the title")}
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
              <div className="nextaction-share-hidden">
                <span>
                  {hidden.size
                    ? t("Hidden items")
                    : t("Hide any tasks you do not want to share.")}
                </span>
                {[...hidden].map((id) => {
                  const item = snapshot.sections
                    .flatMap((section) => section.items)
                    .find((entry) => entry.taskId === id);
                  return item ? (
                    <span className="nextaction-share-chip" key={id}>
                      {item.name}
                      <button type="button" onClick={() => restore(id)}>
                        {t("Restore")}
                      </button>
                    </span>
                  ) : null;
                })}
              </div>
            </div>
          </>
        )}
      </div>
      <WindowFooter>
        {notice && <div role="status">{notice}</div>}
        {failure && snapshot && <div role="alert">{failure}</div>}
        <WindowSpacer />
        <span title={journalUnavailable}>
          <button
            type="button"
            disabled={!snapshot || busy || journalUnavailable !== undefined}
            onClick={() => void write()}
          >
            {t("Write to today's journal")}
          </button>
        </span>
        <Button
          variant="solid"
          disabled={!edited || busy}
          onClick={() => void copy()}
        >
          {format === "image" ? t("Copy image") : t("Copy text")}
        </Button>
      </WindowFooter>
    </PluginWindow>
  );
}
