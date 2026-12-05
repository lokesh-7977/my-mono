import path from "node:path";
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Single source of truth: DATABASE_URL lives in apps/api/.env.
// Paths resolve from this package's root (where the prisma CLI runs).
config({ path: path.resolve("../../apps/api/.env") });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
});
