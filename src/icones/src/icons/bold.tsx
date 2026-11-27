import { createIcon } from "../create-icon"

/** Negrito */
export const BoldIcon = createIcon("BoldIcon", () => (
  <>
    <path d="M7 12h6.5a3.75 3.75 0 0 1 0 7.5H7V4.5h5.5a3.75 3.75 0 0 1 0 7.5" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default BoldIcon
