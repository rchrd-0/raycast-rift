import type { RiftWindow, Workspace } from "./rift";

export const layouts = {
  traditional: "Traditional",
  bsp: "BSP",
  stack: "Stack",
  master_stack: "Master Stack",
  scrolling: "Scrolling",
  floating: "Floating",
};

export function layoutName(workspace: Workspace) {
  return layouts[workspace.layout_mode as keyof typeof layouts] ?? workspace.layout_mode;
}

export function appName(window: RiftWindow) {
  return window.app_name?.trim() || window.bundle_id || "Unknown App";
}

export function windowKey(window: RiftWindow) {
  return `${window.id.pid}-${window.id.idx}`;
}

const raycastBundle = "com.raycast.macos";

function isMovable(window: RiftWindow) {
  return !window.externally_managed && window.bundle_id !== raycastBundle;
}

export function movableWindows(workspace: Workspace) {
  return workspace.windows.filter(isMovable);
}

export function currentWindow(workspace: Workspace, frontmostBundle?: string) {
  if (!workspace.is_focused) return;
  const bundle = frontmostBundle === raycastBundle ? undefined : frontmostBundle;
  // Resolve focus before filtering out externally managed windows. Otherwise a sibling can look unique.
  const focused = workspace.windows.filter((w) => w.is_focused && w.bundle_id !== raycastBundle);
  if (!focused.length && !bundle) return;
  const candidates = focused.length ? focused : workspace.windows.filter((w) => w.bundle_id === bundle);
  if (candidates.length !== 1) return;
  const [candidate] = candidates;
  if (isMovable(candidate) && (!bundle || candidate.bundle_id === bundle)) return candidate;
}

export function workspaceApps(workspace: Workspace, preview?: RiftWindow) {
  const apps = new Map<string, RiftWindow>();
  for (const window of preview ? [preview, ...workspace.windows] : workspace.windows) {
    const key = window.bundle_id ?? appName(window);
    if (!apps.has(key)) apps.set(key, window);
  }
  return [...apps.values()];
}
