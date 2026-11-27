import { createIcon } from "../create-icon"

/** Mostrar */
export const EyeIcon = createIcon("EyeIcon", () => (
  <>
    <path d="M2.5 12c2-4.3 5.4-7 9.5-7s7.5 2.7 9.5 7c-2 4.3-5.4 7-9.5 7s-7.5-2.7-9.5-7z" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <path d="M2.5 12c2-4.3 5.4-7 9.5-7s7.5 2.7 9.5 7c-2 4.3-5.4 7-9.5 7s-7.5-2.7-9.5-7z" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="12" cy="12" r="3" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default EyeIcon
