import { useEffect, useRef, useState } from "react";

/**
 * Console charts. Plain SVG, no library: the console draws two shapes and both
 * are single-series, so one hue carries them and the title says what is
 * plotted (no legend). Marks are thin with a 4px rounded data end and a
 * square baseline; grid is a recessive hairline; the latest value is labelled
 * and the rest live in the tooltip and the table view.
 */

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Clean axis ticks: 0 and a round maximum, plus one between. */
function ticks(max: number): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / 2;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  const top = Math.max(1, Math.ceil(max / step) * step);
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => Math.round(i * step));
}

/** A column with a rounded data end and a square baseline. */
function column(x: number, y: number, w: number, h: number): string {
  if (h <= 0) return "";
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export interface Point {
  key: string;
  label: string;
  value: number;
}

export function ColumnChart({
  title,
  data,
  unit,
  height = 190,
}: {
  title: string;
  data: Point[];
  unit: string;
  height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const pad = { top: 16, right: 8, bottom: 26, left: 30 };
  const max = Math.max(0, ...data.map((d) => d.value));
  const axis = ticks(max);
  const top = axis[axis.length - 1]!;
  const plotW = Math.max(0, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;
  const slot = data.length ? plotW / data.length : 0;
  const barW = Math.min(24, Math.max(4, slot * 0.56));
  const y = (value: number) => pad.top + plotH - (value / top) * plotH;
  const last = data.length - 1;

  return (
    <figure className="adm-chart">
      <div ref={ref} className="adm-chart__plot" style={{ height }}>
        {width > 0 ? (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={`${title}. ${data.map((d) => `${d.label}: ${d.value}`).join("; ")}`}
          >
            {axis.map((tick) => (
              <g key={tick}>
                <line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={y(tick)}
                  y2={y(tick)}
                  className="adm-chart__grid"
                />
                <text
                  x={pad.left - 8}
                  y={y(tick)}
                  dy="0.32em"
                  textAnchor="end"
                  className="adm-chart__tick"
                >
                  {tick.toLocaleString()}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const x = pad.left + i * slot + (slot - barW) / 2;
              const h = (d.value / top) * plotH;
              return (
                <g key={d.key}>
                  <path
                    d={column(x, y(d.value), barW, h)}
                    className="adm-chart__bar"
                    data-active={active === i}
                  />
                  {i === last && d.value > 0 ? (
                    <text
                      x={x + barW / 2}
                      y={y(d.value) - 6}
                      textAnchor="middle"
                      className="adm-chart__value"
                    >
                      {d.value.toLocaleString()}
                    </text>
                  ) : null}
                  {i === 0 || i === last || i === Math.floor(last / 2) ? (
                    <text
                      x={x + barW / 2}
                      y={height - 8}
                      textAnchor="middle"
                      className="adm-chart__tick"
                    >
                      {d.label}
                    </text>
                  ) : null}
                  {/* Hit target: the whole slot, not just the mark. */}
                  <rect
                    x={pad.left + i * slot}
                    y={pad.top}
                    width={slot}
                    height={plotH}
                    fill="transparent"
                    tabIndex={0}
                    aria-label={`${d.label}: ${d.value} ${unit}`}
                    onMouseEnter={() => setActive(i)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                  />
                </g>
              );
            })}
          </svg>
        ) : null}
        {active !== null && data[active] ? (
          <div
            className="adm-chart__tip"
            style={{
              left: Math.min(Math.max(pad.left + active * slot + slot / 2, 60), width - 60),
              top: y(data[active].value) - 10,
            }}
          >
            <strong>{data[active].value.toLocaleString()}</strong> {unit}
            <span>{data[active].label}</span>
          </div>
        ) : null}
      </div>
      <details className="adm-chart__table">
        <summary>View as table</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Week of</th>
              <th scope="col">{unit}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key}>
                <td>{d.label}</td>
                <td>{d.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/**
 * Horizontal bars for a distribution. Value at the tip, name in the row label.
 * `onFocusRow` lets a neighbour (the 3D model) follow the row being read.
 */
export function BarList({
  rows,
  unit,
  onFocusRow,
  focused,
}: {
  rows: { label: string; count: number }[];
  unit: string;
  onFocusRow?: (label: string | null) => void;
  focused?: string | null;
}) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  return (
    <ul className="adm-barlist">
      {rows.map((row) => (
        <li key={row.label}>
          <button
            type="button"
            className="adm-barlist__row"
            data-active={focused === row.label}
            onMouseEnter={() => onFocusRow?.(row.label)}
            onMouseLeave={() => onFocusRow?.(null)}
            onFocus={() => onFocusRow?.(row.label)}
            onBlur={() => onFocusRow?.(null)}
            aria-label={`${row.label}: ${row.count} ${unit}, ${Math.round((row.count / total) * 100)}%`}
          >
            <span className="adm-barlist__label">{row.label}</span>
            <span className="adm-barlist__track">
              <span className="adm-barlist__bar" style={{ width: `${(row.count / max) * 100}%` }} />
            </span>
            <span className="adm-barlist__value">{row.count}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
