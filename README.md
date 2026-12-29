# Rift Manager

Search [Rift](https://github.com/acsandmann/rift) workspaces and windows from Raycast on macOS. Jump to a window or bring it to the workspace you're using.

## Setup

1. Install and start [Rift](https://github.com/acsandmann/rift#readme) with virtual workspaces enabled. This extension was tested with Rift 0.9.7.
2. Run `rift-cli query workspaces` in Terminal to check that Rift can list your workspaces.
3. In Raycast, search for **Switch Workspace** or **Search Windows** with the **Rift** subtitle.

The extension looks for `rift-cli` in `/opt/homebrew/bin`, `/usr/local/bin`, and Raycast's `PATH`. If the command works in Terminal but Raycast can't find it, check where `command -v rift-cli` points.

## Switch Workspace

Search by workspace name, app, window title or layout. The green check marks the current workspace. On workspaces with several windows, Rift's focused or selected app appears first when available. Empty workspaces remain available as destinations.

| Shortcut | Action                                                                                  |
| -------- | --------------------------------------------------------------------------------------- |
| ↵        | Switch to the highlighted workspace                                                     |
| ⌘ ↵      | Send the current window there                                                           |
| ⌥ ↵      | Send the current window there and follow it                                             |
| ⌘ K      | Change the highlighted workspace's layout or balance the current layout where supported |

If the source window is unclear, the move actions open a window picker.

## Search Windows

Search by title, app or workspace. Each result is a single Rift-managed window. For example, highlight a Finder window on another workspace and press ⌘ ↵ to bring it alongside your editor.

| Shortcut | Action                                        |
| -------- | --------------------------------------------- |
| ↵        | Switch to the window's workspace and focus it |
| ⌘ ↵      | Bring a window from another workspace here    |
| ⌘ ⇧ ↵    | Choose a destination for the window           |

Both commands read from `rift-cli` when opened. Press ⌘ R to refresh. Search runs locally, and the extension does not save window titles.

## Development

Use Node.js 22.22.2 or later and npm. From the project directory, install the locked dependencies and start development mode.

```sh
npm ci
npm run dev
```

Run `npm run check` for TypeScript, tests and Raycast's lint checks. Tests simulate Rift responses and leave your desktop alone. Run `npm run build` to build both commands into `dist/`.

## Credits

The 512 × 512 icon comes from [Rift's asset catalog](https://github.com/acsandmann/rift/blob/main/assets/Assets.car). See [Rift's license](LICENSE.rift) for attribution and license terms.
