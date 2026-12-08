import { REVENUE_TREND } from "./dashboard-data";

const WIDTH = 600;
const HEIGHT = 220;
const PAD_Y = 16;

/** Smooth path through the points (Catmull-Rom converted to cubic Béziers). */
function smoothPath(points: [number, number][]) {
  return points.reduce((path, [x, y], index) => {
    if (index === 0) return `M ${x} ${y}`;
    const [x0, y0] = points[index - 2] ?? points[index - 1]!;
    const [x1, y1] = points[index - 1]!;
    const [x3, y3] = points[index + 1] ?? [x, y];
    const c1 = [x1 + (x - x0) / 6, y1 + (y - y0) / 6];
    const c2 = [x - (x3 - x1) / 6, y - (y3 - y1) / 6];
    return `${path} C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${x} ${y}`;
  }, "");
}

export function RevenueChart() {
  const { points, thisMonth, change } = REVENUE_TREND;
  const max = Math.max(...points.map((point) => point.value)) * 1.15;
  const coords = points.map((point, index): [number, number] => [
    (index / (points.length - 1)) * WIDTH,
    PAD_Y + (1 - point.value / max) * (HEIGHT - PAD_Y * 2),
  ]);
  const line = smoothPath(coords);

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5">
      <div className="mb-4 flex items-start justify-between">
        <div>
          <h2 className="text-base font-bold text-foreground">Revenue Trends</h2>
          <p className="text-sm text-primary">Monthly earnings overview</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-foreground">{thisMonth.toLocaleString("en-IN")}</p>
          <p className="text-sm text-primary">
            This month <span className="ml-1 rounded bg-primary/15 px-1.5 py-0.5 text-xs font-semibold">{change}</span>
          </p>
        </div>
      </div>

      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="h-56 w-full" role="img" aria-label="Monthly revenue trend">
        <defs>
          <linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.18" />
            <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line key={ratio} x1="0" x2={WIDTH} y1={HEIGHT * ratio} y2={HEIGHT * ratio} stroke="#e4e4e7" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        ))}
        <path d={`${line} L ${WIDTH} ${HEIGHT} L 0 ${HEIGHT} Z`} fill="url(#revenue-fill)" />
        <path d={line} fill="none" stroke="var(--color-primary)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>

      <div className="mt-2 flex justify-between text-xs font-medium text-primary">
        {points.map((point) => (
          <span key={point.month}>{point.month}</span>
        ))}
      </div>
    </section>
  );
}
