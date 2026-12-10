import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "@/env";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  // Small per-instance pool: on Vercel many instances scale out at once, and the
  // Supabase pooler caps client connections (200 on the free plan).
  const adapter = new PrismaPg({ connectionString: env.DATABASE_URL, max: 3, idleTimeoutMillis: 5_000 });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
