import { useId } from 'react';
import type { ReactNode } from 'react';

export const EDUCATION_RANGE_INFO =
  'Een bandbreedte toont het minimum en maximum. Elk afgeschermd aantal ‘minder dan 5’ telt mee als 0 tot en met 4.';
export const EMPLOYMENT_RANGE_INFO =
  'Een bandbreedte toont het minimum en maximum. Elk afgeschermd aantal ‘minder dan 10’ telt mee als 0 tot en met 9.';
export const GRAPH_RANGE_INFO =
  'Afgeschermde aantallen worden weergegeven als bandbreedte.';
export const BALANCE_RANGE_INFO =
  EDUCATION_RANGE_INFO +
  ' Afgeschermde werkendenaantallen ‘minder dan 10’ tellen mee als 0 tot en met 9.';

export function EducationInfo({
  text,
  symbol,
  content,
}: {
  text: string;
  symbol?: '?';
  content?: ReactNode;
}) {
  const id = useId();
  return (
    <span className="education-help">
      <button
        type="button"
        className="education-info"
        aria-label={text}
        aria-describedby={id}
      >
        {symbol ?? (
          <svg
            width="10"
            height="12"
            viewBox="0 0 10 12"
            fill="none"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M5 2.5v4"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="5" cy="9" r=".85" fill="currentColor" />
          </svg>
        )}
      </button>
      <span id={id} role="tooltip" className="education-help-tooltip">
        {content ?? text}
      </span>
    </span>
  );
}

export function RangeInfo({
  range,
  text,
  label = 'Bandbreedte',
}: {
  range?: { lower: number; upper: number } | null;
  text?: string;
  label?: string;
}) {
  if (range !== undefined && (!range || range.lower === range.upper)) return null;
  return (
    <span className="range-info">
      {label} <EducationInfo text={text ?? EDUCATION_RANGE_INFO} />
    </span>
  );
}
