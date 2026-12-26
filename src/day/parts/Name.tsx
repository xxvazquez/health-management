import { NAME_BOX, NAME_SHAPE } from "./nameShape";

export function Logo() {
  // eslint-disable-next-line @next/next/no-img-element -- a static export doesn't resize images
  return <img className="logo" src="/logo.webp" alt="" width={384} height={288} />;
}

/** Lauva in its own lettering, as it stands under the logo. */
export function Name() {
  return (
    <svg className="lettering" viewBox={NAME_BOX} fill="currentColor" role="img" aria-label="Lauva">
      <path d={NAME_SHAPE} />
    </svg>
  );
}
