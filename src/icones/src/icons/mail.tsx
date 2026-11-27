import { createIcon } from "../create-icon"

/** E-mail */
export const MailIcon = createIcon("MailIcon", () => (
  <>
    <rect x="2.5" y="5" width="19" height="14" rx="3.5" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <rect x="2.5" y="5" width="19" height="14" rx="3.5" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M3.5 7.5l7.3 5.3a2 2 0 0 0 2.4 0l7.3-5.3" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default MailIcon
