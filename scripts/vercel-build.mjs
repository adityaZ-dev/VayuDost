import { execSync } from "node:child_process";

const dbUrl = process.env.DATABASE_URL?.trim() ?? "";
const isRemotePostgres =
  (dbUrl.startsWith("postgresql://") || dbUrl.startsWith("postgres://")) &&
  !dbUrl.includes("localhost:5432/vayudost");

if (!isRemotePostgres) {
  console.log("[vercel-build] Skipping prisma db push (no remote Postgres DATABASE_URL).");
  process.exit(0);
}

try {
  console.log("[vercel-build] Syncing Prisma schema to PostgreSQL...");
  execSync("npx prisma db push --skip-generate", { stdio: "inherit" });
  console.log("[vercel-build] Prisma schema is in sync.");
} catch (err) {
  console.warn(
    "[vercel-build] Warning: prisma db push did not complete during build:",
    err instanceof Error ? err.message : err
  );
}
