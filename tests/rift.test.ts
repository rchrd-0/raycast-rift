import assert from "node:assert/strict";
import { test } from "node:test";
import { Rift, type RiftWindow, type Workspace } from "../src/lib/rift";
import { currentWindow, movableWindows, workspaceApps } from "../src/lib/windows";

const rex: RiftWindow = {
  id: { pid: 11, idx: 42 },
  title: "Project",
  app_name: "Rex",
  bundle_id: "com.superlogical.rex",
  is_focused: true,
  is_floating: false,
  externally_managed: false,
};
const finder = {
  ...rex,
  id: { pid: 22, idx: 73 },
  bundle_id: "com.apple.finder",
  app_name: "Finder",
  is_focused: false,
};
const here: Workspace = {
  id: "VirtualWorkspaceId(1v1)",
  index: 0,
  name: "1",
  layout_mode: "traditional",
  is_active: true,
  is_focused: true,
  windows: [rex],
};
const there = {
  ...here,
  index: 5,
  id: "VirtualWorkspaceId(6v1)",
  name: "`",
  is_active: false,
  is_focused: false,
  windows: [finder],
};
const active = { ...there, is_active: true, is_focused: true };

// Each read advances the simulated reactor by one snapshot. Writes never touch the real CLI.
function simulate(...snapshots: Workspace[][]) {
  const commands: string[][] = [];
  const rift = new Rift(async (...args) => {
    commands.push(args);
    if (args[0] === "execute") return "";
    const next = snapshots.shift();
    assert.ok(next, "unexpected query");
    return JSON.stringify(next);
  });
  return { commands, rift };
}

test("focus waits for the destination before using the full window ID", async () => {
  const { rift, commands } = simulate(
    [here, there],
    [here, there],
    [active],
    [{ ...active, windows: [{ ...finder, is_focused: true }] }]
  );
  await rift.focus(there, finder);
  const read = ["query", "workspaces"];
  assert.deepEqual(commands, [
    read,
    ["execute", "workspace", "switch", "5"],
    read,
    read,
    ["execute", "window", "focus", "--window-id", JSON.stringify(finder.id)],
    read,
  ]);
});

test("bring here targets the chosen window without switching workspace", async () => {
  const { rift, commands } = simulate([here, there], [{ ...here, windows: [rex, finder] }]);
  await rift.move(there, finder, here);
  assert.deepEqual(
    commands.filter(([verb]) => verb === "execute"),
    [["execute", "workspace", "move-window", "0", "73"]]
  );
});

test("focusing a local window never switches workspaces", async () => {
  const { rift, commands } = simulate([here], [here]);
  await rift.focus(here, rex);
  assert.deepEqual(commands[1], ["execute", "window", "focus", "--window-id", JSON.stringify(rex.id)]);
});

test("a target that closes during a switch is never focused", async () => {
  const { rift, commands } = simulate([here, there], [{ ...active, windows: [] }]);
  await assert.rejects(rift.focus(there, finder), /window/i);
  assert.deepEqual(
    commands.filter(([verb]) => verb === "execute"),
    [["execute", "workspace", "switch", "5"]]
  );
});

test("a stale destination or changed active workspace prevents a move", async () => {
  for (const destination of [active, { ...there, id: "Other" }, { ...there, index: 2 }]) {
    const { rift, commands } = simulate([here, destination]);
    await assert.rejects(rift.move(here, rex, there), /workspace/i);
    assert.deepEqual(commands, [["query", "workspaces"]]);
  }
});

test("layout actions target the requested workspace and only balance the current one", async () => {
  const { rift, commands } = simulate(
    [here, there],
    [{ ...there, layout_mode: "scrolling" }],
    [here, there],
    [here, there]
  );
  await rift.setLayout(there, "scrolling");
  await assert.rejects(rift.balance(there), /active workspace/i);
  await rift.balance(here);
  assert.deepEqual(
    commands.filter(([verb]) => verb === "execute"),
    [
      ["execute", "workspace", "set-layout", "scrolling", "--workspace-id", "5"],
      ["execute", "layout", "balance"],
    ]
  );
});

test("workspace previews put the selected app first without dropping individual windows", async () => {
  const duplicate = { ...rex, id: { ...rex.id, idx: 123 }, is_focused: false };
  const workspace = { ...there, windows: [duplicate, finder, { ...rex, is_focused: false }] };
  const rift = new Rift(async (...args) => {
    assert.deepEqual(args, ["query", "layout", "--workspace-id", "5"]);
    return JSON.stringify({ selected_window: finder.id });
  });
  assert.deepEqual(workspaceApps(workspace, await rift.selection(workspace)), [finder, duplicate]);
  assert.equal(movableWindows(workspace).length, 3);
  assert.equal(currentWindow(workspace), undefined);
});

test("if Raycast took focus, only a unique frontmost app match can stand in for a focused window", () => {
  const background = { ...rex, is_focused: false };
  const workspace = { ...here, windows: [background, finder] };
  assert.equal(currentWindow(workspace, "com.raycast.macos"), undefined);
  assert.equal(currentWindow(workspace, "com.superlogical.rex"), background);
  const second = { ...background, id: { ...rex.id, idx: 128 } };
  assert.equal(currentWindow({ ...workspace, windows: [background, second] }, "com.superlogical.rex"), undefined);
  assert.equal(currentWindow({ ...workspace, windows: [rex, second] }, "com.superlogical.rex"), rex);
  assert.equal(currentWindow({ ...here, windows: [rex, finder] }, "com.apple.finder"), undefined);
});

test("an externally managed window never causes a different window of the same app to move", () => {
  const other = { ...rex, id: { ...rex.id, idx: 123 }, is_focused: false };
  for (const is_focused of [true, false]) {
    const external = { ...rex, externally_managed: true, is_focused };
    const workspace = { ...here, windows: [external, other] };
    assert.equal(currentWindow(workspace, "com.superlogical.rex"), undefined);
    assert.deepEqual(movableWindows(workspace), [other]);
  }
});

test("invalid CLI data fails without exposing window titles", async () => {
  for (const response of [
    "invalid private title",
    JSON.stringify([{ ...here, windows: [{ title: "private title" }] }]),
  ]) {
    const rift = new Rift(async () => response);
    await assert.rejects(
      rift.workspaces(),
      (error) => error instanceof Error && !error.message.includes("private title")
    );
  }
});

test("move and follow accepts empty destinations and uses their index, not their label", async () => {
  const empty = { ...there, windows: [] };
  const { rift, commands } = simulate([here, empty], [{ ...active, windows: [rex] }]);
  await rift.move(here, rex, empty, true);
  assert.deepEqual(commands[1], ["execute", "workspace", "move-window", "5", "42", "--follow"]);
});

test("a closed window, reused ID or ambiguous index never moves a different window", async () => {
  const other = { ...rex, id: { ...rex.id, pid: 99 } };
  for (const windows of [[], [other], [rex, other], [{ ...rex, externally_managed: true }]]) {
    const { rift, commands } = simulate([{ ...here, windows }, there]);
    await assert.rejects(rift.move(here, rex, there), /window/i);
    assert.deepEqual(commands, [["query", "workspaces"]]);
  }
});
