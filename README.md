# Curve Tension (Fontra plugin) v1.0.1

Shows and sets the handle tension of curve segments in the Fontra font editor.

## What it does
- **Panel "Curve Tension"** in the right sidebar (curve icon).
- Select a curve segment: click one of its handles, or select both of its nodes. Several segments at once are fine.
- **Left / right field:** tension of the first / second handle in %. Type a value and press Enter. "mixed" means the selected segments differ.
- **Scale button:** balance, so both handles get the same tension (their average).
- **8 dots:** set both handles to 50, 55, 60, 65, 70, 75, 80 or 85 %. Edit `PRESETS` at the top of `start.js` to change them.
- **− / +:** both handles −1 % / +1 %.
- **On canvas:** a dashed line between the handle tips and the % next to each handle, for selected segments. Switch it off in the glyph display settings: "Curve Tension: percentages".
- All changes can be undone (Cmd+Z / Ctrl+Z). They apply to the source being edited, or to several sources if you edit several at once. Handles keep their direction, so smooth nodes stay smooth. Coordinates are rounded to whole units.

## How the % is measured
Extend both handles until they meet. Tension = handle length ÷ distance from its node to that meeting point. 100 % reaches the meeting point (square); about 55 % is close to a circle. If the handles are parallel or point away from each other, there is no meeting point and the segment is skipped.

## Install
1. In Fontra: menu **Fontra > Plugin Manager**, click **+**.
2. Plugin path, either:
   - a fixed version (recommended): `https://cdn.jsdelivr.net/gh/srfm88/curve-tension@v1.0.1`
   - always the newest: `https://cdn.jsdelivr.net/gh/srfm88/curve-tension@main`
3. Click **Create**, then reload the editor window.

Source: https://github.com/srfm88/curve-tension

## Files
- `plugin.json`: plugin description for Fontra
- `start.js`: panel and canvas display
- `curve-math.js`: the calculation
- `icon.svg`: sidebar icon
- `test/test-math.mjs`: tests for the calculation (`node test/test-math.mjs`)

## License
Copyright (C) 2026 srfm. Licensed under the GNU General Public License v3.0 or later (GPL-3.0-or-later). See `LICENSE`. Provided as is, without any warranty.

Not affiliated with Fontra or any other font editor.
