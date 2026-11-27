import { createIcon } from "../create-icon"

/** Notificacoes */
export const BellIcon = createIcon("BellIcon", () => (
  <>
    <path d="M6 16V10.5a6 6 0 0 1 12 0V16l1.6 2.1a.6.6 0 0 1-.5 1H4.9a.6.6 0 0 1-.5-1z" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <path d="M6 16V10.5a6 6 0 0 1 12 0V16l1.6 2.1a.6.6 0 0 1-.5 1H4.9a.6.6 0 0 1-.5-1z" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M10 21.6h4" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default BellIcon
