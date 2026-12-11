/**
 * Fills VendorProfile.regionIds from the stored state names in
 * regionsWorkedIn (onboarding-profile-checklist.md §4).
 *
 *   pnpm --filter @mono/database exec prisma db push   (adds regionIds)
 *   pnpm --filter api backfill:vendor-regions [--dry-run]
 *
 * Names are matched to STATE locations ignoring case; regionsWorkedIn is
 * rewritten to the matched names. Names with no matching state are reported
 * and left out of regionIds (they stay in regionsWorkedIn until the vendor
 * edits the step). Profiles that already have regionIds are skipped, so it is
 * safe to re-run.
 */
import "dotenv/config";
import { PrismaClient } from "@mono/database";

const dryRun = process.argv.includes("--dry-run");
const prisma = new PrismaClient();

const main = async () => {
  const states = await prisma.location.findMany({
    where: { type: "STATE" },
    select: { id: true, name: true },
  });
  const stateByName = new Map(states.map((state) => [state.name.trim().toLowerCase(), state]));

  const profiles = await prisma.vendorProfile.findMany({
    where: { regionsWorkedIn: { isEmpty: false } },
    select: { id: true, userId: true, regionIds: true, regionsWorkedIn: true },
  });

  let updated = 0;
  const unmatched = new Map<string, number>();

  for (const profile of profiles) {
    if (profile.regionIds.length > 0) continue;

    const matched = profile.regionsWorkedIn.flatMap((name) => {
      const state = stateByName.get(name.trim().toLowerCase());
      if (!state) unmatched.set(name, (unmatched.get(name) ?? 0) + 1);
      return state ? [state] : [];
    });
    const unique = matched.filter((state, i) => matched.findIndex((s) => s.id === state.id) === i);

    if (unique.length === 0) continue;

    const leftOver = profile.regionsWorkedIn.filter((name) => !stateByName.has(name.trim().toLowerCase()));

    if (!dryRun) {
      await prisma.vendorProfile.update({
        where: { id: profile.id },
        data: {
          regionIds: unique.map((state) => state.id),
          regionsWorkedIn: [...unique.map((state) => state.name), ...leftOver],
        },
      });
    }

    updated++;
  }

  console.log(`${dryRun ? "Dry run: would update" : "Updated"} ${updated} of ${profiles.length} vendor profiles.`);

  if (unmatched.size > 0) {
    console.log("Names with no matching state (left as text):");
    for (const [name, count] of unmatched) console.log(`  ${name} (${count})`);
  }
};

main()
  .catch((error) => {
    console.error("Vendor region backfill failed:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
