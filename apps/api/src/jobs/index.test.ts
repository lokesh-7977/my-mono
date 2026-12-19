import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("../services/departure-cancellation.service.js", () => ({ cancelUnrecoveredDepartures: vi.fn(), sendDueCancelNotices: vi.fn() }));
vi.mock("../services/refund.service.js", () => ({ processDueRefunds: vi.fn() }));
vi.mock("../services/team-recovery.service.js", () => ({ syncTeamRecovery: vi.fn() }));
const { cancelUnrecoveredDepartures, sendDueCancelNotices } = await import("../services/departure-cancellation.service.js");
const { processDueRefunds } = await import("../services/refund.service.js");
const { syncTeamRecovery } = await import("../services/team-recovery.service.js");
const { runJobs, startJobs } = await import("./index.js");

const order: string[] = [];
beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  order.length = 0;
  for (const [name, job] of Object.entries({ syncTeamRecovery, cancelUnrecoveredDepartures, processDueRefunds, sendDueCancelNotices })) {
    vi.mocked(job as () => Promise<void>).mockImplementation(async () => { order.push(name); });
  }
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

it("checks teams first, so a recovered team is never cancelled, and one failure does not stop the rest", async () => {
  vi.mocked(cancelUnrecoveredDepartures).mockRejectedValue(new Error("down"));
  await runJobs();
  expect(order).toEqual(["syncTeamRecovery", "processDueRefunds", "sendDueCancelNotices"]);
});

it("is off outside production unless an interval is set", async () => {
  vi.stubEnv("NODE_ENV", "development");
  expect(startJobs()).toBeUndefined();
  vi.stubEnv("JOBS_INTERVAL_MINUTES", "5");
  const stop = startJobs()!;
  await vi.advanceTimersByTimeAsync(5 * 60_000);
  stop();
  expect(order.filter((name) => name === "processDueRefunds")).toHaveLength(2);
});

it("runs every 10 minutes in production, and 0 turns it off", async () => {
  vi.stubEnv("NODE_ENV", "production");
  const stop = startJobs()!;
  await vi.advanceTimersByTimeAsync(9 * 60_000);
  expect(processDueRefunds).toHaveBeenCalledOnce();
  stop();
  vi.stubEnv("JOBS_INTERVAL_MINUTES", "0");
  expect(startJobs()).toBeUndefined();
});

it("never overlaps a slow run", async () => {
  vi.stubEnv("JOBS_INTERVAL_MINUTES", "1");
  vi.mocked(syncTeamRecovery).mockReturnValue(new Promise(() => {}));
  const stop = startJobs()!;
  await vi.advanceTimersByTimeAsync(5 * 60_000);
  stop();
  expect(syncTeamRecovery).toHaveBeenCalledOnce();
});
