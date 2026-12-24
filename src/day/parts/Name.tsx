import { NAME_BOX, NAME_SHAPE } from "./nameShape";

/** Lauva in its own lettering, as it stands under the logo. */
export function Name() {
  return (
    <svg className="lettering" viewBox={NAME_BOX} fill="currentColor" role="img" aria-label="Lauva">
      <path d={NAME_SHAPE} />
    </svg>
  );
}
