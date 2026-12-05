# dsh-image-merge

[![Release](https://github.com/Aaronlan2/dsh-image-merge/actions/workflows/release.yml/badge.svg)](https://github.com/Aaronlan2/dsh-image-merge/actions/workflows/release.yml)
[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

[简体中文](README.md) | [繁體中文](README.zh-Hant.md) | English

A DeepSeek Harness bundle that adds a **collage** control to the composer tool
row, beside the `+` button. Upload, paste, or drop several pictures, arrange them
in a grid, adjust each one, preview the result, then download it, copy it, or
insert it straight into the composer draft.

## Preview

The editor in the light theme: images on the left, preview in the middle, layout
options on the right.

![The editor in the light theme](docs/images/editor-light.png)

Free edit, where frames are dragged and resized by hand, and the text tab:

![Free edit and text settings](docs/images/editor-free-edit.png)

The dark theme, which follows DSH:

![The editor in the dark theme](docs/images/editor-dark.png)

The colour picker follows the theme as well:

![The colour picker in the light and dark themes](docs/images/color-picker.png)

The interface language in the Default settings sheet pins the collage to
Traditional Chinese or English on its own:

![The interface language in the Default settings sheet](docs/images/settings-language.png)

## Install

Replace `desktop` with the profile you use.

```sh
# from the repository
dsh plugin --profile desktop add github:Aaronlan2/dsh-image-merge

# from the packaged release, which skips the build-approval step
dsh plugin --profile desktop add https://github.com/Aaronlan2/dsh-image-merge/releases/latest/download/dsh-image-merge.tgz

# while developing, from a local checkout
dsh plugin --profile desktop add E:\Projects\dsh-image-merge
```

The package ships a `dsh.bundle.patch` manifest, so `dsh plugin add` installs
and selects it in one step. The control appears in the composer tool row
immediately after installation.

## What it does

- **Intake** — file picker, drag and drop, and `Ctrl+V` paste all add images.
- **Collage grid** — uniform square cells; each image is drawn with a cover fit
  and its own zoom and pan, clipped to a rounded frame. Column count is
  configurable (or auto, which squares the grid off).
- **Other arrangements** — `vertical` and `horizontal` keep each image's aspect
  ratio instead of cropping to a square.
- **Captions** — one text block above each image plus one title above the whole
  collage. Text is never drawn over an image. Captions wrap on spaces and fall
  back to character breaks, so mixed Chinese and Latin text wraps cleanly.
  Title and captions each take their own size, colour, font family, and weight.
- **Preview** — wheel zooms, dragging empty space pans the view, dragging an
  image pans that image inside its frame, and double-click or **Fit** centres
  the composition within the available canvas.
- **Free edit** — the floating button at the top right of the canvas turns the
  arrangement into loose frames: drag an image to move it, drag one of its four
  corner circles to resize the frame, and scroll over it to zoom inside the
  frame. Hold `Shift` while resizing to keep the frame's ratio, and use
  **Reset placement** — or pick a different arrangement — to drop every frame and
  go back to the automatic layout. Exported output follows the frames.
- **Reorder and replace** — drag a thumbnail onto another to move it, or use the
  up/down controls. The small swap button on each thumbnail replaces that image
  while keeping its caption and list position; zoom and crop are reset.
- **Editor layout** — images, preview, and grouped options have their own columns.
  Layout, text, and export settings are separated into tabs, and every group of
  choices shares one segmented control with a sliding white thumb. Narrow windows
  use a stacked layout, and the export actions stay in the footer.
- **Listboxes** — every choice that needs more than three options (font family,
  weight, format) opens a themed card instead of the operating system's `select`
  popup: each row is drawn in its own face, the chosen row carries a check, and
  the arrow keys plus Home/End walk the list. One `Escape` always dismisses the
  innermost surface — a listbox first, then the editor itself.
- **Motion** — the editor fades and lifts in and out, the sheets and the two
  popovers pop in and back out, and the copy button answers a click with a
  spring. All of it sits behind `prefers-reduced-motion: no-preference`, so a
  reduced-motion session still gets the same layout with no animation.
- **Custom sliders** — drag the track, enter an exact value, or use the arrow,
  Page Up/Down, and Home/End keys. Slider values show their units.
- **Colour picker** — the background field and both text colours open a themed
  picker with a saturation/brightness area, a hue rail, hex entry, the screen
  eyedropper where the browser offers one, and a row of presets. It follows the
  DSH light and dark themes like the rest of the editor.
- **Usage guide** — the question-mark button at the bottom left explains intake,
  ordering, per-image tweaks, free edit, text, and export.
- **Export** — download to the download folder, copy to the clipboard as PNG, or
  insert into the composer draft as an attachment. Every result reports as a pill
  above the footer — the message in the success or error ink, the output size and
  file size beside it — which retires on its own. The copy button additionally
  answers on itself: a spinner while it works, then a tinted success or failure
  state that springs and sends two rings outwards from its edge before returning
  to normal after two seconds.
- **Language** — the editor copy ships in Simplified Chinese, Traditional
  Chinese, and English. **Default settings** at the bottom left carries an
  interface language of its own: pick one there to change the collage alone (the
  choice is saved with the other defaults), or leave it on **Follow DSH**. This
  bundle also registers Traditional Chinese, so DSH's Settings → General →
  Language lists it too; choosing it there translates the editor while the rest
  of DSH falls back to Simplified Chinese.

## Output limits

Four independent limits, all optional, combined — the tightest one wins:

| Limit | Default |
|---|---|
| Max width | 4096 px |
| Max height | 4096 px |
| Max area | no limit |
| Max file size | 8 MiB |

A hard ceiling of 8192 px per side and 32 MiB per file always applies. When the
encoded file is still too large, lossy formats lower their quality in steps and
then the raster scale drops; PNG has no quality knob and goes straight to the
raster scale.

## Defaults

The **gear button at the bottom left** opens a sheet that edits the persisted
initial values. Each option also has a small save button beside its label;
clicking it replaces that option's default with the current value and briefly
shows a checkmark. Default changes also apply to the current preview.

Defaults live in `localStorage` under `dsh-image-merge:defaults:v2`.

## Where it appears

Registered in `conversation.input.left`, the composer tool row, so it can never
cover the workspace picker or any other popup. The editor portals to
`document.body` because the docked composer contains fixed overlays.

Its mask starts below the window's own top strip instead of at the top of the
viewport: the editor reads the layout's `--dsh-frame-chrome-top` (the caption
height on Windows, `0px` elsewhere), so the caption row with the application and
edit menus stays visible and clickable while the editor is open, the way the
built-in dialogs behave.

The editor deliberately does **not** set `aria-modal="true"`: the composer's
file router treats `[role="dialog"][aria-modal="true"]` as a foreground modal and
refuses to address the composer behind it, which would break **Insert into
composer**.

## Configuration

None on the Host side. Every option lives in the editor and is per-session;
only the defaults are persisted.

## Release

The version in `package.json` is the release version, and a `v<version>` tag is
the release trigger. Pushing the tag runs
[the release workflow](.github/workflows/release.yml), which refuses to publish
unless the tag matches `package.json`, then packs the tarball, verifies it, and
attaches it to a GitHub Release.

```sh
npm run version:bump -- patch   # or minor, major, or an exact version
git add package.json && git commit -m "Release 1.0.1"
git tag v1.0.1 && git push origin main --follow-tags
```

The release carries three assets:

| Asset | Purpose |
|---|---|
| `dsh-image-merge.tgz` | The archive whose name carries no version, which is what `releases/latest/download/` resolves. |
| `dsh-image-merge-<version>.tgz` | The same bytes, kept under a versioned name for the record. |
| `SHA256SUMS` | The digest of `dsh-image-merge.tgz`. |

Run the same checks locally before tagging:

```sh
npm run preflight      # tag/version agreement, installable patch, packed file list
npm run pack           # write dist/dsh-image-merge.tgz and dist/SHA256SUMS
npm run verify:release -- dist/dsh-image-merge.tgz <version>
```

The same procedure is written for agents as the project skill
[`dsh-plugin-release`](.dsh/skills/dsh-plugin-release/SKILL.md), which DSH
discovers from `.dsh/skills` whenever this repository is the working directory.

### Marketplace listing

The community market reads two things from this repository: the `dsh-plugin`
topic, and a `dsh.bundle.patch` declaration in `package.json`. The curated
listing is a one-file pull request to
[`awesome-dsh-plugin/awesome-dsh-plugin`](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin);
the entry to submit is kept at
[`release/awesome-dsh-plugin.yml`](release/awesome-dsh-plugin.yml) and is copied
there as `data/plugins/Aaronlan2__dsh-image-merge.yml`. Re-check it whenever the
plugin's behaviour changes, because the market verifies the description against
the code.
