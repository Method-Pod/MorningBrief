import { createIcon } from "../create-icon"

/** Anotacao */
export const StickyNoteIcon = createIcon("StickyNoteIcon", () => (
  <>
    <path d="M15.5 21H7a3.5 3.5 0 0 1-3.5-3.5v-11A3.5 3.5 0 0 1 7 3h10a3.5 3.5 0 0 1 3.5 3.5V16z" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <path d="M15.5 21H7a3.5 3.5 0 0 1-3.5-3.5v-11A3.5 3.5 0 0 1 7 3h10a3.5 3.5 0 0 1 3.5 3.5V16z" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M15.5 21v-3.5a1.5 1.5 0 0 1 1.5-1.5h3.5" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default StickyNoteIcon
