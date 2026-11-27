import { createIcon } from "../create-icon"

/** Sol entre nuvens */
export const SunDimIcon = createIcon("SunDimIcon", () => (
  <>
    <circle cx="12" cy="12" r="4" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <circle cx="12" cy="12" r="4" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="12" cy="4" r="1.05" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="12" cy="20" r="1.05" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="4" cy="12" r="1.05" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="20" cy="12" r="1.05" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="6.34" cy="6.34" r="1.05" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="17.66" cy="17.66" r="1.05" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="6.34" cy="17.66" r="1.05" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="17.66" cy="6.34" r="1.05" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default SunDimIcon
