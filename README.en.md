# Global rules · dsh-global-instructions

[中文说明](README.md) · [Releases](https://github.com/shuhe-ya/dsh-global-instructions/releases) · [Report an issue](https://github.com/shuhe-ya/dsh-global-instructions/issues)

An unofficial DeepSeek Harness Web plugin. Manage reusable Markdown documents in **Settings → Global rules**, assign each complete `AGENTS.md` to selected workspaces, review changes before syncing, and restore the original file when unlinking. The interface supports English and Simplified Chinese.

For example, A and B can share “Development rules” while C uses another document. Unlink B later to restore B's original file without changing A or C.

## Two independent scopes

| Feature | File written | Scope |
| --- | --- | --- |
| Document library + workspace selection | `AGENTS.md` at each selected workspace root | Confirmed workspace changes only; at most one library document per workspace |
| Native global rules | `~/.dsh/AGENTS.md`, or `$DSH_HOME/AGENTS.md` | Workspaces that enable DSH's native rule loader, independent of library selection |

This is a native-file manager, not an additional system-prompt injection hook. It does not concatenate library documents or change DSH's rule-loading order. **New or unassigned documents need workspace selection and confirmed synchronization after saving**. Confirming edits to an already-linked document attempts to sync its existing workspaces.

## Compatibility

Validated on **DSH `0.3.0-rc.4`, Node.js `24.24.0`, Linux** through automated tests, static UI-label review and runtime registration checks. Live browser visual verification was not performed. Use a Node.js version supported by your DSH installation.

The manifest declares `engines.dsh: ^0.3.0-rc.4`; other DSH versions and operating systems have not been verified. There are no third-party runtime dependencies, install scripts or frontend build steps. Automatic recovery of a dead writer's lock uses Linux `/usr/bin/flock`; a lock is not removed unless its owner is confirmed to have exited.

## Installation

### Release archive (recommended)

Download the versioned `.tgz` from [GitHub Releases](https://github.com/shuhe-ya/dsh-global-instructions/releases) to the **machine running DSH**, not just the computer running your browser. Releases include a SHA-256 checksum.

```sh
dsh plugin --profile web add /absolute/path/to/local-dsh-global-instructions-0.3.4.tgz
```

Replace `web` with your profile name and the path with the archive's absolute path. Confirm that the plugin is enabled in DSH's plugin manager and follow any refresh or restart instructions. Do not start a replacement Web server.

### Local directory

Download and extract the source on the DSH host, then install the directory containing `package.json` and `cordis.patch.yml`:

```sh
dsh plugin --profile web add /absolute/path/to/dsh-global-instructions
```

No `npm install`, build step or `.git` directory is required. Local-directory installation links the directory, so keep its runtime files in place.

The package name stays `@local/dsh-global-instructions`. `private: true` prevents accidental npm publication; it does not prevent GitHub archives, local installation or MIT licensing.

## Quick start

1. Open **Settings → Global rules → Add rules → New document**.
2. Fill in **Document name** and the Markdown body separately. Names must contain 1–80 characters without control characters; the body must not be blank.
3. Choose **Review changes → Confirm save**. A new, unassigned document is saved only to the library.
4. Choose **Workspaces** or **＋** on its card, select A and B, and choose **Review changes**.
5. For each change requiring approval, choose **Compare**, inspect the before/after text, select **I reviewed and approve this change**, and choose **Confirm sync**.

Try a short, non-sensitive example:

```markdown
# Development rules

- Start with the conclusion.
- After changing code, run relevant tests and report the results.
- Check the target before deleting files or performing irreversible actions.
```

Selecting checkboxes, viewing a comparison, going back or canceling does not write workspace files. After sync, DSH's native loader reads the file. Loading depends on the DSH version, preset and session state; immediate changes to an already-open session are not guaranteed. Use a new session with native rule loading enabled when checking activation.

## Creating, importing and sharing documents

- **New document** starts from a blank Markdown body.
- **Import file** reads the file selected on the browser's computer and sends the text to the DSH host as an independent library copy.
- **Import from workspace** reads that workspace's existing `AGENTS.md`. It does not change the source file or link the workspace automatically.

Click a card's name or **⋯ → View** to expand its saved body, and choose the card's **Edit** button to modify it. The **⋯** menu offers viewing, copying and deleting. Workspace paths disambiguate duplicate names. **Select all** and **Clear selection** affect registered workspaces only.

- Confirming an edit to a shared document attempts to sync its linked workspaces. External changes require review; failed items are reported separately.
- To customize one workspace only, save a **Copy**, then switch that workspace to the copy. **Save as new** while editing an existing document also leaves the original document and its links unchanged.
- Leave selection unchanged and choose **Review changes** to recheck and resync current links.
- When selection changes, only the toggled workspaces are processed.

Drafts can be resumed after closing Settings, but **refreshing the page discards them**. Closing Settings during a submitted write does not cancel that write; reopen and check the outcome.

## File checks and failure handling

The editor limit is **1 MiB of UTF-8 text**, not a guarantee that DSH loads the complete document. Library documents are normalized to LF without a UTF-8 BOM. Original workspace files are backed up as raw bytes. The native global editor preserves BOM and ordinary permission bits and normalizes line endings to detected LF or CRLF. Consistently CRLF files remain CRLF; mixed line endings or standalone CR are not guaranteed to remain byte-for-byte unchanged.

The plugin checks directory identity, file contents and permissions before review and checks again at commit. Required replacements must be compared and approved individually. Detected concurrent changes, unsafe paths, permission failures, links and special files stop the affected item. These checks are not a complete filesystem transaction or a substitute for project backups.

An oversized workspace file is skipped without establishing or switching its link, and does not block other workspaces. Existing links remain. You can explicitly confirm a metadata-only unlink, leaving the oversized file untouched; handle its size and re-review first if you need normal restoration.

| Feedback | What to do |
| --- | --- |
| Changed externally / record changed | Keep any external edits you need, refresh and compare again |
| Library locked | Wait for the other save and retry; do not remove a lock just because it is old |
| Some operations did not complete | Inspect each failed item and backup location; successful items are not rolled back automatically |
| Save result unknown | Refresh the library and check the disk before retrying |
| Folder unavailable / unregistered | Repair the registration or directory, or explicitly forget only the association |
| Unsafe document directory | Check that the library is a real, owner-only directory, not a symlink |

There is no background file watcher. Opening the library, choosing **⋯ → Refresh status**, or committing rechecks link status. The list does not return document bodies; viewing or editing loads them. When session persistence is available on the host, linked workspace chips also perform a read-only check of recent sessions to surface **Loaded**, **Pending next message**, **Not loaded** (for example when using presets such as `chat`/`minimal` without instruction loading), **Over 64 KiB**, and **No `.git`** (subdirectories without `.git` do not walk up to the root `AGENTS.md`). Unassigned cards indicate that AI will not read them until assigned.

## Unlinking, restoration and backups

Clear a workspace in **Workspaces**, review and confirm:

- If the file existed before the first link, restore its original bytes, BOM, line endings and ordinary permission bits. Ownership, timestamps and extended attributes are not restored.
- If no file existed, back up the current distributed file and remove it from the workspace.
- An explicitly confirmed **association-only unlink** does not read, restore or remove the workspace file.

Deleting a document processes its links individually. Conflicts retain unresolved links and the document; the result identifies successful items. Missing or damaged backups stop restoration.

For an unregistered workspace, only its association can be forgotten, without accessing its former directory. Missing, moved or rebuilt registered directories also offer an association-only exit. A returning directory invalidates obsolete confirmation; normal writes must match the original directory identity.

Re-registering the same directory can reconnect its original backup after comparison and confirmation. Previously forgotten links need a retained backup record and a disk file matching the last applied contents and permissions. A same-named replacement directory does not inherit the old backup.

Library documents and content-addressed backups live on the DSH host in `~/.dsh/local-global-instructions/`, or `$DSH_HOME/local-global-instructions/`. New library directories are owner-only; saved library files use private permissions.

**History and backups are not cleaned automatically and can grow over time.** Back up the complete library before manual maintenance, and do not remove files still referenced by its catalog. The installation directory is separate from the data directory; removing `.git` does not remove rule data.

A failure before workspace-file publication does not establish a link. Cleanup failure after publication does not mean that nothing was written: refresh and inspect the result. A **Review needed** status requires fresh comparison and confirmation, not blind retrying.

`0.3.3` persists a private staging record before publishing a new file. After process interruption, a matching record, same-directory temporary alias and inode identity permit read-only inspection; a later authorized write or removal cleans up the identified alias. Arbitrary hard links and older leftovers without such proof remain rejected and require manual inspection after a complete backup. Do not delete `.staging` records and their aliases as ordinary junk. This covers process interruption and cleanup failure, **not complete recovery from power loss or an operating-system crash**.

## Native global rules, privacy and uninstalling

Open **⋯ → Native global rules** to edit the separate global file. Saving empty or whitespace-only content removes this file (`~/.dsh/AGENTS.md` by default) instead of leaving a zero-byte placeholder. Unlinking library documents does not turn it off. If it changes during editing, compare the latest text and merge manually; this separate editor does not use the library's backup/restore workflow.

Workspace selection excludes DSH's home, the library, `~/.agents` and `$DSH_AGENTS_HOME`, including their canonical symlink targets. DSH may additionally load `CLAUDE.md`, `AGENTS.local.md`, `CLAUDE.local.md` and ancestor rules. This plugin does not edit or disable those files. DSH normally applies a configurable **64 KiB** budget separately to its user-global and project chains; longer or combined rules may be omitted or truncated.

- Reads and writes happen on the DSH host, through DSH's owner-authorized connection. The plugin exposes no model tools.
- It makes no model calls, uploads no third-party telemetry and runs no install-time scripts. **DSH can still place rules in model context and session records**: never store passwords, API keys or project-private information that should not be shared.
- Changes to workspace `AGENTS.md` files may appear in project Git diffs.
- **Disabling or uninstalling does not remove distributed files, clear native global rules, or delete library data and backups.** DSH can continue reading those files when native loading is enabled.
- To undo distribution, unlink and confirm before uninstalling. An association-only unlink leaves the file on disk; handle native global rules separately.

## Development and tests

Run tests from the source repository with DSH's Node.js environment. Release archives contain runtime files and documentation, not the test directory.

```sh
# Use the actual installed @deepseek-ai/dsh package directory.
export DSH_INSTALL_DIR="$(npm root -g)/@deepseek-ai/dsh"
npm test

node --check index.js
node --check rules.js
node --check library.js
node --check client.js
npm pack --ignore-scripts --dry-run
```

Tests use isolated temporary workspaces and clean up afterwards, without touching real project rules. `DSH_INSTALL_DIR` enables native-loader and authorization integration tests; without it those tests are skipped, which is not evidence of success. Linux lock-recovery tests are skipped on other platforms.

For linked-source changes, follow DSH's recomposition result. If a restart is required, restart the original DSH service and refresh the page; a page refresh alone cannot replace loaded Host modules.

## License

[MIT](LICENSE). The repository contains plugin code and tests, not user rules, credentials or backups. Use synthetic examples when reporting issues and remove sensitive paths or log contents.
