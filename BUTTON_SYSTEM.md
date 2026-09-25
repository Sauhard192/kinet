# Button system

`Button` and `IconButton` share `variant` and `size` props. Defaults: `variant="tertiary"`, `size="md"`.

| Variant | Appearance | Usage |
| --- | --- | --- |
| primary | Solid black with white content | Export, Save, Play/Pause, completion OK |
| secondary | Neutral outlined | Cancel, Undo, Redo, Restart |
| tertiary | Text/icon without visible border; neutral hover | Close and low-emphasis actions |

| Size | Button minimum height | IconButton dimensions |
| --- | --- | --- |
| sm | 28 px | 28 × 28 px |
| md | 32 px | 32 × 32 px |
| lg | 44 px | 44 × 44 px |

Text buttons fit their content. Mobile/coarse-pointer controls use a minimum 44 px height. Icon buttons expand to 44 × 44 px. `IconButton` accepts `name`, accessible `label`, and optional `iconSize` independently from target size.

Modal close retains a 44 × 44 px target and centered 24 px icon, with the whole target offset to align with the content margin.

`SegmentedControl` has no size prop or size variants: one consistent option height (28 px minimum on desktop, 44 px on touch), with selected/unselected states. `SelectableCard` remains content-sized. Selection state is separate from action-button purpose.

Disabled, focus, hover and pressed states are shared. No gradient or success button variant remains. Use tokens from `src/styles/tokens.css` and shared styles in `src/styles/styles.css`.
