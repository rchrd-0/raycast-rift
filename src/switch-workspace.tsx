import { ActionPanel, Color, Icon, type Keyboard, List } from "@raycast/api";
import { RefreshAction, RiftAction, RiftList } from "./components/RiftList";
import { rift, type RiftWindow, type Workspace } from "./lib/rift";
import { appName, layoutName, layouts, movableWindows, windowKey, workspaceApps } from "./lib/windows";

function MoveActions({ from, to, source }: { from: Workspace; to: Workspace; source?: RiftWindow }) {
  const candidates = movableWindows(from);
  if (!candidates.length) return null;
  return (
    <ActionPanel.Section title={source ? appName(source) : "Choose a Window"}>
      {[false, true].map((follow) => {
        const title = follow ? "Move Window Here and Follow" : "Move Window Here";
        const icon = follow ? Icon.ArrowRightCircle : Icon.ArrowRight;
        const shortcut: Keyboard.Shortcut = { modifiers: [follow ? "opt" : "cmd"], key: "return" };
        return source ? (
          <RiftAction
            key={title}
            title={title}
            icon={icon}
            shortcut={shortcut}
            run={() => rift.move(from, source, to, follow)}
          />
        ) : (
          <ActionPanel.Submenu key={title} title={`${title}…`} icon={icon} shortcut={shortcut}>
            {candidates.map((window) => (
              <RiftAction
                key={windowKey(window)}
                title={[appName(window), window.title].filter(Boolean).join(" — ")}
                icon={Icon.AppWindow}
                run={() => rift.move(from, window, to, follow)}
              />
            ))}
          </ActionPanel.Submenu>
        );
      })}
    </ActionPanel.Section>
  );
}

function LayoutActions({ workspace }: { workspace: Workspace }) {
  return (
    <ActionPanel.Section title="Layout">
      <ActionPanel.Submenu title="Change Layout…" icon={Icon.WindowLayout}>
        {Object.entries(layouts).map(([mode, name]) => (
          <RiftAction
            key={mode}
            title={name}
            icon={mode === workspace.layout_mode ? Icon.Check : Icon.WindowLayout}
            run={() => rift.setLayout(workspace, mode)}
          />
        ))}
      </ActionPanel.Submenu>
      {workspace.is_focused && ["traditional", "bsp", "scrolling"].includes(workspace.layout_mode) && (
        <RiftAction title="Balance Windows" icon={Icon.ArrowsExpandWidth} run={() => rift.balance(workspace)} />
      )}
    </ActionPanel.Section>
  );
}

export default function SwitchWorkspace() {
  return (
    <RiftList preview placeholder="Search by workspace, app, or window title…" emptyTitle="No Matching Workspaces">
      {({ workspaces, current, source, previews, icon, refresh }) =>
        workspaces.map((workspace) => {
          const preview = previews.get(workspace.id);
          const apps = workspaceApps(workspace, preview);
          const names = apps.map(appName);
          const layout = layoutName(workspace);
          return (
            <List.Item
              key={workspace.id}
              id={workspace.id}
              icon={workspace.is_focused ? { source: Icon.CheckCircle, tintColor: Color.Green } : Icon.AppWindow}
              title={workspace.name}
              subtitle={names.join(" · ") || "Empty"}
              keywords={[layout, ...names, ...workspace.windows.map((w) => w.title)]}
              accessories={[
                ...apps.slice(0, 5).map((app) => ({
                  icon: icon(app),
                  tooltip:
                    app === preview ? `${appName(app)} (${app.is_focused ? "focused" : "selected"})` : appName(app),
                })),
                ...(apps.length > 5 ? [{ text: `+${apps.length - 5}` }] : []),
                { text: layout },
              ]}
              actions={
                <ActionPanel title={workspace.name}>
                  <RiftAction title="Switch Workspace" icon={Icon.ArrowRight} run={() => rift.switchTo(workspace)} />
                  {current && current !== workspace && <MoveActions from={current} to={workspace} source={source} />}
                  <LayoutActions workspace={workspace} />
                  <ActionPanel.Section>
                    <RefreshAction refresh={refresh} />
                  </ActionPanel.Section>
                </ActionPanel>
              }
            />
          );
        })
      }
    </RiftList>
  );
}
