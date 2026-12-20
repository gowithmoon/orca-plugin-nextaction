// The project menu items of #144: the five project statuses, then "Mark
// reviewed" (#274), "Open project panel" (#232) and "Drop project" (#150).
// Verified by hand in Orca (docs/ARCHITECTURE.md §5).

import { NotAProjectError } from "../../application/ports/task-repository";
import type { ChangeProjectStatus } from "../../application/usecases/change-project-status";
import { DependencyCycleError } from "../../application/usecases/dependency-cycle-error";
import type {
  DropProject,
  ReadDropProjectPlan,
} from "../../application/usecases/drop-project";
import type {
  CanMarkProjectReviewed,
  MarkProjectReviewed,
} from "../../application/usecases/mark-project-reviewed";
import { type ProjectId, projectStatuses } from "../../domain/project/project";
import { describeError } from "../../shared/describe-error";
import { t } from "../../shared/l10n/l10n";
import { projectStatusLabel } from "../components/project-status-label";
import {
  createNotify,
  type Notify,
  notifyMarkProjectReviewedFailure,
  refusedCycleText,
} from "../notify";
import type { ProjectMenuItems } from "./menu-items";
import { projectStatusIcons } from "./project-status-icons";

/** Menu groups, lowest first. */
export const projectMenuGroups = {
  status: 10,
  /** "Mark reviewed" (#274). */
  review: 15,
  /** "Open project panel" (#232). */
  projectPanel: 20,
  /** "Drop project" (#150). */
  drop: 100,
} as const;

/**
 * Tells the user why an action on a project failed (the project menu, the
 * project row, the project panel): the block is no longer a project, a
 * refused dependency cycle (switching sequential on, ADR 0030) as a task's
 * is told, or anything else as an error with `failed(reason)`.
 */
export function notifyProjectActionFailure(
  notify: Notify,
  error: unknown,
  failed: (reason: string) => string,
): void {
  if (error instanceof NotAProjectError) {
    notify("warn", t("Nothing changed: the block is no longer a project."));
    return;
  }
  if (error instanceof DependencyCycleError) {
    notify("warn", refusedCycleText(error.cycle));
    return;
  }
  notify("error", failed(describeError(error)));
}

/**
 * "Mark reviewed" (GLOSSARY: 标记已回顾, #274), shown only for a project that
 * can be marked (not done, with a review interval or a review-on day it can
 * read). The tag menu and the project row share this registration.
 */
export function registerMarkProjectReviewedItem(
  items: ProjectMenuItems,
  deps: {
    canMarkProjectReviewed: CanMarkProjectReviewed;
    markProjectReviewed: MarkProjectReviewed;
    pluginName: string;
  },
): void {
  const notify = createNotify(deps.pluginName);
  items.register({
    id: "markReviewed",
    group: projectMenuGroups.review,
    order: 0,
    label: () => t("Mark reviewed"),
    icon: "ti ti-checks",
    isShownFor: deps.canMarkProjectReviewed,
    async run(project) {
      try {
        await deps.markProjectReviewed(project.id);
        notify("success", t("Marked reviewed"));
      } catch (error) {
        notifyMarkProjectReviewedFailure(notify, error);
      }
    },
  });
}

/**
 * "Open project panel" (GLOSSARY: 项目属性面板, #232), after the project
 * statuses and before "Drop project": the tag menu and the project row share
 * this registration, so both show it.
 */
export function registerProjectPanelItem(
  items: ProjectMenuItems,
  openProjectPanel: (projectId: ProjectId) => void,
): void {
  items.register({
    id: "projectPanel",
    group: projectMenuGroups.projectPanel,
    order: 0,
    label: () => t("Open project panel"),
    icon: "ti ti-list-details",
    async run(project) {
      openProjectPanel(project.id);
    },
  });
}

export function registerShareProjectItem(
  items: ProjectMenuItems,
  openProjectShare: (projectId: ProjectId) => void,
): void {
  items.register({
    id: "shareProject",
    group: projectMenuGroups.projectPanel,
    order: 1,
    label: () => t("Share"),
    async run(project) {
      openProjectShare(project.id);
    },
  });
}

/**
 * "Drop project" (GLOSSARY: 放弃项目, #150): asks with Orca's `ConfirmBox`
 * when open tasks go with it, naming how many; drops it at once when none
 * do. One undo brings everything back.
 */
export function registerDropProjectItem(
  items: ProjectMenuItems,
  deps: {
    readDropProjectPlan: ReadDropProjectPlan;
    dropProject: DropProject;
    pluginName: string;
  },
): void {
  const notify = createNotify(deps.pluginName);
  items.register({
    id: "dropProject",
    group: projectMenuGroups.drop,
    order: 0,
    label: () => t("Drop project"),
    icon: "ti ti-trash",
    dangerous: true,
    async confirmation(project) {
      try {
        const plan = await deps.readDropProjectPlan(project.id);
        if (plan.openTasks === 0) return null;
        return t(
          'Drop project "${name}"? Its ${count} open tasks will be dropped too; done tasks are kept. You can undo it.',
          { name: plan.project.text, count: String(plan.openTasks) },
        );
      } catch (error) {
        notifyProjectActionFailure(notify, error, (reason) =>
          t("Could not drop the project: ${reason}", { reason }),
        );
        throw error;
      }
    },
    async run(project) {
      try {
        // The tasks are worked out again: the plan may be stale by now.
        await deps.dropProject(project.id);
        notify("info", t("Project dropped"));
      } catch (error) {
        notifyProjectActionFailure(notify, error, (reason) =>
          t("Could not drop the project: ${reason}", { reason }),
        );
      }
    },
  });
}

export function registerBuiltinProjectMenuItems(
  items: ProjectMenuItems,
  deps: { changeProjectStatus: ChangeProjectStatus; pluginName: string },
): void {
  const notify = createNotify(deps.pluginName);
  // As the task menu's statuses: one entry naming the current project
  // status opens the five.
  items.registerSubmenu(projectMenuGroups.status, {
    label: (project) =>
      t("Project status: ${status}", {
        status: projectStatusLabel(project.status),
      }),
    icon: (project) => projectStatusIcons[project.status].className,
  });
  projectStatuses.forEach((status, index) => {
    items.register({
      id: `projectStatus.${status}`,
      group: projectMenuGroups.status,
      order: index,
      label: () => projectStatusLabel(status),
      icon: projectStatusIcons[status].className,
      isCurrent: (project) => project.status === status,
      // Success says nothing: the icon changes. Done leaves the tasks as
      // they are (GLOSSARY: 项目状态).
      async run(project) {
        try {
          await deps.changeProjectStatus(project.id, status);
        } catch (error) {
          notifyProjectActionFailure(notify, error, (reason) =>
            t("Could not change the project status: ${reason}", { reason }),
          );
        }
      },
    });
  });
}
