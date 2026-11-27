import { createIcon } from "../create-icon"

/** Explorar */
export const CompassIcon = createIcon("CompassIcon", () => (
  <>
    <path d="M15.5 8.5l-1.9 5.1-5.1 1.9 1.9-5.1z" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <circle cx="12" cy="12" r="9.5" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M15.5 8.5l-1.9 5.1-5.1 1.9 1.9-5.1z" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default CompassIcon
