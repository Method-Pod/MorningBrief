import { createIcon } from "../create-icon"

/** Enviar */
export const SendIcon = createIcon("SendIcon", () => (
  <>
    <path d="M20.5 3.5L3.5 11l7 2.5 2.5 7z" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <path d="M20.5 3.5L3.5 11l7 2.5 2.5 7z" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M10.5 13.5l5-5" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default SendIcon
