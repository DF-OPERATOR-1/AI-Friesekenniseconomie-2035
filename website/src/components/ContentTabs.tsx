import { Children, useId, useState, type ReactNode } from 'react';

export function ContentTabs({
  labels,
  children,
  ariaLabel,
  defaultIndex = 0,
  className = '',
  leading,
}: {
  labels: string[];
  children: ReactNode;
  ariaLabel: string;
  defaultIndex?: number;
  className?: string;
  leading?: (index: number, panelId: string) => ReactNode;
}) {
  const id = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const active = Math.max(0, Math.min(selected ?? defaultIndex, labels.length - 1));
  const panels = Children.toArray(children);
  const tabList = (
    <div className="education-data-tabs" role="tablist" aria-label={ariaLabel}>
      {labels.map((label, index) => (
        <button
          key={label}
          type="button"
          role="tab"
          id={`${id}-tab-${index}`}
          aria-controls={`${id}-panel-${index}`}
          aria-selected={active === index}
          tabIndex={active === index ? 0 : -1}
          onClick={() => setSelected(index)}
          onKeyDown={(event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next =
              event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? labels.length - 1
                  : (active + (event.key === 'ArrowRight' ? 1 : -1) + labels.length) %
                    labels.length;
            setSelected(next);
            document.getElementById(`${id}-tab-${next}`)?.focus();
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
  return (
    <div className={className}>
      {leading ? (
        <div className="content-tabs-bar">
          {leading(active, `${id}-panel-${active}`)}
          {tabList}
        </div>
      ) : (
        tabList
      )}
      {panels.map((panel, index) => (
        <div
          key={labels[index]}
          role="tabpanel"
          id={`${id}-panel-${index}`}
          aria-labelledby={`${id}-tab-${index}`}
          hidden={active !== index}
        >
          {panel}
        </div>
      ))}
    </div>
  );
}
