import { createIcon } from "../create-icon"

/** Aguardando */
export const HourglassIcon = createIcon("HourglassIcon", () => (
  <>
    <path d="M6 3h12" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M6 21h12" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M7.5 3v2.5a4 4 0 0 0 1.3 2.9L12 12l3.2-3.6a4 4 0 0 0 1.3-2.9V3" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M7.5 21v-2.5a4 4 0 0 1 1.3-2.9L12 12l3.2 3.6a4 4 0 0 1 1.3 2.9V21" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default HourglassIcon
