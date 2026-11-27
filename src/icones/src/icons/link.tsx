import { createIcon } from "../create-icon"

/** Link */
export const LinkIcon = createIcon("LinkIcon", () => (
  <>
    <path d="M9 7.5H8a4.5 4.5 0 0 0 0 9h1" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M15 7.5h1a4.5 4.5 0 0 1 0 9h-1" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M8.5 12h7" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default LinkIcon
