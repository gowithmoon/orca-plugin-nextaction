// The sequential switches (GLOSSARY: 顺序执行): on a parent task's box head
// (#220) and on a project box's head (#279, ADR 0030), one toggle button
// among the head's buttons, pressed while sequential is on. Switching on is
// refused for making a dependency cycle, told as in the task panel
// (task-map-edits.tsx). Verified by hand in Orca (docs/ARCHITECTURE.md §5).
import * as React from "react";
import type { Project } from "../../../domain/project/project";
import type { Task } from "../../../domain/task/task";
import { t } from "../../../shared/l10n/l10n";
import { useTaskMapEdits } from "./task-map-edits";

export function SequentialToggle(props: { task: Task }) {
  const { task } = props;
  const edits = useTaskMapEdits();
  if (!edits) return null;
  return (
    <SequentialSwitch
      on={task.sequential}
      tooltip={t("Subtasks one at a time, in note order")}
      onToggle={(on) => edits.setSequential(task.id, on)}
    />
  );
}

export function ProjectSequentialToggle(props: { project: Project }) {
  const { project } = props;
  const edits = useTaskMapEdits();
  if (!edits) return null;
  return (
    <SequentialSwitch
      on={project.sequential}
      tooltip={t(
        "Project root tasks under the project block one at a time, in note order",
      )}
      onToggle={(on) => edits.setProjectSequential(project.id, on)}
    />
  );
}

function SequentialSwitch(props: {
  on: boolean;
  tooltip: string;
  onToggle: (on: boolean) => Promise<unknown>;
}) {
  const { on, tooltip, onToggle } = props;
  const { Tooltip } = orca.components;
  const [busy, setBusy] = React.useState(false);
  return (
    <Tooltip text={tooltip}>
      <button
        type="button"
        className="nextaction-task-card-button nextaction-task-card-extra nextaction-task-map-sequential"
        data-on={on || undefined}
        aria-pressed={on}
        aria-label={t("Sequential")}
        disabled={busy}
        onClick={(event) => {
          // Not a click on the card or the head: that opens a panel.
          event.stopPropagation();
          setBusy(true);
          void onToggle(!on).finally(() => setBusy(false));
        }}
      >
        <i className="ti ti-list-numbers" aria-hidden="true" />
      </button>
    </Tooltip>
  );
}
