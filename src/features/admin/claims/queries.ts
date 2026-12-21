import "server-only";
import { prisma } from "@/shared/lib/db";
import type { ClaimStatusFilter } from "./status";

const PAGE_SIZE = 50;

export async function listClaimRequests({ status, page }: { status: ClaimStatusFilter; page: number }) {
  const where = status === "all" ? {} : { status };
  const [requests, total] = await Promise.all([
    prisma.claimRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        contact: true,
        locale: true,
        status: true,
        createdAt: true,
        vendor: {
          select: {
            id: true,
            slug: true,
            category: true,
            nameRu: true,
            phone: true,
            instagram: true,
            whatsapp: true,
            outreachStatus: true,
            claimToken: true,
          },
        },
      },
    }),
    prisma.claimRequest.count({ where }),
  ]);
  return { requests, total, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}
