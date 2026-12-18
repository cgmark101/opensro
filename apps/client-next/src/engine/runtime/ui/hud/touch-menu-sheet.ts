/*
===========================================================================

touch-menu-sheet.ts - the compact touch menu: one big button, one sheet

Port-only, not native. The compact HUD used to spend its bottom row on
eleven 40-pixel tool buttons, most of them narrower than a finger. This
module replaces that row with one wide Menu button plus the quickslot
page arrows, and moves the tools into a sheet anchored to the right
edge, above the quickslots, with finger-sized rows.

The sheet owns no destinations: every row reuses the control id the old
tool row published, so ui.ts routes a row exactly as it routed the tool
(hud-menu opens the main popup, toggle-window:* toggles a panel,
compact-* toggles a compact overlay, item-mall opens the mall). The
only new id is the Menu button itself, because hud-menu already means
"open the main popup". Selecting a row closes the sheet and then falls
through to the existing handler: activate reports ACTIVATION_NONE for a
row, so the caller's chain still reaches that handler. The one id that
never reaches this module is item-mall, which ui.ts handles earlier in
its activate chain; the sheet then simply stays open behind the mall
and is still there when the mall closes.

===========================================================================
*/
import type { UiRect } from "@/engine/contracts/ui";
import type { UiAuthoredFrame } from "../frame/frame-contract";
import type { HudCompactLayout } from "./hud-view";
import { ACTIVATION_DIRTY, ACTIVATION_NONE } from "./hud-view";
import type { HudActivation } from "./hud-view";

// The new bottom-row button; hud-menu keeps its native meaning.
export const TOUCH_MENU_ID = "touch-menu";
// Sheet rows keep a finger-sized height even on the shortest landscape
// phone the compact layout serves.
export const TOUCH_MENU_ROW_HEIGHT = 56;
// The tools the old compact row published, in its order, minus the page
// arrows, which stay on the bottom row. Ids are reused verbatim.
export const TOUCH_MENU_ENTRIES: readonly (readonly [string, string])[] = [
	[ "hud-menu", "Menu" ],
	[ "toggle-window:System", "Opts" ],
	[ "toggle-window:Guild", "Guild" ],
	[ "item-mall", "Mall" ],
	[ "compact-chat", "Chat" ],
	[ "compact-status", "Log" ],
	[ "compact-extra", "Extra" ],
	[ "compact-map", "Map" ],
	[ "compact-pets", "Pets" ]
];
// Bottom row geometry: the row the compact layout reserves for tools.
const BAR_HEIGHT = 40;
const BAR_MARGIN = 4;
const MENU_WIDTH = 176;
const PAGE_WIDTH = 72;
// Sheet geometry. Nine 56-pixel rows cannot stack in the height a
// landscape phone leaves above the quickslots, so the sheet is a grid:
// three columns when they fit at a useful width, two when they do not.
const SHEET_MARGIN = 8;
const SHEET_PADDING = 8;
const SHEET_GAP = 8;
const SHEET_COLUMNS_WIDE = 3;
const SHEET_COLUMNS_NARROW = 2;
const SHEET_COLUMN_MIN_WIDTH = 120;
const SHEET_COLUMN_MAX_WIDTH = 148;
// The frame button primitive draws 24 pixels tall; it is centred in its
// row and the published control rect grows to the whole row, the same
// trick the old compact tool row used.
const BUTTON_HEIGHT = 24;
// Sheet backing: the window frame's dark fill, slightly translucent so
// the world stays readable behind the sheet's gaps.
const SHEET_FILL: readonly [number, number, number, number] = [ 0.06, 0.075, 0.065, 0.94 ];
// Rectangle tuple components.
const RECT_WIDTH = 2;
const RECT_HEIGHT = 3;

/*
================
TouchMenuBarLayout

The bottom row: Menu on the left, page arrows on the right.
================
*/
export interface TouchMenuBarLayout {
	readonly menu: UiRect;
	readonly prev: UiRect;
	readonly next: UiRect;
}

/*
================
TouchMenuSheetLayout

The open sheet: its backing rect and one rect per entry, in entry order.
================
*/
export interface TouchMenuSheetLayout {
	readonly sheet: UiRect;
	readonly rows: readonly { readonly id: string; readonly label: string; readonly rect: UiRect; }[];
}

/*
================
touchMenuBarLayout

Pure geometry for the bottom row, so tests can pin it without a frame.
The row sits where the compact layout put its tools: BAR_HEIGHT tall,
BAR_MARGIN above the bottom edge. On a screen too narrow for the full
row the Menu button gives up width first; the page arrows keep theirs.
================
*/
export function touchMenuBarLayout( width: number, height: number ): TouchMenuBarLayout {
	const y = height - BAR_HEIGHT - BAR_MARGIN;
	const menuWidth = Math.max( 0, Math.min( MENU_WIDTH, width - BAR_MARGIN * 2 - PAGE_WIDTH * 2 - SHEET_GAP * 2 ) );
	return {
		menu: [ BAR_MARGIN, y, menuWidth, BAR_HEIGHT ],
		prev: [ width - BAR_MARGIN - PAGE_WIDTH * 2 - SHEET_GAP, y, PAGE_WIDTH, BAR_HEIGHT ],
		next: [ width - BAR_MARGIN - PAGE_WIDTH, y, PAGE_WIDTH, BAR_HEIGHT ]
	};
}

/*
================
touchMenuSheetLayout

Pure geometry for the open sheet. It is anchored to the right edge and
its bottom stays above compactTop (the top of the compact block, whose
first row is the quickslots), so the sheet never covers a slot on the
landscape sizes the compact layout serves. Rows are TOUCH_MENU_ROW_HEIGHT
tall; on a screen too short for that above the slots the sheet keeps
its row height and reaches up to the top margin instead of shrinking
the targets.
================
*/
export function touchMenuSheetLayout(
	width: number,
	height: number,
	compactTop: number
): TouchMenuSheetLayout {
	const wideWidth = SHEET_COLUMNS_WIDE * SHEET_COLUMN_MIN_WIDTH +
		SHEET_GAP * (SHEET_COLUMNS_WIDE - 1) + SHEET_PADDING * 2 + SHEET_MARGIN * 2;
	const columns = width >= wideWidth ? SHEET_COLUMNS_WIDE : SHEET_COLUMNS_NARROW;
	const rows = Math.ceil( TOUCH_MENU_ENTRIES.length / columns );
	const available = width - SHEET_MARGIN * 2 - SHEET_PADDING * 2 - SHEET_GAP * (columns - 1);
	const columnWidth = Math.max( 0, Math.min( SHEET_COLUMN_MAX_WIDTH, Math.floor( available / columns ) ) );
	const sheetWidth = columns * columnWidth + SHEET_GAP * (columns - 1) + SHEET_PADDING * 2;
	const sheetHeight = rows * TOUCH_MENU_ROW_HEIGHT + SHEET_GAP * (rows - 1) + SHEET_PADDING * 2;
	const sheetX = width - SHEET_MARGIN - sheetWidth;
	const sheetY = Math.max( SHEET_MARGIN, Math.min( compactTop - SHEET_MARGIN - sheetHeight, height - sheetHeight ) );
	return {
		sheet: [ sheetX, sheetY, sheetWidth, sheetHeight ],
		rows: TOUCH_MENU_ENTRIES.map( ( [id, label], index ) => ({
			id,
			label,
			rect: [
				sheetX + SHEET_PADDING + index % columns * (columnWidth + SHEET_GAP),
				sheetY + SHEET_PADDING + Math.floor( index / columns ) * (TOUCH_MENU_ROW_HEIGHT + SHEET_GAP),
				columnWidth,
				TOUCH_MENU_ROW_HEIGHT
			] as UiRect
		}) )
	};
}

/*
================
TouchMenuDraw

The two frame primitives the sheet draws with, lent by the hotbar owner
from the shared HUD draw helpers.
================
*/
export interface TouchMenuDraw {
	rect( frame: UiAuthoredFrame, r: UiRect, color: readonly [number, number, number, number] ): void;
	button(
		frame: UiAuthoredFrame,
		id: string,
		value: string,
		x: number,
		y: number,
		width: number,
		disabled: boolean,
		selected: boolean
	): void;
}

/*
================
createTouchMenuSheet

Owns the sheet's open state. The hotbar owner draws it in place of the
old compact tool row and offers it every activation first.
================
*/
export function createTouchMenuSheet( draw: TouchMenuDraw ) {
	let open = false;
	/*
	================
	bigButton

	Draw one finger-sized button: the 24-pixel primitive centred in the
	rect, with the published control rect grown to the whole rect.
	================
	*/
	function bigButton( frame: UiAuthoredFrame, id: string, label: string, r: UiRect, selected: boolean ) {
		draw.button(
			frame,
			id,
			label,
			r[0],
			r[1] + Math.floor( (r[RECT_HEIGHT] - BUTTON_HEIGHT) / 2 ),
			r[RECT_WIDTH],
			false,
			selected
		);
		frame.controls[frame.controls.length - 1] = { ...frame.controls[frame.controls.length - 1]!, rect: r };
		frame.blocks.push( r );
	}
	return {
		/*
		================
		isOpen
		================
		*/
		isOpen() {
			return open;
		},
		/*
		================
		draw

		The bottom row always; the sheet above it while open. Leaving the
		compact layout closes the sheet, so returning to it starts shut.
		================
		*/
		draw( frame: UiAuthoredFrame, compact: HudCompactLayout | null ) {
			if ( !compact ) {
				open = false;
				return;
			}
			const width = frame.full[RECT_WIDTH], height = frame.full[RECT_HEIGHT];
			const bar = touchMenuBarLayout( width, height );
			bigButton( frame, TOUCH_MENU_ID, "Menu", bar.menu, open );
			bigButton( frame, "hotbar-prev", "<", bar.prev, false );
			bigButton( frame, "hotbar-next", ">", bar.next, false );
			if ( !open ) return;
			const layout = touchMenuSheetLayout( width, height, compact.top );
			draw.rect( frame, layout.sheet, SHEET_FILL );
			frame.blocks.push( layout.sheet );
			for ( const row of layout.rows ) {
				bigButton( frame, row.id, row.label, row.rect, row.id === "compact-" + compact.overlay );
			}
		},
		/*
		================
		activate

		The Menu button toggles the sheet and consumes the activation. A
		sheet row only closes the sheet and reports ACTIVATION_NONE, so
		the existing handler for its reused id still runs.
		================
		*/
		activate( id: string ): HudActivation {
			if ( id === TOUCH_MENU_ID ) {
				open = !open;
				return ACTIVATION_DIRTY;
			}
			if ( open && TOUCH_MENU_ENTRIES.some( ( [entry] ) => entry === id ) ) open = false;
			return ACTIVATION_NONE;
		}
	};
}
