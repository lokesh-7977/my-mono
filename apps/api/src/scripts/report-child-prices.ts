import { prisma } from "../utils/prisma.js";

// Staff need to confirm age ranges before enabling child bookings on legacy packages.
try {
  const packages = await prisma.package.findMany({
    where: { schedules: { some: { childPricePaise: { gte: 0 } } } },
    select: { participants: true, id: true, title: true, teamId: true },
  });
  console.log(JSON.stringify(packages.filter(pkg => pkg.participants === "ADULTS_ONLY"), null, 2));
} finally {
  await prisma.$disconnect();
}
