import { createIcon } from "../create-icon"

/** Contas */
export const WalletIcon = createIcon("WalletIcon", () => (
  <>
    <rect x="3" y="6.5" width="18" height="14.5" rx="4" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <path d="M6 6.5l8.9-3.2a1.6 1.6 0 0 1 2.1 1.5v1.7" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <rect x="3" y="6.5" width="18" height="14.5" rx="4" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M21 11h-3.3a2.75 2.75 0 0 0 0 5.5H21" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="17.7" cy="13.75" r="1" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default WalletIcon
