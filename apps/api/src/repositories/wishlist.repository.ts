import { uuidv7 } from "uuidv7";
import type { WishlistItem } from "@mono/database";
import { prisma } from "../utils/prisma.js";
import { CustomError } from "../utils/custom-error.js";
import type { PagePosition } from "../utils/cursor-page.js";
import { publicPackageWhere } from "./trek-package.repository.js";

export async function saveWishlistItem(userId: string, packageId: string) {
  const pkg = await prisma.package.findFirst({
    where: { id: packageId, ...publicPackageWhere },
    select: { id: true },
  });
  if (!pkg) throw new CustomError("Package not found", 404);

  const key = { userId, packageId };
  try {
    await prisma.wishlistItem.upsert({
      where: { userId_packageId: key },
      create: { id: uuidv7(), ...key },
      update: {},
    });
  } catch (error) {
    // Concurrent upserts can race on MongoDB. Confirm that the desired row exists.
    if (!(error instanceof Error && "code" in error && error.code === "P2002") ||
        !await prisma.wishlistItem.findUnique({ where: { userId_packageId: key } })) {
      throw error;
    }
  }
}

export async function removeWishlistItem(userId: string, packageId: string) {
  await prisma.wishlistItem.deleteMany({ where: { userId, packageId } });
}

export async function findWishlistIds(userId?: string, packageIds?: string[]): Promise<Set<string>> {
  if (!userId || packageIds?.length === 0) return new Set<string>();
  const rows = await prisma.wishlistItem.findMany({
    where: {
      userId,
      ...(packageIds ? { packageId: { in: packageIds } } : { package: publicPackageWhere }),
    },
    select: { packageId: true },
  });
  return new Set(rows.map((row) => row.packageId as string));
}

export async function findWishlistPage(
  userId: string, limit: number, cursor?: PagePosition,
): Promise<Pick<WishlistItem, "id" | "packageId" | "createdAt">[]> {
  const date = cursor ? new Date(cursor.key) : undefined;
  return prisma.wishlistItem.findMany({
    where: {
      userId,
      package: publicPackageWhere,
      ...(cursor && date && {
        OR: [
          { createdAt: { lt: date } },
          { createdAt: date, id: { lt: cursor.id } },
        ],
      }),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, packageId: true, createdAt: true },
    take: limit + 1,
  }) as Promise<Pick<WishlistItem, "id" | "packageId" | "createdAt">[]>;
}
