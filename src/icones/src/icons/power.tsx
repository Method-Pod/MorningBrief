import { createIcon } from "../create-icon"

/** Ligar e desligar */
export const PowerIcon = createIcon("PowerIcon", () => (
  <>
    <path d="M12 3v8" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M17.3 6.7a7.5 7.5 0 1 1-10.6 0" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default PowerIcon
