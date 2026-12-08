import { RangeInfo } from './EducationInfo';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CourseProjection, Interval } from './scenario2035';
import { formatInterval } from './scenario2035';
import { cumulativeInflowSeries } from './scenarioPresentation';
const displayCount = (value: Interval) =>
  value.upper > 0 && value.upper < 1 ? 'Minder dan 1' : formatInterval(value);
export function ScenarioForecastChart({
  points: annualPoints,
  cumulative = false,
}: {
  points: CourseProjection;
  cumulative?: boolean;
}) {
  const points = cumulative ? cumulativeInflowSeries(annualPoints) : annualPoints;
  const range = points.some((point) => point.inflow.lower !== point.inflow.upper);
  const data = points.map((point) => ({
    ...point,
    interval: [point.inflow.lower, point.inflow.upper],
    exact: point.inflow.lower === point.inflow.upper ? point.inflow.lower : null,
    lower: point.inflow.lower,
    upper: point.inflow.upper,
  }));
  const upper = Math.max(1, ...points.map((point) => point.inflow.upper)) * 1.1;
  const axisWidth = Math.max(
    42,
    upper.toLocaleString('nl-NL', { maximumFractionDigits: upper < 10 ? 2 : 0 })
      .length *
      8 +
      14,
  );
  return (
    <figure className="education-trend scenario-forecast-chart">
      {range && (
        <p className="source-caption">
          <RangeInfo text="De bandbreedte toont de laagste en hoogste berekende instroom. Afgeschermde DUO-aantallen (‘<5’) en de ingestelde aandelen en groei werken hierin door." />
        </p>
      )}
      <div
        className="education-trend-chart"
        role="img"
        aria-label={`${cumulative ? 'Totale berekende instroom vanaf 2025' : 'Berekende instroom per jaar'}. ${points.map((point) => `${point.year}: ${displayCount(point.inflow)}`).join('; ')}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 12, right: 20, bottom: 12, left: 0 }}
            accessibilityLayer
          >
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="year"
              type="number"
              domain={[2025, 2035]}
              ticks={[2025, 2027, 2029, 2031, 2033, 2035]}
              minTickGap={20}
              tickLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 14 }}
            />
            <YAxis
              domain={[0, upper]}
              tickFormatter={(value) =>
                Number(value).toLocaleString('nl-NL', {
                  maximumFractionDigits: upper < 10 ? 2 : 0,
                })
              }
              allowDecimals={upper < 10}
              tickLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 14 }}
              width={axisWidth}
            />
            <Tooltip
              content={({ active, payload }) =>
                active && payload?.[0]?.payload ? (
                  <div className="education-trend-tooltip">
                    <strong>{payload[0].payload.year}</strong>
                    <p>
                      {displayCount(payload[0].payload.inflow)} potentiële professionals
                    </p>
                  </div>
                ) : null
              }
            />
            {range && (
              <Area
                type="linear"
                dataKey="interval"
                stroke="none"
                fill="var(--teal)"
                fillOpacity={0.18}
                isAnimationActive={false}
              />
            )}
            {range && (
              <Line
                type="linear"
                dataKey="lower"
                stroke="var(--teal)"
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
              />
            )}
            {range && (
              <Line
                type="linear"
                dataKey="upper"
                stroke="var(--teal)"
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
              />
            )}
            <Line
              type="linear"
              dataKey="exact"
              stroke="var(--teal)"
              strokeWidth={2}
              dot={{ r: 3 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="chart-source">Bron: DUO</p>
    </figure>
  );
}
