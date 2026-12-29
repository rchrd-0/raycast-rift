import { execFile } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";

export interface WindowId {
  pid: number;
  idx: number;
}

export interface RiftWindow {
  id: WindowId;
  app_name: string | null;
  bundle_id: string | null;
  title: string;
  is_focused: boolean;
  is_floating: boolean;
  externally_managed: boolean;
}

export interface Workspace {
  id: string;
  index: number;
  name: string;
  layout_mode: string;
  display_uuid?: string;
  is_active: boolean;
  is_focused: boolean;
  windows: RiftWindow[];
}

const exec = promisify(execFile);

async function runCli(...args: string[]) {
  try {
    const { stdout } = await exec("rift-cli", args, {
      env: { ...process.env, PATH: `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH ?? "/usr/bin:/bin"}` },
      timeout: 3000,
      maxBuffer: 4 * 1024 * 1024,
    });
    return stdout;
  } catch (error) {
    const { code, killed, stderr } = error as NodeJS.ErrnoException & { killed?: boolean; stderr?: string };
    if (code === "ENOENT") throw new Error("Install Rift or add rift-cli to your PATH.", { cause: error });
    if (killed) throw new Error("Rift took too long to respond.", { cause: error });
    if (stderr?.includes("Mach service")) throw new Error("Start Rift and refresh this list.", { cause: error });
    throw new Error(stderr?.trim().split("\n")[0] || "Could not run rift-cli.", { cause: error });
  }
}

function sameWindow(a: WindowId, b: WindowId) {
  return a.pid === b.pid && a.idx === b.idx;
}

function findWorkspace(workspaces: Workspace[], target: Workspace) {
  const workspace = workspaces.find(
    (w) => w.id === target.id && w.index === target.index && w.display_uuid === target.display_uuid
  );
  if (!workspace) throw new Error("Workspaces changed. Refresh and try again.");
  return workspace;
}

function requireWindow(workspace: Workspace, window: RiftWindow) {
  if (!workspace.windows.some((w) => sameWindow(w.id, window.id) && !w.externally_managed)) {
    throw new Error("Window unavailable or moved. Refresh and try again.");
  }
}

function validWorkspace(ws: Workspace) {
  return (
    typeof ws?.id === "string" &&
    Number.isSafeInteger(ws.index) &&
    ws.index >= 0 &&
    typeof ws.name === "string" &&
    typeof ws.layout_mode === "string" &&
    typeof ws.is_active === "boolean" &&
    typeof ws.is_focused === "boolean" &&
    Array.isArray(ws.windows) &&
    ws.windows.every(
      (w) =>
        Number.isSafeInteger(w?.id?.pid) &&
        Number.isSafeInteger(w?.id?.idx) &&
        typeof w.title === "string" &&
        (w.app_name == null || typeof w.app_name === "string") &&
        (w.bundle_id == null || typeof w.bundle_id === "string") &&
        typeof w.is_floating === "boolean" &&
        typeof w.externally_managed === "boolean" &&
        typeof w.is_focused === "boolean"
    )
  );
}

export class Rift {
  constructor(private readonly run = runCli) {}

  async workspaces(): Promise<Workspace[]> {
    const result = await this.run("query", "workspaces");
    let data: unknown;
    try {
      data = JSON.parse(result);
    } catch {
      throw new Error("Rift returned invalid workspace data.");
    }
    if (!Array.isArray(data) || !data.every(validWorkspace)) throw new Error("Unexpected Rift workspace format.");
    return data.toSorted((a, b) => a.index - b.index);
  }

  async selection(workspace: Workspace) {
    const result = await this.run("query", "layout", "--workspace-id", String(workspace.index));
    const { selected_window } = JSON.parse(result) as { selected_window: WindowId | null };
    return workspace.windows.find((w) => selected_window && sameWindow(w.id, selected_window));
  }

  // Rift acknowledges queued writes before the reactor necessarily applies them.
  private async waitFor(target: Workspace, ready: (workspace: Workspace) => boolean, failure: string) {
    for (const ms of [0, 25, 50, 100, 150, 250, 400]) {
      if (ms) await delay(ms);
      const workspace = findWorkspace(await this.workspaces(), target);
      if (ready(workspace)) return workspace;
    }
    throw new Error(failure);
  }

  async switchTo(target: Workspace, window?: RiftWindow) {
    const workspace = findWorkspace(await this.workspaces(), target);
    if (window) requireWindow(workspace, window);
    if (workspace.is_focused) return workspace;
    await this.run("execute", "workspace", "switch", String(workspace.index));
    return this.waitFor(workspace, (w) => w.is_focused, "Rift didn't switch workspaces.");
  }

  async focus(target: Workspace, window: RiftWindow) {
    // FocusWindow ignores targets on inactive workspaces.
    const current = await this.switchTo(target, window);
    requireWindow(current, window);
    await this.run("execute", "window", "focus", "--window-id", JSON.stringify(window.id));
    await this.waitFor(
      target,
      (w) => w.is_focused && w.windows.some((v) => v.is_focused && sameWindow(v.id, window.id)),
      "Rift couldn't confirm window focus."
    );
  }

  async move(source: Workspace, window: RiftWindow, target: Workspace, follow = false) {
    const workspaces = await this.workspaces();
    const from = findWorkspace(workspaces, source);
    const to = findWorkspace(workspaces, target);
    requireWindow(from, window);
    if (from === to || source.is_focused !== from.is_focused || target.is_focused !== to.is_focused) {
      throw new Error("Active workspace changed. Refresh and try again.");
    }
    // Unlike focus, move-window takes only idx. Never guess between different PIDs.
    const matches = workspaces.flatMap((w) => w.windows).filter((w) => w.id.idx === window.id.idx);
    if (matches.length !== 1) throw new Error("Multiple windows have this ID. Move the window in Rift.");
    await this.run(
      "execute",
      "workspace",
      "move-window",
      String(to.index),
      String(window.id.idx),
      ...(follow ? ["--follow"] : [])
    );
    await this.waitFor(
      to,
      (w) => (!follow || w.is_focused) && w.windows.some((v) => sameWindow(v.id, window.id)),
      "Rift couldn't confirm the window move."
    );
  }

  async setLayout(target: Workspace, mode: string) {
    findWorkspace(await this.workspaces(), target);
    await this.run("execute", "workspace", "set-layout", mode, "--workspace-id", String(target.index));
    await this.waitFor(target, (w) => w.layout_mode === mode, "Rift didn't change the layout.");
  }

  async balance(target: Workspace) {
    if (!findWorkspace(await this.workspaces(), target).is_focused) throw new Error("Active workspace changed.");
    await this.run("execute", "layout", "balance");
  }
}

export const rift = new Rift();
