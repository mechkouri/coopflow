// Three leaves for the members of a cooperative. src/app/icon.svg draws the same mark for the browser tab.
const leaf = "M32 31C24 27 22 17 32 9C42 17 40 27 32 31Z";

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 64 64" className="size-8 shrink-0" aria-hidden="true">
        <rect width="64" height="64" rx="16" className="fill-primary" />
        <g transform="translate(0 2.5)">
          <path d={leaf} fill="#fff" />
          <path d={leaf} fill="#fff" transform="rotate(120 32 34)" />
          <path d={leaf} fill="#f0a878" transform="rotate(240 32 34)" />
        </g>
      </svg>
      {!compact && <span className="text-lg font-semibold tracking-tight" dir="ltr">CoopFlow</span>}
    </span>
  );
}
