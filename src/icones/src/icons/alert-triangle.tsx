import { createIcon } from "../create-icon"

/** Atencao */
export const AlertTriangleIcon = createIcon("AlertTriangleIcon", () => (
  <>
    <path d="M10.2 4.6a2.1 2.1 0 0 1 3.6 0l7.4 12.9a2.1 2.1 0 0 1-1.8 3.1H4.6a2.1 2.1 0 0 1-1.8-3.1z" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <path d="M10.2 4.6a2.1 2.1 0 0 1 3.6 0l7.4 12.9a2.1 2.1 0 0 1-1.8 3.1H4.6a2.1 2.1 0 0 1-1.8-3.1z" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M12 9.5v4.3" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="12" cy="17.2" r="1.2" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default AlertTriangleIcon
