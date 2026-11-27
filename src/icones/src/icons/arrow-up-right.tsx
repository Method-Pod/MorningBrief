import { createIcon } from "../create-icon"

/** Abrir */
export const ArrowUpRightIcon = createIcon("ArrowUpRightIcon", () => (
  <>
    <path d="M7 17L17 7" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M8 7h9v9" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default ArrowUpRightIcon
