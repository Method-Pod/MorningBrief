import { createIcon } from "../create-icon"

/** Seguir */
export const ArrowRightIcon = createIcon("ArrowRightIcon", () => (
  <>
    <path d="M5 12h14" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M13 6l6 6-6 6" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default ArrowRightIcon
