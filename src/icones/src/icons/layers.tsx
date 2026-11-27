import { createIcon } from "../create-icon"

/** Camadas */
export const LayersIcon = createIcon("LayersIcon", () => (
  <>
    <path d="M12 3.5l8.5 4.3a.6.6 0 0 1 0 1.1L12 13.2 3.5 8.9a.6.6 0 0 1 0-1.1z" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <path d="M12 3.5l8.5 4.3a.6.6 0 0 1 0 1.1L12 13.2 3.5 8.9a.6.6 0 0 1 0-1.1z" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M3.5 12.5l8.5 4.3 8.5-4.3" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <path d="M3.5 16.5l8.5 4.3 8.5-4.3" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default LayersIcon
