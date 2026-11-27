import { createIcon } from "../create-icon"

/** Voltar */
export const ArrowLeftIcon = createIcon("ArrowLeftIcon", () => (
  <>
    <path d="M19 12H5" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M11 6l-6 6 6 6" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default ArrowLeftIcon
