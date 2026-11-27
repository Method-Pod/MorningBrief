import { createIcon } from "../create-icon"

/** Etiqueta */
export const TagIcon = createIcon("TagIcon", () => (
  <>
    <path d="M3 5.5A2 2 0 0 1 5 3.5h5.2a2 2 0 0 1 1.4.6l8.7 8.7a2 2 0 0 1 0 2.8l-5.4 5.4a2 2 0 0 1-2.8 0l-8.7-8.7A2 2 0 0 1 3 10.9z" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <path d="M3 5.5A2 2 0 0 1 5 3.5h5.2a2 2 0 0 1 1.4.6l8.7 8.7a2 2 0 0 1 0 2.8l-5.4 5.4a2 2 0 0 1-2.8 0l-8.7-8.7A2 2 0 0 1 3 10.9z" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="7.5" cy="7.9" r="1.4" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default TagIcon
