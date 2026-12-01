import { copyFileSync } from "node:fs";
import { execSync } from "node:child_process";

const databaseUrl = process.env.DATABASE_URL ?? "";
const isPostgres = /^postgres(ql)?:\/\//.test(databaseUrl);

if (!databaseUrl) {
  console.error("DATABASE_URL is required to build MusicFlow.");
  process.exit(1);
}

if (isPostgres) {
  copyFileSync("prisma/schema.postgres.prisma", "prisma/schema.prisma");
}

execSync("npx prisma generate", { stdio: "inherit" });

if (isPostgres) {
  execSync("npx prisma db push --skip-generate", { stdio: "inherit" });
}

execSync("npx next build", { stdio: "inherit" });
