import { useState } from "react";
import { formatDay, clock, formatTime, istDate, type CareRow } from "@/domain/care-view";
import { SOURCE_LABEL, numeric, readingText } from "@/domain/care-health";
import { field } from "@/domain/care-foundation";

const W = 360;
const H = 210;
const BOX = { left: 30, right: 74, top: 14, bottom: 26 };
const SERIES = [
  { key: "systolic", label: "Upper", color: "var(--reading-upper)" },
  { key: "diastolic", label: "Lower", color: "var(--reading-lower)" },
] as const;

/** Blood pressure over time: two lines on one scale, with the level that needs checking marked. */
export function PressureChart({ readings }: { readings: CareRow[] }) {
  const points = [...readings].sort((a, b) =>
    field(a, "taken_at").localeCompare(field(b, "taken_at")),
  );
  const [picked, setPicked] = useState<number | null>(null);
  if (points.length < 2) return null;
  const times = points.map((p) => new Date(field(p, "taken_at")).getTime());
  const [first, last] = [times[0]!, times[times.length - 1]!];
  const all = points.flatMap((p) => [numeric(p, "systolic") ?? 0, numeric(p, "diastolic") ?? 0]);
  const low = Math.min(60, Math.floor(Math.min(...all) / 10) * 10);
  const high = Math.max(160, Math.ceil(Math.max(...all) / 10) * 10);
  const x = (i: number) =>
    BOX.left + ((times[i]! - first) / Math.max(1, last - first)) * (W - BOX.left - BOX.right);
  const y = (v: number) => BOX.top + ((high - v) / (high - low)) * (H - BOX.top - BOX.bottom);
  const shown = picked ?? points.length - 1;
  const current = points[shown]!;
  return (
    <figure className="max-w-xl">
      <p className="min-h-12 text-muted-foreground" aria-live="polite">
        <span className="font-semibold text-foreground">{readingText(current)}</span> ·{" "}
        {formatDay(istDate(field(current, "taken_at")))},{" "}
        {clock(formatTime(field(current, "taken_at")))} · {SOURCE_LABEL[field(current, "source")]}
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`Blood pressure from ${formatDay(istDate(field(points[0]!, "taken_at")))} to ${formatDay(istDate(field(points[points.length - 1]!, "taken_at")))}. Every reading is listed in the table below.`}
        onPointerLeave={() => setPicked(null)}
      >
        {[140, 90].map((v) => (
          <g key={v}>
            <line
              x1={BOX.left}
              x2={W - BOX.right}
              y1={y(v)}
              y2={y(v)}
              stroke="var(--muted-foreground)"
              strokeDasharray="3 4"
              strokeOpacity="0.6"
            />
            <text
              x={BOX.left - 6}
              y={y(v) + 4}
              textAnchor="end"
              fontSize="12"
              fill="var(--muted-foreground)"
            >
              {v}
            </text>
          </g>
        ))}
        <line
          x1={x(shown)}
          x2={x(shown)}
          y1={BOX.top}
          y2={H - BOX.bottom}
          stroke="var(--border)"
          strokeWidth="1.5"
        />
        {SERIES.map(({ key, label, color }) => (
          <g key={key}>
            <polyline
              points={points.map((p, i) => `${x(i)},${y(numeric(p, key) ?? 0)}`).join(" ")}
              fill="none"
              stroke={color}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {points.map((p, i) => (
              <circle
                key={field(p, "id")}
                cx={x(i)}
                cy={y(numeric(p, key) ?? 0)}
                r={i === shown ? 6 : 4.5}
                fill={color}
                stroke="var(--card)"
                strokeWidth="2"
              />
            ))}
            <text
              x={W - BOX.right + 12}
              y={y(numeric(points[points.length - 1], key) ?? 0) + 4}
              fontSize="13"
              fontWeight="600"
              fill="var(--foreground)"
            >
              {label} {numeric(points[points.length - 1], key)}
            </text>
          </g>
        ))}
        {[0, points.length - 1].map((i) => (
          <text
            key={i}
            x={x(i)}
            y={H - 6}
            fontSize="12"
            textAnchor={i === 0 ? "start" : "end"}
            fill="var(--muted-foreground)"
          >
            {formatDay(istDate(field(points[i]!, "taken_at"))).replace(/^\w+,?\s/, "")}
          </text>
        ))}
        {points.map((p, i) => {
          const from = i === 0 ? 0 : (x(i - 1) + x(i)) / 2;
          const to = i === points.length - 1 ? W : (x(i) + x(i + 1)) / 2;
          return (
            <rect
              key={field(p, "id")}
              x={from}
              y={0}
              width={Math.max(0, to - from)}
              height={H}
              fill="transparent"
              onPointerEnter={() => setPicked(i)}
              onPointerDown={() => setPicked(i)}
            />
          );
        })}
      </svg>
      <figcaption className="text-sm text-muted-foreground">
        Readings on or above a dashed line need checking.
      </figcaption>
    </figure>
  );
}
