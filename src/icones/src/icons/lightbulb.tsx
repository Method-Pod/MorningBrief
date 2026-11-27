import { createIcon } from "../create-icon"

/** Ideia */
export const LightbulbIcon = createIcon("LightbulbIcon", () => (
  <>
    <path d="M9 17.5v-1.3c0-1-.5-1.9-1.2-2.6A6 6 0 1 1 16.2 13.6c-.7.7-1.2 1.6-1.2 2.6v1.3z" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <path d="M9 17.5v-1.3c0-1-.5-1.9-1.2-2.6A6 6 0 1 1 16.2 13.6c-.7.7-1.2 1.6-1.2 2.6v1.3z" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M9.5 20.5h5" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default LightbulbIcon
