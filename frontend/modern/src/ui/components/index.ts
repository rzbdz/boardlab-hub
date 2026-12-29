/** Barrel exports for shared feature-agnostic components. */
export { Button, IconButton, type ButtonProps, type ButtonVariant, type IconButtonProps } from './Button.tsx'
export { Console, type ConsoleDie } from './Console.tsx'
export { Dialog } from './Dialog.tsx'
export { Field, SearchField } from './Field.tsx'
export {
  displayHolder,
  formatDuration,
  formatFriendlyDateTime,
  formatLocalDateTime,
  formatShortClock,
  formatTime,
  isAgentHolder,
  shortHolder,
  shortenLinks,
  shortLink,
} from './format.ts'
export * from './icons.tsx'
export { Menu, type MenuItem } from './Menu.tsx'
export { GroupedList, Panel, Row, type PanelProps, type RowProps } from './Panel.tsx'
export {
  Avatar,
  Disclosure,
  EmptyState,
  KvList,
  SlotGlyph,
  StatusDot,
  Switch,
  type DotTone,
  type KvItem,
  type SlotTone,
} from './Primitives.tsx'
export { Segmented, type SegmentedOption } from './Segmented.tsx'
export { Sheet } from './Sheet.tsx'
export { Toasts, type ToastItem } from './Toasts.tsx'
