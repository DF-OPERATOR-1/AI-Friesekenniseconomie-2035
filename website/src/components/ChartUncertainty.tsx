export function UncertaintyPattern({ id }: { id: string }) {
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse">
      <rect width="6" height="6" fill="var(--teal)" fillOpacity={0.08} />
      <path
        d="M-1,1 l2,-2 M0,6 l6,-6 M5,7 l2,-2"
        stroke="var(--teal)"
        strokeWidth="1"
        opacity="0.45"
      />
    </pattern>
  );
}
export function UncertaintyLegendKey({ patternId }: { patternId: string }) {
  return (
    <svg
      className="employment-range-key"
      width="24"
      height="12"
      viewBox="0 0 24 12"
      aria-hidden="true"
    >
      <defs>
        <UncertaintyPattern id={patternId} />
      </defs>
      <rect
        x=".5"
        y=".5"
        width="23"
        height="11"
        fill={`url(#${patternId})`}
        stroke="var(--teal)"
      />
    </svg>
  );
}
