import { createIcon } from "../create-icon"

/** Riscado */
export const StrikethroughIcon = createIcon("StrikethroughIcon", () => (
  <>
    <path d="M16.5 7.5c-.5-1.8-2.3-3-4.5-3-2.6 0-4.5 1.4-4.5 3.4 0 1.5.9 2.5 2.4 3.1" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M15.9 13.5c.6.6 1 1.4 1 2.4 0 2.1-1.9 3.6-4.6 3.6-2.3 0-4.1-1.2-4.8-3" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M4 12h16" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default StrikethroughIcon
