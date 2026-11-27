import { createIcon } from "../create-icon"

/** Clientes */
export const UsersIcon = createIcon("UsersIcon", () => (
  <>
    <circle cx="9" cy="8" r="3.5" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <circle cx="9" cy="8" r="3.5" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M15.5 4.6a3.5 3.5 0 0 1 0 6.8" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M18 14.2a5 5 0 0 1 3 4.8v1" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default UsersIcon
