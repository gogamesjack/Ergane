# Ergane — developer handoff

Ergane is an offline-capable, local-first art webapp for McKayla, named for Athena Ergane, patron of crafts. The visual direction is black-figure Greek pottery, terracotta, warm parchment, owl seals and a restrained modern studio layout. Desktop gets persistent side panels; touch devices get bottom navigation with slide-in tools/layers/history, large tap targets, Pointer Events, stylus pressure and two-finger pan/zoom.

## Run

No framework, build step, login, external services or dependencies.

```sh
python3 -m http.server 8000
```

Open http://localhost:8000/. To use from a phone or iPad, host the whole directory on an HTTPS static host or use the computer's LAN address while the server is running. HTTPS (or localhost) enables offline caching and browser installation. Do not open the HTML directly using file://; ES modules, cookies and IndexedDB need a normal browser origin. Browser storage is separate for each origin, device and browser profile.

## Files

- `index.html`: gallery, title search, blank canvases, reference/artwork imports, .ergane import, project deletion and archive export.
- `editor.html`, `studio.css`, `studio.js`: responsive studio, canvas gestures, HSLA controls, palettes, tool parameters, layers, selectable move history, undo/redo, exports and autosaving.
- `theme.css`: shared pottery-inspired styles.
- `core.js`: versioned document model, IndexedDB persistence, legacy migration, HSLA conversions, move grouping and ZIP import/export.
- `engine.js`: deterministic per-layer replay and compositing. Canvas bitmaps are render caches, **not** the editable source of truth. Imported images are assets; gallery previews are derived thumbnails.
- `manifest.webmanifest`, `sw.js`, `icon-*.png`: optional installable/offline app shell. The service worker caches code, not document content. Increment the cache version if changing shell structure.
- `premium.js`: selection geometry, textured brush presets, effects and symmetry helpers.
- `tests/*.test.mjs` and `tests/browser-smoke.html`: automated model and browser integration tests.

## Project format and replay

A v2 project has stable IDs, dimensions, name, ordered layer metadata, active layer ID, an ordered array of moves, image assets, palette and a derived thumbnail. Each move has a unique ID, group ID, target layer ID, operation type and its parameters (points, HSLA, size, pressure, hardness etc.). The engine renders moves in their original global order onto that move's assigned layer, then composites layers bottom-to-top with visibility, opacity and blend mode.

History grouping never destroys constituent operations or changes replay order. Automatic grouping applies only to recent nearby strokes with matching tool and settings. Explicit groups can be selected, moved, merged, separated or deleted. Transfer preserves IDs and chronology. A transfer of an eraser, fill, shading or transform operation intentionally re-evaluates that operation against the destination layer at that point in the history; it may look different because its underlying pixels are different. Fill from visible layers instead records the selected region as compact runs so its shape stays fixed when reassigned. This is how one can color line art on a separate layer.

Use History → Last 20 (optionally Active layer only) → select a target → Move selected. Selection highlights bounds or seed positions, not the actual final ink footprint. Locked layers cannot have their selected moves edited until unlocked. Merge only operates on groups from the same layer and is non-destructive. Separate restores individual operations. Undo/redo includes grouping, movement, deletion and layer settings. Explicit Save establishes a new undo checkpoint; however saved move groups can still be separated and moved. Up to 80 session-level undo checkpoints are retained; committed move history is independent of that limit.

## Storage and export

IndexedDB database `ergane` schema 3 has `projects` (full documents) and `gallery` (lightweight metadata/thumbnail records) stores. It updates both atomically. The `ergane_projects` cookie mirrors recent project metadata and is capped safely below 4 KB. A cookie cannot hold real artwork/history; IndexedDB is authoritative and project deletion removes its records. Old cookie/localStorage projects and old IndexedDB bitmap layers are migrated into the new model, using a base image operation for a legacy bitmap. Pre-migration stroke history never existed and cannot be reconstructed.

Changes autosave after completion on the same browser/origin. IndexedDB is not cloud sync and can be purged by browsers or user actions. Export backups regularly. The explicit Save button flushes storage and resets session undo/redo, not full move history. The app waits for queued autosaves when Gallery is clicked and reports failures.

An `.ergane` is a standard ZIP STORE archive (no compression library required) containing:
- `manifest.json`: document metadata, ordered layers, palette and active layer.
- `history.json`: all retained individual operations and group IDs.
- `assets.json`: image data URLs referenced by import operations.

Archive import checks CRC and supported schema, then creates a new project ID. ZIP files created by other tools must use STORE (uncompressed) mode. PNG exports flatten visible layers at the document's original resolution, optionally filled white or transparent.

## Testing

```sh
node --test tests/core.test.mjs
```

Manual browser smoke test (desktop Safari/Chrome, iPad/iOS Safari or Chrome, Android Chrome, Win11 Chrome):
1. Create a 1024×768 project; draw 3 marks on Layer 1. Add Layer 2 and draw more.
2. History: choose Layer 1, select two moves, transfer to Layer 2. Hide Layer 2 and confirm the marks disappear. Undo and redo; confirm intervening marks remain.
3. Group two moves, undo merge, remerge, separate. Save, refresh and confirm all individual moves retain their group assignments and layers.
4. Create a closed line shape, add a layer below it, enable Fill from visible layers and fill the interior; test tolerance and global fill. Use RGBA hex, hue-only colorify, shading, gradients, eraser and pressure.
5. Import a reference image. Confirm it is on its own locked layer. Unlock if needed to reposition or transform.
6. Export transparent and white-background PNGs, export .ergane, reimport it from Gallery, verify layers and history.
7. On touch: test tool/layer drawers, drawing, pinch and drag, landscape/portrait, stylus pressure and the action buttons. Test install/offline after a successful initial HTTPS load.

Known limits: no cross-device sync, collaborative editing, full typography editor, or mesh warps. Maximum dimensions 4096×4096; high-resolution projects with many layers or long histories may be memory intensive on phones. Text uses the device's Georgia/serif fonts and may differ slightly across platforms. Browser tests were not run within the restricted workspace because localhost binding and headless Chrome execution were unavailable. Automated tests verify the underlying data/model logic, not visual browser behavior. Future optimization: cache replay checkpoints per layer for very long histories; avoid rebuilding unchanged layers after a transfer.

## Premium editor expansion (current)

New `premium.js` contains pure run-length selection geometry, boolean masks, feather/grow/shrink, premultiplied pixel blending, deterministic brush PRNG/stamp sampling, symmetry matrices and image effects. No dependencies were added. The existing format version remains 2; older Ergane documents are still supported, while older editor builds cannot interpret new operation types.

### Selections and transforms

- Rectangle and ellipse marquee, freehand lasso, magic wand (connected or all matching pixels, active layer or visible composite), select canvas, select opaque ink, deselect, invert. Replace, add, subtract, intersect, grow, shrink and feather.
- Workspace selections are temporary interaction state. Every painting/erasing/fill/effect move created with a selection captures its compact `selection: {runs, feather}` mask; it will replay at the same coordinates after layer reassignments. The overlay is not exported.
- Rotate around the selection bounds or canvas center, independent X/Y scaling, numeric offsets, nearest-neighbor or smooth interpolation, live preview, copy-transform, and drag using Move ink. Transform automatically updates the workspace selection on commit. It stores operation parameters, not the transformed bitmap.
- Copy/cut/paste uses an internal editable clipboard containing a snapshot of the source layer's prior operation recipe and the selected mask. Paste stores that recipe in its move, referencing original image assets only when needed. A separate bitmap is not saved, and pasted content can replay even if the source marks are moved or deleted later. Nested recipes can grow, so very large/repeated copies may be expensive. Clipboard is session-local; it is not the system image clipboard. Cut/erase and fill capture their selection. Transforms and paste intentionally bypass alpha lock; ordinary paint/filter operations record alpha lock at the time of each move.
- Effects, transformations, brush strokes and pasted recipes can be selected, grouped, separated, deleted, reassigned to other layers, undone/redone and preserved in an .ergane file. As with earlier fills and erasers, contextual operations act on the destination layer at their original chronological position, so a moved transform can have a different visual result if there are different preceding marks.

### Brush presets and additional premium tools

Ten deterministic presets: round ink, airbrush, graphite pencil, charcoal, dry chalk, watercolor, bristle paint, calligraphy nib, spray and stipple. Each new stroke stores its preset, seed, spacing, flow, nib angle, existing size/hardness/opacity, pressure settings, taper, symmetry and processed stabilized points. Texture randomness is seeded when the stroke is created and is deterministic during replay on the same browser renderer.

34 additional features beyond the core selection/transform/texture request:

1. Horizontal mirror drawing; 2. vertical mirror drawing; 3. adjustable radial symmetry (also both-axis mode).
4. Stroke stabilization; 5. stamp spacing; 6. brush flow; 7. nib rotation; 8. pressure-sensitive opacity; 9. stroke taper.
10. Adjustable regular polygons; 11. adjustable stars; 12. radial gradients; 13. two-pigment gradients.
14. Grid overlay; 15. construction snap-to-grid; 16. rule-of-thirds guides; 17. mirrored canvas view (does not alter art).
18. Alpha lock; 19. clipping to the nearest underlying unclipped layer.
20. Hue shift; 21. saturation; 22. lightness; 23. contrast; 24. grayscale; 25. invert; 26. blur; 27. sharpen; 28. posterize; 29. pixelate; 30. seeded grain; 31. pigment outline.
32. History scrubbing/playback (preview uses current layer visibility/composite settings, not historical metadata).
33. JPEG export; 34. WebP export when supported by the browser.

Controls live in collapsible Selection & Transform, Brush Dynamics, Construction & Guides, and Adjustments & Effects sections. The canvas toolbar selection button opens the selection section on touch layouts. Keyboard shortcuts include M (marquee), Q (lasso), W (wand), V (move), G (gradient), Ctrl/Command-A/C/X/V/D (select all/copy/cut/paste/deselect), Delete (erase selection), and previous undo/redo.

### Premium testing

```sh
node --test tests/*.test.mjs
```

18 automated tests pass, including selection geometry/boolean operations/morphology, premultiplied blending, deterministic effects, brush sampling, symmetry, selected-effect dispatch, and premium .ergane roundtrip/reassignment. A real-browser Canvas integration harness is available at `http://localhost:8000/tests/browser-smoke.html` when serving the repository locally; it covers transform pixel coordinates, paste recipes, all brush presets, clipping, alpha lock, and archive/reassignment replay. The workspace sandbox denied localhost socket binding, so the browser harness was authored and syntax-checked but not executed here.

Additional manual UI checks: lasso and wand on touch, brush dynamics and symmetry, mask feathering and transform previews, cut/paste from an image layer then delete the source layer and export/reimport, clipping and filtering, mirrored view pointer alignment, history preview/playback, and JPEG/WebP download on iOS/iPadOS/Android/desktop. Large selections, complex effects, and many-layer canvases are still memory-intensive; cap canvas size and keep incremental replay optimizations in mind. Pixel-perfect cross-browser rendering depends on each browser's Canvas 2D antialiasing and fonts.

## UI polish and performance pass (current layout)

The studio now uses six task-specific tabs in its tool panel: Tools, Color, Options, Select, Effects, Guides. Options are contextual to the active instrument; all existing controls remain in the document and retain their values when the section is hidden. The desktop has side panels and the canvas quick bar; widths up to 1100 CSS pixels, or coarse-pointer devices up to 1400 CSS pixels, use dismissible drawers. Phones up to 600 pixels use bottom sheets. The five-button bottom dock opens Tools, Color, Draw, Layers, or History. Dismiss by tapping the backdrop, the close button, the active dock button again, or Escape. The backdrop consumes the tap instead of painting behind the panel. Focus mode hides the studio chrome while retaining the zoom bar and Exit focus control.

Quick controls directly above the canvas select Brush, Eraser, Eyedropper, Fill, all tools, pigment, size (on wider layouts) and contextual Options. Select opens selection/transform controls. On very narrow phones, size is in Options to avoid overflow. Layer properties collapse, history is paginated 50 groups at a time, and the selected groups remain selected across pages. All groups still participate in operations; the canvas highlight is limited to 500 individual operations to protect interactivity. Gallery cards are keyboard accessible, searchable, sortable and paginated 24 at a time; thumbnails lazy-load. Rename and text placement use themed dialogs instead of browser prompts. The pigment panel now has a touch-accessible saved-swatch removal button.

### Render, input, and persistence optimizations

- `Renderer.rebuild` indexes moves by layer, reuses unchanged layer canvases, and replays just the appended suffix when the previous recipe is a prefix. Changed or shortened recipes are replayed on the affected layer, not every layer. `revisions` drives layer thumbnail caching. Move objects must remain immutable after commit.
- Normal unsymmetrical brush/eraser previews without taper, alpha lock or a selection retain a seeded stamp mask and append only newly sampled dabs. The spacing phase persists via `appendBrushSamples`. The final operation still uses authoritative full replay. Other preview paths use exact full operation rendering; display composites only affected stroke bounds when possible. Scratch canvases are reused, clip scratch is bounded by the dirty region, and selected/alpha-locked brush pixel readbacks are cropped.
- History counting is incrementally cached for append-only edits, and non-append edits invalidate the cache. Hidden panels are not rebuilt. Thumbnails are redrawn only for changed layer revisions. Group construction is linear in moves and orders groups by their last operation.
- Autosave marks edits dirty immediately and coalesces writes after approximately 420 ms idle, with a 1.8-second scheduling ceiling during continuous edits (individual slow storage writes or other busy operations can delay completion). There is at most one storage write in flight; explicit Save and the Gallery link flush remaining edits. Visibility/pagehide also attempt a flush. Thumbnail generation cannot prevent saving the actual document, and thumbnails/exports ignore transient draft/transform previews. Cookie mirroring no longer reads all gallery thumbnails after every save.
- Pointer input coalesces near-identical samples, schedules pan/zoom and lasso guide updates on animation frames, and preserves the final pen sample. Active pen input takes priority over incidental touch pointers, while ordinary two-finger pinch/pan still works. Fill, eyedropper, text and Bézier point activation wait for pointer-up so a pinch does not unintentionally place them. This is software pointer prioritization, not a guarantee of hardware-level palm rejection.
- Fixed stale history-preview replay caches after scrubbing backwards; incomplete archive moves now fail validation before rendering; failed image imports restore the prior document; empty numeric fields use defaults; same-layer history transfers are disabled; save exceptions and preview failures are reported. The offline shell cache has been bumped to v4.

### Current verification

Run `node --test tests/*.test.mjs` (24 tests passing at this pass). New `tests/performance.test.mjs` checks incremental sampling equivalence, bounds, history ordering, per-layer cache reuse, and invalid archives. `tests/ui-wiring.test.mjs` verifies startup and key drawer/pigment/focus workflows using deliberately mocked DOM, Canvas and storage objects. `tests/browser-smoke.html` now also checks native Canvas dirty-region vs full replay, live stamp preview and layer cache behavior. All inline JS and modules were syntax checked, HTML tag nesting and IDs checked, and all literal editor control references verified.

The workspace again denied localhost socket binding, so the native browser harness and actual visual/touch layouts have not been run on a real device. Run `python3 -m http.server 8000`, visit the app and `/tests/browser-smoke.html`, then test iPad portrait/landscape and a narrow phone. Verify focus mode, drawer taps, finger pinch, Apple Pencil plus resting palm, color and layer changes, long history, save during/after edits, touch text placement, and .ergane round trip. No measured device frame-rate claims are made. The deferred-save window and browser storage eviction are still reasons to export important projects; large full-canvas effects, symmetric or tapered textured previews, and full replay of a long edited layer can remain expensive on older mobile hardware.

## Direct-file startup repair (Dec 17)
Chrome was actually opening `index.html` as a `file://` URL, so module fetch/CORS rules prevented all the JavaScript event handlers from initializing. Both HTML pages now load the checked-in classic-script distribution `ergane.js` (also included in service-worker cache v5). No unsafe Chrome flags, server, internet connection or package install is required for local Chrome use. Edit `core.js`, `premium.js`, `engine.js`, `studio.js`, or `gallery.js` (extracted from index.html), then **run `node build.mjs`** before testing or deploying. `node build.mjs --check` detects a stale bundle; distribution tests also enforce this. Do not edit the generated file directly. Other browsers may impose different local-file storage rules; hosted HTTP(S) is still recommended for cross-device use.

Chrome-native smoke test at `tests/browser-smoke.html` now loads the same distribution with no CORS restrictions. The browser exposed a compositing mismatch: the view's default GPU Canvas and frequent readbacks could differ from replay. Use the consistent readback context and a full authoritative composite on commit; retain cropped, incremental previews while drawing. All 7 native canvas smoke tests pass. Actual Chrome UI verification: new project dialog, project creation from file URL, editor startup, adding a layer, selection, fill, history selection and transfer to another layer, reload with saved history, gallery persistence. A disposable project named "Ergane UI test (safe to delete)" was left in Chrome for user inspection. No real mobile device tests in this pass. 

## Selection, gradients, soft edges and visual history (Dec 17)
- Select > Move selected artwork activates a direct drag transform (whole-pixel translations; moves can extend outside the canvas within archive bounds). Selection guide follows drag. No selection moves the entire active layer. Paste defaults to creating an independent layer from copied editable operation recipes, then selects the region and activates Move ink. Paste here composites into the active layer (overlap can merge with existing pixels); Ctrl/Cmd+C/X/V use the in-app recipe clipboard, not the operating system clipboard.
- Gradient/radial fill options include layer/selection, connected region, or all matching pixels, using tolerance and optionally visible-layer sampling. Region runs are captured from the original canvas at drag start, stored with gradient operation and replayed exactly after transfer; start/end pigment and alpha are stored. Existing gradients retain layer behavior.
- Brush options now expose Edge softness (0 crisp, 100 soft), affecting all textured preset dabs; legacy operations lacking the new property keep their prior brush semantics. Presets set the recommended softness. Vector construction strokes retain normal Canvas antialiasing.
- History uses 64px colored, contrast-aware thumbnails: stroke geometry is simplified into a line/dot silhouette at its position; other operations record a low-resolution actual pixel-difference mask while replaying/committing. Derived thumbnail data is not persisted and is keyed by stable move ID. Large projects may incur extra small-image sampling cost for non-stroke moves.
- Layers > View layers in 3D opens an exploded perspective stack rendered via CSS transforms using reduced-resolution, independent layer images; navigate with wheel, swipe, above/below buttons, range or arrow keys; spacing and tilt adjust the scene. Only nine planes are mounted around the current selection. Edit layer switches the active layer without changing history. Hidden layers are included for inspection, and stacked images show raw layer content rather than clipped/blended composite.
- New archive validation checks softness and gradient scope. Service worker v6, generated bundle rebuilt. 28 Node tests passed and 10 native Canvas tests passed in Chrome. Live UI verified layer viewer and layer navigation, selection, copy, paste to layer, drag transform, history thumbnails, contextual gradient settings, and softness slider. Existing disposable test project was used; no user artwork changed. Real phone/iPad swipe and stylus behavior remain unverified.
