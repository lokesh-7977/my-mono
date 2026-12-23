/**
 * Times the public endpoints (public-pages-speed-checklist.md). Reads only.
 *
 *   pnpm measure:public --base=https://api.example.com [--runs=5] [--location=<slug>]
 *
 * Run it from a machine in the API's region, or the trip to it is measured too.
 */
const option = (name: string) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const base = (option("base") ?? "http://localhost:4000").replace(/\/+$/, "");
const runs = Number(option("runs") ?? 5);
if (!Number.isInteger(runs) || runs < 1) throw new Error("--runs must be 1 or more");
const TARGET_MS = 300;

const read = async (path: string) => {
  const start = performance.now();
  const response = await fetch(base + path);
  const text = await response.text();
  return { ms: performance.now() - start, kb: Buffer.byteLength(text) / 1024, status: response.status, text };
};
const firstItem = async (path: string): Promise<Record<string, string> | undefined> => {
  const response = await fetch(base + path);
  const { data } = await response.json();
  return Array.isArray(data) ? data[0] : data?.items?.[0];
};

const trek = await firstItem("/api/master-trek/public/featured?limit=1");
const pkg = await firstItem("/api/package/public?limit=1");
const location = option("location");
const paths = [
  "/api/master-trek/public/featured",
  "/api/package/public",
  "/api/package/upcoming-departures",
  ...(trek?.slug ? [`/api/master-trek/public/slug/${trek.slug}`, `/api/package/master-trek/${trek.slug}`] : []),
  ...(pkg?.id ? [`/api/package/public/${pkg.id}`, `/api/package/public/${pkg.id}?months=6`] : []),
  ...(location ? [`/api/location/slug/${location}`] : []),
];

const rows = [];
for (const path of paths) {
  const results = [];
  for (let run = 0; run < runs; run++) results.push(await read(path));
  const times = results.map(({ ms }) => ms).sort((a, b) => a - b);
  const median = times[Math.floor(times.length / 2)]!;
  rows.push({
    path,
    status: results[0]!.status,
    medianMs: Math.round(median),
    slowestMs: Math.round(times[times.length - 1]!),
    kb: Math.round(results[0]!.kb),
    under300ms: results[0]!.status === 200 && median < TARGET_MS,
  });
}
console.table(rows);
