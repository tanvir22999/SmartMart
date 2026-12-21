import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

@Injectable()
export class PrismaService extends PrismaClient
  implements OnModuleInit, OnModuleDestroy {
  constructor() {
    const rawUrl = process.env.DATABASE_URL;

    if (!rawUrl) {
      throw new Error("DATABASE_URL is not configured");
    }

    const parsed = new URL(rawUrl);
    parsed.searchParams.delete("sslmode");
    parsed.searchParams.delete("sslrootcert");
    parsed.searchParams.delete("uselibpqcompat");

    const needsSsl =
      parsed.hostname.includes("supabase.co") ||
      parsed.hostname.includes("pooler.supabase.com") ||
      rawUrl.includes("sslmode=");

    const adapter = new PrismaPg({
      connectionString: parsed.toString(),
      ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });

    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
