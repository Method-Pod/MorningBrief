import { createIcon } from "../create-icon"

/** Fixar */
export const PinIcon = createIcon("PinIcon", () => (
  <>
    <path d="M10 3v5.6l-3.5 3.6a1.7 1.7 0 0 0-.5 1.2V15h12v-1.6a1.7 1.7 0 0 0-.5-1.2L14 8.6V3z" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <path d="M8.5 3h7" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M10 3v5.6l-3.5 3.6a1.7 1.7 0 0 0-.5 1.2V15h12v-1.6a1.7 1.7 0 0 0-.5-1.2L14 8.6V3" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M12 15v6" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default PinIcon
