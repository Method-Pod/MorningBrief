import { createIcon } from "../create-icon"

/** Abrir fora */
export const ExternalLinkIcon = createIcon("ExternalLinkIcon", () => (
  <>
    <path d="M10 4.5H7.5A3.5 3.5 0 0 0 4 8v8.5A3.5 3.5 0 0 0 7.5 20H16a3.5 3.5 0 0 0 3.5-3.5V14" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M13.5 4H20v6.5" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M20 4l-8.5 8.5" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default ExternalLinkIcon
