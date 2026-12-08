import { EducationInfo, RangeInfo } from './EducationInfo';
import { selectedSectorTrend, sectorAnnualGrowth } from './sectorTrend';
import { lazy, Suspense, type ReactNode } from 'react';
const EmploymentChart = lazy(() =>
  import('./ScenarioEmploymentChart').then((module) => ({
    default: module.ScenarioEmploymentChart,
  })),
);
import { scenarioSectorSourceRows } from './sectorTotals';
import type { SectorTotalsState } from './sectorTotals';
import { sortEmploymentRows } from './Employment';
import { useEffect, useState, useId } from 'react';
import type { EmploymentData } from './SectorEmployment';
import {
  selectedSectorTotals,
  sectorRecordRange,
  completeScenarioSectorTotals,
  allocateSectorTotals,
  scenarioStockKpi,
} from './sectorTotals';
import { formatSectorTotal as formatInterval } from './sectorTotals';
export function ScenarioSectorTotals({
  activities,
  onTotalsChange,
  annualGrowth = '',
  professionShare = 100,
  onGrowthChange,
  children,
  action,
  sourceData,
}: {
  sourceData?: EmploymentData;
  annualGrowth?: string;
  professionShare?: number | null;
  onGrowthChange?: (value: string) => void;
  children?: ReactNode;
  action?: ReactNode;
  onTotalsChange?: (totals: SectorTotalsState) => void;
  activities: { code: string; version: string }[];
}) {
  const editorId = useId();
  const [editing, setEditing] = useState(false);
  const [data, setData] = useState<EmploymentData | null>(sourceData ?? null);
  const [failed, setFailed] = useState(false);
  const [history, setHistory] = useState<EmploymentData | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/atlas/microcbs_werkgelegenheid_trend.json`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw Error();
        return response.json();
      })
      .then(setHistory)
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const [excluded, setExcluded] = useState<Record<string, boolean>>({});
  const [estimates, setEstimates] = useState<Record<string, { outflow?: string }>>({});
  useEffect(() => {
    if (sourceData) {
      setData(sourceData);
      return;
    }
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/atlas/microcbs_werkgelegenheid.json`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error('Bron niet beschikbaar');
        return response.json();
      })
      .then(setData)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [sourceData]);
  const sourceRows = scenarioSectorSourceRows(activities, data?.records ?? []);
  const rows = sortEmploymentRows(sourceRows.stock);
  const selected = rows.filter((row) => !excluded[row.id]);
  const allOutflow = sourceRows.outflow;
  const sourceTotals = selectedSectorTotals(selected, allOutflow);
  const selectionKey = selected
    .map((row) => row.id + ':' + [...row.original_codes].sort().join(','))
    .sort()
    .join('|');
  const manual = estimates[selectionKey] ?? {};
  const totals = completeScenarioSectorTotals(sourceTotals, manual);
  const occupationTotals = allocateSectorTotals(totals, professionShare);
  const stockKpi = scenarioStockKpi(occupationTotals?.stock ?? null, annualGrowth);
  const setEstimate = (key: 'outflow', value: string) =>
    setEstimates((current) => ({
      ...current,
      [selectionKey]: { ...current[selectionKey], [key]: value },
    }));
  const trend = selectedSectorTrend(selected, history?.records ?? []);
  const historicalGrowth = sectorAnnualGrowth(trend);
  useEffect(() => {
    onTotalsChange?.({
      ...totals,
      ready: Boolean(data && rows.length),
      selectedCount: selected.length,
      annualGrowth: historicalGrowth?.value ?? null,
      estimatedOutflow: !sourceTotals.outflow && totals.outflow !== null,
    });
  }, [
    totals.stock?.lower,
    totals.stock?.upper,
    totals.outflow?.lower,
    totals.outflow?.upper,
    Boolean(data),
    rows.length,
    selected.length,
    onTotalsChange,
    historicalGrowth?.value,
    sourceTotals.stock === null,
    sourceTotals.outflow === null,
  ]);
  return (
    <div className="scenario-sector-totals">
      {!data ? (
        <p role={failed ? 'alert' : 'status'}>
          {failed
            ? 'De sectorcijfers konden niet worden geladen.'
            : 'Sectorcijfers laden…'}
        </p>
      ) : !rows.length ? (
        <p>Voor deze koppelingen zijn geen SBI-broncijfers beschikbaar.</p>
      ) : (
        <>
          <div className="scenario-profession-share">
            {children}
            <div className="scenario-growth-control">
              <label className="scenario-field">
                <span>
                  Jaarlijkse groei of afname (%){' '}
                  <EducationInfo
                    symbol="?"
                    text={
                      historicalGrowth
                        ? `Dit is de gemiddelde jaarlijkse groei of afname van het aantal werkenden in procenten. Voor de berekening gebruiken we ${historicalGrowth.firstYear} als eerste jaar en ${historicalGrowth.lastYear} als laatste jaar. Bij 2% groei worden 100 werkenden na één jaar 102; een negatief percentage betekent afname. Je kunt dit percentage aanpassen voor het scenario richting 2035.`
                        : history
                          ? 'Onvoldoende historie; startwaarde 0%'
                          : 'Historie laden…'
                    }
                  />
                </span>
                <input
                  type="number"
                  step="0.1"
                  min="-100"
                  max="100"
                  value={
                    annualGrowth === ''
                      ? Number((historicalGrowth?.value ?? 0).toFixed(2))
                      : annualGrowth
                  }
                  onChange={(event) => onGrowthChange?.(event.target.value)}
                />
              </label>
              {annualGrowth !== '' && (
                <button
                  className="text-button"
                  type="button"
                  onClick={() => onGrowthChange?.('')}
                >
                  Herstel historische groei
                </button>
              )}
            </div>
            <div className="scenario-view-action">{action}</div>
          </div>
          <div className="scenario-education-toolbar scenario-sbi-toolbar">
            <button
              type="button"
              className="scenario-edit-button"
              aria-expanded={editing}
              aria-controls={editorId}
              onClick={() => setEditing((open) => !open)}
            >
              {editing ? 'Bewerken sluiten' : 'Verdeling aanpassen'}
            </button>
            <span className="source-caption">
              {selected.length} van {rows.length} bedrijfsactiviteiten geselecteerd
            </span>
          </div>
          {editing && (
            <div id={editorId} className="scenario-sbi-editor">
              <div className="scenario-block-heading">
                <h4>Bedrijfsactiviteiten meenemen</h4>
                <div className="scenario-sector-actions">
                  <button
                    className="text-button"
                    type="button"
                    onClick={() => setExcluded({})}
                  >
                    Alles selecteren
                  </button>
                  <button
                    className="text-button"
                    type="button"
                    onClick={() =>
                      setExcluded(Object.fromEntries(rows.map((row) => [row.id, true])))
                    }
                  >
                    Alles deselecteren
                  </button>
                </div>
              </div>
              {rows.some((row) => {
                const values = selectedSectorTotals([row], allOutflow);
                return [values.stock, values.outflow].some(
                  (value) => value && value.lower !== value.upper,
                );
              }) && (
                <p className="source-caption">
                  <RangeInfo />
                </p>
              )}
              <div className="sector-employment-table">
                <table>
                  <thead>
                    <tr>
                      <th>Meenemen</th>
                      <th>SBI</th>
                      <th>Bedrijfsactiviteit</th>
                      <th>Werkenden 2025</th>
                      <th>Verwachte uitstroom in 2035</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <input
                            type="checkbox"
                            checked={!excluded[row.id]}
                            aria-label={`Meenemen: ${row.label}`}
                            onChange={(event) =>
                              setExcluded((current) => ({
                                ...current,
                                [row.id]: !event.target.checked,
                              }))
                            }
                          />
                        </td>
                        <td>
                          {row.grouped
                            ? `${row.source_code.split('_')[0]} overig`
                            : row.codes.join(', ')}
                        </td>
                        <th scope="row">
                          {row.grouped ? row.label.split(' (')[0] : row.label}
                          {row.grouped && (
                            <details className="employment-member-details">
                              <summary>Bekijk de bijbehorende SBI-codes</summary>
                              <ul className="employment-member-list">
                                {row.members?.map((member) => (
                                  <li key={member.source_code}>
                                    {member.code ?? member.source_code} {member.label}
                                  </li>
                                ))}
                              </ul>
                            </details>
                          )}
                        </th>
                        <td>{formatInterval(sectorRecordRange(row, 'stock'))}</td>
                        <td>
                          {formatInterval(
                            selectedSectorTotals([row], allOutflow).outflow,
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div
            className={`scenario-labour-layout${sourceTotals.outflow && sourceTotals.stock ? ' scenario-labour-complete' : ''}`}
          >
            <div className="scenario-labour-overview">
              <div className="scenario-overview-cards">
                <article className="education-summary-card">
                  <h3>{stockKpi.label}</h3>
                  <p
                    className={
                      stockKpi.value
                        ? 'education-summary-value'
                        : 'education-summary-unavailable'
                    }
                  >
                    {stockKpi.value ? formatInterval(stockKpi.value) : '—'}
                  </p>
                  <RangeInfo range={stockKpi.value} />
                </article>
                <article className="education-summary-card">
                  <h3>Verwachte uitstroom in 2035</h3>
                  <p
                    className={
                      occupationTotals?.outflow
                        ? 'education-summary-value'
                        : 'education-summary-unavailable'
                    }
                  >
                    {!occupationTotals
                      ? '—'
                      : occupationTotals.outflow
                        ? formatInterval(occupationTotals.outflow)
                        : '—'}
                  </p>
                  <RangeInfo range={occupationTotals?.outflow ?? null} />
                  <p className="education-summary-scope">Tot 2035</p>
                </article>
              </div>
              {professionShare !== null && (
                <Suspense fallback={<p role="status">Diagram laden…</p>}>
                  <EmploymentChart
                    rows={selected}
                    allOutflow={allOutflow}
                    professionShare={professionShare}
                    total={occupationTotals}
                    ownOutflow={!sourceTotals.outflow && totals.outflow !== null}
                  />
                </Suspense>
              )}
            </div>
            {(!sourceTotals.outflow || !sourceTotals.stock) && (
              <div>
                {selected.length > 0 && !sourceTotals.outflow && (
                  <div className="scenario-input-grid scenario-labour-controls scenario-controls-panel">
                    {selected.length > 0 && !sourceTotals.outflow && (
                      <label className="scenario-field">
                        <span>Verwachte uitstroom in 2035 (eigen invoer)</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={manual.outflow ?? ''}
                          onChange={(event) =>
                            setEstimate('outflow', event.target.value)
                          }
                          placeholder="Aantal voor de hele SBI-selectie"
                          aria-invalid={
                            Boolean(manual.outflow?.trim() && !totals.outflow) ||
                            undefined
                          }
                        />
                        <small>
                          De bron dekt deze selectie niet volledig. Vul een eigen raming
                          in vóór toepassing van het beroepsaandeel.
                        </small>
                      </label>
                    )}
                  </div>
                )}
                {!sourceTotals.stock && selected.length > 0 && (
                  <p className="scenario-assumption">
                    De selectie bevat overlappende broncodes. Pas de selectie aan om
                    dubbeltelling te voorkomen.
                  </p>
                )}
                {!sourceTotals.outflow && totals.outflow && (
                  <p className="source-caption">
                    De berekening gebruikt je eigen uitstroomraming.
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
