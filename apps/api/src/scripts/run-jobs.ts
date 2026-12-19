/** Runs the background jobs once: pnpm jobs:run. It refunds, cancels and emails for real. */
import "dotenv/config";
import { runJobs } from "../jobs/index.js";
import { prisma } from "../utils/prisma.js";

await runJobs();
await prisma.$disconnect();
