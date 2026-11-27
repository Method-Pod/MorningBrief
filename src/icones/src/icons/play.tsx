import { createIcon } from "../create-icon"

/** Reproduzir */
export const PlayIcon = createIcon("PlayIcon", () => (
  <>
    <path d="M7 5.2a1.2 1.2 0 0 1 1.8-1l10.4 6.8a1.2 1.2 0 0 1 0 2L8.8 19.8a1.2 1.2 0 0 1-1.8-1z" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <path d="M7 5.2a1.2 1.2 0 0 1 1.8-1l10.4 6.8a1.2 1.2 0 0 1 0 2L8.8 19.8a1.2 1.2 0 0 1-1.8-1z" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default PlayIcon
