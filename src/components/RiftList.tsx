import {
  Action,
  ActionPanel,
  closeMainWindow,
  getApplications,
  getFrontmostApplication,
  Icon,
  type Image,
  Keyboard,
  List,
  popToRoot,
  PopToRootType,
  showHUD,
} from "@raycast/api";
import { usePromise } from "@raycast/utils";
import type { ReactNode } from "react";
import { rift, type RiftWindow, type Workspace } from "../lib/rift";
import { currentWindow } from "../lib/windows";

interface Snapshot {
  workspaces: Workspace[];
  current?: Workspace;
  source?: RiftWindow;
  previews: Map<string, RiftWindow>;
}

async function loadSnapshot(preview: boolean): Promise<Snapshot> {
  const [workspaces, frontmost] = await Promise.all([
    rift.workspaces(),
    preview
      ? getFrontmostApplication().catch((error) => {
          console.warn("Frontmost application unavailable", error);
          return undefined;
        })
      : undefined,
  ]);
  const current = workspaces.find((w) => w.is_focused);
  const previews = new Map<string, RiftWindow>();
  if (preview) {
    await Promise.all(
      workspaces.map(async (workspace) => {
        const focused = workspace.windows.find((w) => w.is_focused);
        if (focused) previews.set(workspace.id, focused);
        else if (!workspace.is_active && workspace.windows.length > 1) {
          try {
            const selected = await rift.selection(workspace);
            if (selected) previews.set(workspace.id, selected);
          } catch {
            console.warn("Rift layout preview unavailable for workspace", workspace.index);
          }
        }
      })
    );
  }
  return { workspaces, current, source: current && currentWindow(current, frontmost?.bundleId), previews };
}

async function appPaths() {
  const apps = await getApplications();
  return new Map(apps.map((app) => [app.bundleId, app.path]));
}

interface ListContext extends Snapshot {
  icon: (window: RiftWindow) => Image.ImageLike;
  refresh: () => void;
}

interface RiftListProps {
  preview?: boolean;
  placeholder: string;
  emptyTitle: string;
  children: (context: ListContext) => ReactNode;
}

export function RiftList({ preview = false, placeholder, emptyTitle, children }: RiftListProps) {
  const { data, isLoading, error, revalidate } = usePromise(loadSnapshot, [preview], {
    failureToastOptions: { title: "Could Not Load Rift Workspaces" },
  });
  const { data: paths } = usePromise(appPaths, [], {
    onError: (iconError) => console.warn("Application icons unavailable", iconError),
  });
  function icon(window: RiftWindow) {
    const fileIcon = window.bundle_id && paths?.get(window.bundle_id);
    return fileIcon ? { fileIcon } : Icon.AppWindow;
  }
  const refresh = () => void revalidate();
  return (
    <List
      isLoading={isLoading}
      searchBarPlaceholder={placeholder}
      filtering={{ keepSectionOrder: true }}
      actions={
        <ActionPanel>
          <RefreshAction refresh={refresh} />
        </ActionPanel>
      }
    >
      <List.EmptyView
        title={error ? "Could Not Load Rift" : isLoading ? "Loading Workspaces…" : emptyTitle}
        description={error?.message ?? (isLoading ? "" : "Try another search or press ⌘R to refresh.")}
        icon={error ? Icon.ExclamationMark : Icon.MagnifyingGlass}
      />
      {data && !error && children({ ...data, refresh, icon })}
    </List>
  );
}

export function RefreshAction({ refresh }: { refresh: () => void }) {
  return (
    <Action title="Refresh" icon={Icon.ArrowClockwise} shortcut={Keyboard.Shortcut.Common.Refresh} onAction={refresh} />
  );
}

type RiftActionProps = Omit<Action.Props, "onAction"> & { run: () => Promise<unknown> };

export function RiftAction({ run, ...props }: RiftActionProps) {
  async function perform() {
    // Let Raycast restore focus before asking Rift to change it. Keep this command alive until verification ends.
    await closeMainWindow({ clearRootSearch: true, popToRootType: PopToRootType.Suspended });
    try {
      await run();
    } catch (error) {
      await showHUD(error instanceof Error ? error.message : "Rift action failed");
    } finally {
      await popToRoot();
    }
  }
  return <Action {...props} onAction={perform} />;
}
