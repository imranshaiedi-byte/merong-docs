<img src="assets/icon.png" alt="" width="96">

# Merong Docs

[简体中文](README.zh-CN.md)

Merong Docs adds read-only document previews to Paseo.

## What you can read

- **Workspace files.** Open Markdown (`.md`, `.markdown`, `.mdown`, `.mkd`, `.mkdn`, `.mdwn`), `.pdf`, `.docx`, `.xlsx`, and `.pptx` from chat links or the file tree. Paseo’s **Open location** settings let you choose the main panel or side pane separately for chat links and file tree selections. Each viewer shows the file size above the controls, and Markdown also shows the line count. On desktop, rendered Markdown follows Paseo’s **Appearance → Content width** setting.
- **Continuous pages.** PDF and formatted Office pages stack vertically. At 100%, each entire page fits the preview with either its width or height filling the available space. Drag the zoom slider or enter a percentage from 25% to 400%. Hover over toolbar icons for labels. Scroll with the mouse wheel and drag to pan. Hold `Ctrl` or `⌘` while scrolling to zoom around the pointer. Press `+`, `-`, or `0` with the preview focused to zoom in, zoom out, or fit the page. The same keys work with `Ctrl` or `⌘` while the pointer is over the preview. With the preview focused, use the arrow keys to pan or `Page Up` and `Page Down` to scroll vertically. On native clients, pinch to zoom and pan with one finger.
- **Excel worksheets.** Read sheets in a scrollable grid with row and column headings, workbook tabs, merged cells, and basic cell styling. Columns expand to fit their contents and long text wraps onto taller rows. The same desktop zoom and scrolling shortcuts work here, with `0` restoring 100%. Turn on **Pan worksheet** to drag in any direction, or drag with the middle mouse button. Pinch to zoom and drag with one finger on a phone.
- **External editing.** In Paseo Desktop, **Open externally** opens the original file in the system’s default app when the workspace is on the local daemon. Browsers and remote desktop workspaces download a copy. On iOS and Android, the action hands a copy to the system share sheet. On Android builds where sharing is unavailable, use **Download** from Paseo’s file menu.

Fenced code blocks in rendered Markdown use syntax highlighting for languages such as Bash, PowerShell, Python, TypeScript, and Rust. Use `console` or `terminal` for shell transcripts. Very long blocks and blocks with unknown language labels display as plain text.

Markdown supports in-document links and a numbered, read-only source view. Wide desktop and tablet panels open with the preview on the left and the source on the right. On phones and in narrow panels, select **Split preview and source** to show the preview above the source. An open split adapts as the panel resizes. Scroll either pane to move the other with it. A block’s source button briefly highlights its original lines and scrolls to them when they are outside the view. Select source text directly to copy it. The preview also shows YAML front matter and respects the author’s table alignment.

Use **Find** or press `Ctrl+F` or `Cmd+F` while working in the Markdown panel. Find stays in the current view, marks the matching block in the preview and highlights the exact text in source. Search shows the current match and total, with options for case, whole words, and regular expressions. Press `Enter` or `Shift+Enter` to navigate and `Escape` to close. Search includes portions of the file you have yet to load.

PDF and formatted Office previews share the Markdown find controls and highlight matches on the page or slide as you type. Find floats over the content and preserves the current page fit. Drag across text on desktop or touch and hold on a phone, then copy the selection. PDF selection and search require a text layer. PowerPoint opens with slide thumbnails on the left. Use the toolbar to hide them and give the slide more space. In Excel, entering `X604` in Find includes that address and any matching cell text in the active sheet. Enable **Cell address only** to jump directly. Select cell text directly or tap a cell on a phone to copy its full value. Right-click a cell or touch and hold to independently freeze or unfreeze its row and column.

### Desktop shortcuts

Set each shortcut under **Settings → Plugins → Merong Docs → Reader → Keyboard shortcuts**. Choose a preset, enter a custom keyboard combination, or select **No shortcut**. Restore a single binding with **Default** or all bindings with **Restore all shortcuts**. The wheel and held-drag actions use a choice of modifier keys. Panning also offers `Space`.

| Action | Default | Where it works |
| --- | --- | --- |
| Drag without selecting text | Hold `Space` and left-drag | PDF, Word, PowerPoint, Excel |
| Zoom in / out / reset | `+` or `=`, `-`, `0`. Also with `Ctrl` or `⌘` | PDF, Word, PowerPoint, Excel |
| Zoom around the pointer | `Ctrl` / `⌘` + wheel | PDF, Word, PowerPoint, Excel |
| Pan / scroll a screen | Arrow keys / `Page Up`, `Page Down` | Focused PDF, Word, PowerPoint, Excel viewport |
| Open / close find | `Ctrl+F` or `⌘+F` / `Esc` | Markdown, PDF, Word, PowerPoint, Excel |
| Next / previous match | `Enter` / `Shift+Enter` | Find field |
| Close cell menu | `Esc` | Excel cell menu |

Standard control keys still work. For example, `Enter` commits a page number or percentage and the focused zoom slider uses arrows and `Home` / `End`.

## Install

Use Paseo 0.17.5 or newer on the client and daemon. Install **Merong Docs** from [npm](https://www.npmjs.com/package/merong-docs):

```sh
paseo plugin install merong-docs
```

Or install a local checkout directly:

```sh
paseo plugin install /path/to/merong-docs
```

To build and install from GitHub, set up Node.js 22 or later, npm and the Rust tools listed below on the daemon host.

Paseo uses your saved file associations for chat links and the file tree. When Paseo asks which viewer to use, choose Merong Docs and remember the choice. Plugin controls are in Simplified Chinese when Paseo uses Simplified Chinese, and in English for other locales.

On a phone, previews open in Paseo’s file panel. Use Paseo’s × to close the preview.

## Data and limits

The Paseo daemon reads files inside the active workspace and sends rendered document content to the connected client. The package includes a Simplified Chinese font for Word and PowerPoint previews. Formatted Word and PowerPoint previews can use installed fonts on the daemon host, including compatible alternatives when a family is missing or has fewer styles. Font availability can change line breaks or page layout. The first formatted preview converts the whole document to PDF, so large presentations can take longer. The conversion process exits before page rendering begins. Turning pages, searching, and selecting text reuse the cached PDF. Some embedded charts may render differently or appear blank. Word and PowerPoint offer a basic text preview when formatted layout is unavailable.

| Format | File size | Other limits |
| --- | --- | --- |
| Markdown | No fixed file-size cap. Regression tested at about 128 MiB. | Preview and source load in batches. The line count and whole-file index finish separately. |
| PDF | 192 MiB | Rasterizes individual visible pages. |
| Word and PowerPoint | 48 MiB | Formatted preview allows up to 256 MiB expanded contents and a 64 MiB generated PDF. |
| Excel | 64 MiB | Per sheet up to 8,192 rows, 256 columns, 80,000 populated cells and 400,000 text bytes. A selected XML part can be up to 4 MiB. |

The file size and line count follow Paseo’s interface font size. In the browser and desktop client, Markdown source follows Paseo’s code font, code size, and syntax colors. The native source view uses the platform monospace font and follows system text scaling.

For development, run `npm ci --include=dev --ignore-scripts`, `npm run typecheck`, `npm test`, and `npm run test:office`. `npm run test:large` generates near-limit documents and checks first content and subsequent navigation timings.

Source builds require Rust 1.92 or later with the `wasm32-unknown-unknown` target and `wasm-bindgen-cli` 0.2.115. `npm run pack:release` builds the npm archive with the compiled workers and locked dependencies. `npm run check:package` installs the archive offline with lifecycle scripts disabled and exercises the packaged readers. Running from the npm package requires no Rust toolchain or Office installation.

Rust handles worksheet XML, styles and sizing, Markdown headings, references and table boundaries, and page JPEG encoding. Markdown stays interactive in the client through the streaming parser. PDFium draws PDF pages and provides the text positions used to select, copy, and find text. Word and PowerPoint share the [office2pdf 0.11.1](https://github.com/developer0hye/office2pdf/tree/v0.11.1) layout engine.
