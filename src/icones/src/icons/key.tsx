import { createIcon } from "../create-icon"

/** Chave */
export const KeyIcon = createIcon("KeyIcon", () => (
  <>
    <circle cx="15" cy="9" r="5" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <circle cx="15" cy="9" r="5" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M11.4 12.6L3.5 20.5" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M7 17l2.2 2.2" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="16.5" cy="7.5" r="1.2" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default KeyIcon
