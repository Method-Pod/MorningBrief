import { createIcon } from "../create-icon"

/** Pagamento */
export const HandCoinsIcon = createIcon("HandCoinsIcon", () => (
  <>
    <circle cx="14.5" cy="7" r="3.5" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <circle cx="14.5" cy="7" r="3.5" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M3 13.5h2.5l3.2 1.5h4a1.5 1.5 0 0 1 0 3H9" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M12.7 18l5-2.3a1.5 1.5 0 0 1 1.8 2.3l-3.2 2.7a3 3 0 0 1-1.9.7H3" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default HandCoinsIcon
