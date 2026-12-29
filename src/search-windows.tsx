import { ActionPanel, Color, Icon, List } from "@raycast/api";
import { RefreshAction, RiftAction, RiftList } from "./components/RiftList";
import { rift, type RiftWindow, type Workspace } from "./lib/rift";
import { appName, layoutName, movableWindows, windowKey, workspaceApps } from "./lib/windows";

interface WindowActionsProps {
  window: RiftWindow;
  workspace: Workspace;
  current?: Workspace;
  destinations: Workspace[];
  refresh: () => void;
}

function WindowActions({ window, workspace, current, destinations, refresh }: WindowActionsProps) {
  return (
    <ActionPanel title={appName(window)}>
      <RiftAction title="Go to Window" icon={Icon.ArrowRight} run={() => rift.focus(workspace, window)} />
      {current && current !== workspace && (
        <RiftAction
          title="Bring Window Here"
          icon={Icon.ArrowDownCircle}
          shortcut={{ modifiers: ["cmd"], key: "return" }}
          run={() => rift.move(workspace, window, current)}
        />
      )}
      {destinations.length > 0 && (
        <ActionPanel.Submenu
          title="Move to Workspace…"
          icon={Icon.Move}
          shortcut={{ modifiers: ["cmd", "shift"], key: "return" }}
        >
          {destinations.map((target) => (
            <RiftAction
              key={target.id}
              title={`${target.name} · ${workspaceApps(target).map(appName).join(", ") || "Empty"}`}
              icon={target === current ? Icon.AppWindowActive : Icon.AppWindow}
              run={() => rift.move(workspace, window, target)}
            />
          ))}
        </ActionPanel.Submenu>
      )}
      <ActionPanel.Section>
        <RefreshAction refresh={refresh} />
      </ActionPanel.Section>
    </ActionPanel>
  );
}

export default function SearchWindows() {
  return (
    <RiftList placeholder="Search by window title, app, or workspace…" emptyTitle="No Matching Windows">
      {({ workspaces, current, icon, refresh }) =>
        workspaces.map((workspace) => {
          const windows = movableWindows(workspace);
          if (!windows.length) return null;
          const destinations = workspaces.filter((w) => w !== workspace);
          return (
            <List.Section
              key={workspace.id}
              title={workspace.name}
              subtitle={workspace === current ? `Current · ${layoutName(workspace)}` : layoutName(workspace)}
            >
              {windows.map((window) => {
                const app = appName(window);
                const title = window.title.trim() || app;
                const accessories: List.Item.Accessory[] = [];
                if (window.is_floating) accessories.push({ icon: Icon.AppWindow, tooltip: "Floating" });
                if (window.is_focused) {
                  accessories.push({ icon: { source: Icon.CheckCircle, tintColor: Color.Green }, tooltip: "Focused" });
                }
                return (
                  <List.Item
                    key={windowKey(window)}
                    id={windowKey(window)}
                    icon={icon(window)}
                    title={{ value: title, tooltip: title }}
                    subtitle={title === app ? undefined : app}
                    keywords={[app, workspace.name]}
                    accessories={accessories}
                    actions={<WindowActions {...{ window, workspace, current, destinations, refresh }} />}
                  />
                );
              })}
            </List.Section>
          );
        })
      }
    </RiftList>
  );
}
