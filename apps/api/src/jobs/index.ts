/**
 * Work that must happen without a request: team recovery deadlines, refunds
 * and cancellation emails. Every step claims its row first, so several API
 * instances (or `pnpm jobs:run` next to them) never do the same thing twice.
 */
import { cancelUnrecoveredDepartures, sendDueCancelNotices } from "../services/departure-cancellation.service.js";
import { processDueRefunds } from "../services/refund.service.js";
import { syncTeamRecovery } from "../services/team-recovery.service.js";
import { bestEffort } from "../utils/best-effort.js";
import { envNumber } from "../utils/env-number.js";
import { logger } from "../utils/logger.js";

export const runJobs = async (): Promise<void> => {
  // Teams first: one that qualifies again is cleared before anything is cancelled.
  await bestEffort("Team recovery job failed", () => syncTeamRecovery());
  await bestEffort("Unrecovered departures job failed", cancelUnrecoveredDepartures);
  await bestEffort("Refund job failed", processDueRefunds);
  await bestEffort("Cancellation notice job failed", sendDueCancelNotices);
};

/**
 * Runs the jobs now and then every JOBS_INTERVAL_MINUTES: 10 in production, off
 * elsewhere, so a developer's machine never refunds or emails from a shared
 * database by itself. Returns a function that stops them.
 */
export const startJobs = (): (() => void) | undefined => {
  const minutes = envNumber("JOBS_INTERVAL_MINUTES", process.env.NODE_ENV === "production" ? 10 : 0);

  if (!minutes) {
    logger.info("Background jobs are off (JOBS_INTERVAL_MINUTES)");
    return undefined;
  }

  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await runJobs();
    } finally {
      running = false;
    }
  };

  void run();
  const timer = setInterval(() => void run(), minutes * 60_000);

  return () => clearInterval(timer);
};
