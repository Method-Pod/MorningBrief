import { createIcon } from "../create-icon"

/** TV */
export const TvIcon = createIcon("TvIcon", () => (
  <>
    <rect x="2.5" y="6.5" width="19" height="13.5" rx="3.5" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <rect x="2.5" y="6.5" width="19" height="13.5" rx="3.5" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M8 2.5l4 4 4-4" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default TvIcon
