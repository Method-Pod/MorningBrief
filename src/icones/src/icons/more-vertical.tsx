import { createIcon } from "../create-icon"

/** Mais opcoes */
export const MoreVerticalIcon = createIcon("MoreVerticalIcon", () => (
  <>
    <circle cx="12" cy="5" r="1.6" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="12" cy="12" r="1.6" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
    <circle cx="12" cy="19" r="1.6" stroke="none" style={{ fill: "var(--ic-line, currentColor)", fillOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default MoreVerticalIcon
