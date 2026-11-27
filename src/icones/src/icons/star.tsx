import { createIcon } from "../create-icon"

/** Favorito */
export const StarIcon = createIcon("StarIcon", () => (
  <>
    <path d="M12 2.5L14.65 8.66 21.32 9.27 16.28 13.69 17.76 20.23 12 16.8 6.24 20.23 7.72 13.69 2.68 9.27 9.36 8.66z" stroke="none" style={{ fill: "var(--ic-veil, currentColor)", fillOpacity: "var(--ic-veil-opacity, 0.24)" }} />
    <path d="M12 2.5L14.65 8.66 21.32 9.27 16.28 13.69 17.76 20.23 12 16.8 6.24 20.23 7.72 13.69 2.68 9.27 9.36 8.66z" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--ic-line, currentColor)", strokeOpacity: "var(--ic-line-opacity, 1)" }} />
  </>
))

export default StarIcon
