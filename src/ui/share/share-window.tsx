import * as React from "react";
import { NotATaskError } from "../../application/ports/task-repository";
import {
  applyShareEdits,
  type EditedShareSnapshot,
} from "../../application/share/share-edits";
import { shareName } from "../../application/share/share-format";
import type {
  ShareItem,
  ShareSnapshot,
} from "../../application/share/share-snapshot";
import {
  formatShareText,
  shareTextLines,
} from "../../application/share/share-text";
import type { TaskId } from "../../domain/task/task";
import { describeError } from "../../shared/describe-error";
import { t } from "../../shared/l10n/l10n";
import {
  PluginWindow,
  WindowFooter,
  WindowHeader,
  WindowSpacer,
} from "../components/plugin-window";
import { useWriteShareToJournal } from "../hooks/use-write-share-to-journal";
import { notifyActionFailure } from "../notify";
import type { ShareCardTheme } from "./share-card";
import { copyShareImage, renderShareCardPng } from "./share-card-png";
import type { ShareDeps } from "./share-deps";
import { type ShareFormat, ShareFormatSwitch } from "./share-format-switch";

export function ShareWindow<Snapshot extends ShareSnapshot>(props: {
  windowTitle: string;
  readShare: () => Promise<Snapshot>;
  share: ShareDeps;
  canHideTasks?: boolean;
  renderCard: (props: {
    snapshot: EditedShareSnapshot<Snapshot["kind"]>;
    theme: ShareCardTheme;
    watermark: boolean;
    cardRef: React.Ref<HTMLElement>;
    onHide: (id: TaskId) => void;
  }) => React.ReactNode;
  onClose: () => void;
}) {
  const { Button, CompositionInput, Switch } = orca.components;
  const { share } = props;
  const writeShareToJournal = useWriteShareToJournal(share.shareJournal);
  const readOnOpen = React.useRef(props.readShare);
  const pendingRead = React.useRef<Promise<Snapshot>>();
  const theme = React.useSyncExternalStore(
    share.shareCardTheme.subscribe,
    share.shareCardTheme.current,
  );
  const watermark = React.useSyncExternalStore(
    share.shareWatermark.subscribe,
    share.shareWatermark.current,
  );
  const includeCustomProperties = React.useSyncExternalStore(
    share.shareCustomProperties.subscribe,
    share.shareCustomProperties.current,
  );
  const cardRef = React.useRef<HTMLElement>(null);
  const [format, setFormat] = React.useState<ShareFormat>("image");
  const [snapshot, setSnapshot] = React.useState<Snapshot>();
  const [title, setTitle] = React.useState("");
  const [shareNote, setShareNote] = React.useState("");
  const [hidden, setHidden] = React.useState<ReadonlySet<TaskId>>(
    () => new Set(),
  );
  const [notice, setNotice] = React.useState("");
  const [failure, setFailure] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const busyNow = React.useRef(false);
  const closed = React.useRef(false);
  const titleId = React.useId();
  const titleInputId = React.useId();
  const shareNoteInputId = React.useId();
  const watermarkLabelId = React.useId();
  const customPropertiesLabelId = React.useId();

  React.useEffect(() => {
    let mounted = true;
    pendingRead.current ??= (async () => readOnOpen.current())();
    void pendingRead.current.then(
      (read) => {
        if (mounted) {
          setSnapshot(read);
          setTitle(read.defaultTitle);
        }
      },
      (error: unknown) => {
        if (!mounted) return;
        const reason =
          error instanceof NotATaskError
            ? t("Block ${id} is not a task.", { id: String(error.id) })
            : describeError(error);
        setFailure(t("Failed to load: ${reason}", { reason }));
      },
    );
    return () => {
      mounted = false;
    };
  }, []);

  const edited = React.useMemo(
    () =>
      snapshot &&
      applyShareEdits(snapshot, {
        hiddenTaskIds: hidden,
        title,
        shareNote,
        includeCustomProperties,
      }),
    [snapshot, hidden, title, shareNote, includeCustomProperties],
  );
  const clearFeedback = () => {
    setNotice("");
    setFailure("");
  };
  const hide = (id: TaskId) => {
    clearFeedback();
    setHidden((current) => new Set([...current, id]));
  };
  const restore = (id: TaskId) => {
    clearFeedback();
    setHidden((current) => new Set([...current].filter((item) => item !== id)));
  };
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
  const readPng = async () => {
    if (!cardRef.current) throw new Error(t("The share card is not visible."));
    return (await renderShareCardPng(cardRef.current)).arrayBuffer();
  };
  const write = async () => {
    if (!edited || busyNow.current) return;
    beginAction();
    try {
      await writeShareToJournal(
        edited,
        format === "image" ? readPng : undefined,
      );
      share.notify("success", t("The share was written to today's journal"));
      close();
    } catch (error) {
      notifyActionFailure(share.notify, error, (reason) =>
        t("Could not write the share to the journal: ${reason}", { reason }),
      );
    } finally {
      finishAction();
    }
  };
  const items =
    snapshot?.sections.flatMap<ShareItem>((section) => section.items) ?? [];
  const renderItem = (item: ShareItem, line: string) => (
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
        const item = items.find((entry) => entry.taskId === line.taskId);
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

  const showCustomProperties =
    snapshot?.kind === "task" && snapshot.customProperties.length > 0;

  return (
    <PluginWindow
      label={props.windowTitle}
      className="nextaction-share-window"
      onClose={close}
      onKeyDown={(event) => {
        if (event.key === "Enter" && event.target instanceof HTMLInputElement)
          event.preventDefault();
      }}
    >
      <WindowHeader
        title={props.windowTitle}
        titleId={titleId}
        onClose={close}
      />
      <div className="nextaction-share-toolbar">
        <ShareFormatSwitch
          format={format}
          onChange={(value) => {
            clearFeedback();
            setFormat(value);
          }}
        />
        {(format === "image" || showCustomProperties) && (
          <div className="nextaction-share-options">
            {format === "image" && (
              <div className="nextaction-share-option">
                <span id={watermarkLabelId}>{t("Watermark")}</span>
                <Switch
                  role="switch"
                  aria-labelledby={watermarkLabelId}
                  aria-checked={watermark}
                  on={watermark}
                  onChange={(enabled) => {
                    clearFeedback();
                    share.shareWatermark.set(enabled);
                  }}
                />
              </div>
            )}
            {showCustomProperties && (
              <div className="nextaction-share-option">
                <span id={customPropertiesLabelId}>
                  {t("Custom properties")}
                </span>
                <Switch
                  role="switch"
                  aria-labelledby={customPropertiesLabelId}
                  aria-checked={includeCustomProperties}
                  on={includeCustomProperties}
                  onChange={(enabled) => {
                    clearFeedback();
                    share.shareCustomProperties.set(enabled);
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>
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
                {props.renderCard({
                  snapshot: edited,
                  theme,
                  watermark,
                  cardRef,
                  onHide: hide,
                })}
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
              <label htmlFor={titleInputId}>
                {t("Title")}
                <CompositionInput
                  id={titleInputId}
                  value={title}
                  onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                    clearFeedback();
                    setTitle(event.target.value);
                  }}
                />
              </label>
              <label htmlFor={shareNoteInputId}>
                {t("Note (optional)")}
                <CompositionInput
                  id={shareNoteInputId}
                  value={shareNote}
                  placeholder={t("Custom text under the title")}
                  onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                    clearFeedback();
                    setShareNote(event.target.value);
                  }}
                />
              </label>
              {props.canHideTasks !== false && hidden.size > 0 && (
                <div className="nextaction-share-hidden">
                  <span>{t("Hidden items")}</span>
                  {[...hidden].map((id) => {
                    const item = items.find((entry) => entry.taskId === id);
                    return item ? (
                      <span className="nextaction-share-chip" key={id}>
                        {item.name}
                        <button
                          type="button"
                          aria-label={t("Restore ${name}", {
                            name: shareName(item.name),
                          })}
                          onClick={() => restore(id)}
                        >
                          {t("Restore")}
                        </button>
                      </span>
                    ) : null;
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
      <WindowFooter>
        {notice && <div role="status">{notice}</div>}
        {failure && snapshot && <div role="alert">{failure}</div>}
        <WindowSpacer />
        <Button
          type="button"
          variant="outline"
          disabled={!edited || busy}
          onClick={() => void write()}
        >
          {t("Write to today's journal")}
        </Button>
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
