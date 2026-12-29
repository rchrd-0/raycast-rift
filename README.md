# Rift for Raycast

A personal macOS extension for the [Rift window manager](https://github.com/acsandmann/rift).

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

Install [Bun](https://bun.sh), Raycast and Rift. Start Rift with virtual workspaces enabled. The extension looks for `rift-cli` in the standard Homebrew directories and on Raycast's PATH. Run these commands from the project directory.

```sh
bun install
bun run dev
```

Run `bun run check` for TypeScript, Oxlint, Oxfmt and the tests. The tests simulate Rift responses, so they leave your desktop alone. Run `bun run build` to build both commands into `dist/`.

The extension icon comes from [Rift](https://github.com/acsandmann/rift/blob/main/assets/Rift.icns) and is covered by [Rift's license](LICENSE.rift).
