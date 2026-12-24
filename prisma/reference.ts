/** `npm run db:reference`: adds the places and features that every database needs. No accounts and no listings. */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { addReferenceData } from "./reference-data";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
await addReferenceData(db);
console.log(`${await db.suburb.count()} suburbs are ready.`);
await db.$disconnect();
