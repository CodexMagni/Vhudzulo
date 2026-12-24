/**
 * Invented data for development and staging. Safe to run again: it does nothing when data exists.
 * Every demo account uses DEMO_PASSWORD. The list of accounts is in README.md.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import type { ListingCategory, ListingStatus, PropertyType, StaffRoleName } from "../src/generated/prisma/enums";
import { LEGAL_VERSIONS } from "../src/lib/legal";

export const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "marula-tree-demo-27";
const DAY = 86_400_000;

const PLACES: Record<string, Record<string, { alt?: string[]; suburbs: string[] }>> = {
  Gauteng: {
    Johannesburg: { alt: ["Joburg", "Jozi"], suburbs: ["Rosebank", "Melville", "Greenside"] },
    Pretoria: { alt: ["Tshwane"], suburbs: ["Hatfield", "Brooklyn", "Menlyn"] },
    Midrand: { suburbs: ["Waterfall", "Carlswald"] },
  },
  Limpopo: {
    Polokwane: { alt: ["Pietersburg"], suburbs: ["Bendor", "Fauna Park"] },
    Thohoyandou: { suburbs: ["Block F", "Shayandima"] },
    Tzaneen: { suburbs: ["Aqua Park"] },
  },
  "Western Cape": { "Cape Town": { alt: ["Kaapstad"], suburbs: ["Sea Point", "Constantia", "Observatory"] } },
  "KwaZulu-Natal": { Durban: { alt: ["eThekwini"], suburbs: ["Umhlanga", "Berea"] } },
  "Eastern Cape": { Gqeberha: { alt: ["Port Elizabeth"], suburbs: ["Summerstrand"] } },
  "Free State": { Bloemfontein: { alt: ["Mangaung"], suburbs: ["Langenhoven Park"] } },
  Mpumalanga: { Mbombela: { alt: ["Nelspruit"], suburbs: ["Riverside Park"] } },
  "North West": { Rustenburg: { suburbs: ["Cashan"] } },
  "Northern Cape": { Kimberley: { suburbs: ["Monument Heights"] } },
};
const FEATURES: Record<string, string[]> = {
  Outside: ["Swimming pool", "Garden", "Balcony", "Braai area"],
  Security: ["Alarm", "Electric fence", "Access gate"],
  Utilities: ["Solar power", "Borehole", "Fibre internet", "Prepaid electricity"],
  Inside: ["Built-in cupboards", "Air conditioning", "Furnished"],
};
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Day 2 examples. Each part checks first, so it also updates a database made on Day 1. */
async function addDayTwo(db: PrismaClient) {
  const user = (key: string) => db.user.findUnique({ where: { email: `${key}@vhudzulo.test` } });
  const [agent, otherAgent, moderator] = await Promise.all([user("agent"), user("agent-b"), user("moderator")]);
  for (const [i, person] of [agent, otherAgent].entries()) {
    if (person) await db.agencyMembership.updateMany({ where: { userId: person.id, certificateNumber: null, agency: { certificateNumber: `DEMO-000${i + 1}` } }, data: { certificateNumber: `DEMO-A00${i + 1}`, certificateExpiry: new Date("2027-12-31") } });
  }
  const title = "Greenside Garden Flat";
  const membership = agent && await db.agencyMembership.findFirst({ where: { userId: agent.id, status: "ACTIVE", agency: { certificateNumber: "DEMO-0001" } } });
  const suburb = await db.suburb.findFirst({ where: { name: "Greenside" } });
  if (!membership || !moderator || !suburb || await db.property.count({ where: { title } })) return;
  await db.property.create({
    data: {
      title, description: "A ground-floor flat that opens onto a shared garden, close to the shops.", category: "RENT", type: "APARTMENT", price: 11_200, rentalPeriod: "MONTH",
      bedrooms: 2, bathrooms: 1, parking: 1, floorArea: 74, status: "CHANGES_REQUESTED", agencyId: membership.agencyId, assignedAgentId: membership.userId, createdById: membership.userId, suburbId: suburb.id,
      media: { create: { fileKey: "demo/cottage-day.webp", altText: `Illustration of ${title}`, isCover: true } },
      decisions: { create: { moderatorId: moderator.id, decision: "CHANGES_REQUESTED", reason: "Please say whether water and electricity are included in the rent." } },
    },
  });
}

/** Day 3 examples: one enquiry and one viewing request that wait for the agent. */
async function addDayThree(db: PrismaClient) {
  const seeker = await db.user.findUnique({ where: { email: "seeker@vhudzulo.test" } });
  const property = await db.property.findFirst({ where: { title: "Skyline Apartment", status: "PUBLISHED", agency: { certificateNumber: "DEMO-0001" } } });
  if (!seeker || !property?.assignedAgentId || await db.enquiry.count({ where: { seekerId: seeker.id } })) return;
  const link = { propertyId: property.id, seekerId: seeker.id, responsibleProviderId: property.assignedAgentId };
  await db.enquiry.create({ data: { ...link, message: "Hello. Is the apartment still available from next month, and is parking included?", requestKey: randomUUID() } });
  const date = new Date(Date.now() + 5 * DAY).toISOString().slice(0, 10);
  await db.viewing.create({ data: { ...link, preferredTime: new Date(`${date}T10:00:00+02:00`), requestKey: randomUUID(), events: { create: { actorId: seeker.id, newStatus: "REQUESTED", note: "I can also come in the afternoon." } } } });
}

/** Day 4 examples: a verified review with a provider response, an ordinary review, a discussion, and a report for the community moderator. */
async function addDayFour(db: PrismaClient) {
  const user = (key: string) => db.user.findUnique({ where: { email: `${key}@vhudzulo.test` } });
  const [seeker, provider, agent, otherOwner] = await Promise.all([user("seeker"), user("provider"), user("agent"), user("owner-b")]);
  const property = await db.property.findFirst({ where: { title: "Sunbird Villa", status: "PUBLISHED", agency: { certificateNumber: "DEMO-0001" } } });
  const suburb = await db.suburb.findFirst({ where: { name: "Rosebank" } });
  if (!seeker || !provider || !agent || !otherOwner || !property || !suburb || await db.discussion.count()) return;
  const requestKey = () => randomUUID();
  const visited = new Date(Date.now() - 6 * DAY);
  await db.$transaction([
    db.viewing.create({
      data: {
        propertyId: property.id, seekerId: seeker.id, responsibleProviderId: agent.id, preferredTime: visited, confirmedTime: visited, status: "COMPLETED", seekerConfirmedAt: new Date(visited.getTime() + DAY), requestKey: requestKey(),
        events: { create: { actorId: agent.id, oldStatus: "CONFIRMED", newStatus: "COMPLETED" } },
      },
    }),
    db.review.create({
      data: {
        propertyId: property.id, authorId: seeker.id, rating: 4, trustLabel: "VERIFIED_VIEWING", requestKey: requestKey(), text: "The rooms are as bright as the pictures show. The road outside is busy in the morning, so visit early to hear it for yourself.",
        comments: { create: { authorId: agent.id, providerResponse: true, requestKey: requestKey(), text: "Thank you for visiting. The bedrooms are on the quiet side, away from the road." } },
      },
    }),
    db.review.create({ data: { propertyId: property.id, authorId: provider.id, rating: 3, requestKey: requestKey(), text: "I have only seen it from outside. The garden wall looks as if it needs some work." } }),
    db.discussion.create({
      data: {
        suburbId: suburb.id, authorId: seeker.id, requestKey: requestKey(), title: "How is the walk to the station in the evening?", text: "I finish work at about seven and would walk home from the station. Do people who live here feel comfortable doing that?",
        comments: { create: { authorId: otherOwner.id, requestKey: requestKey(), text: "The main road stays busy until about nine, and most people walk along that side." } },
      },
    }),
    db.discussion.create({
      data: {
        suburbId: suburb.id, authorId: provider.id, requestKey: requestKey(), title: "Cheap loans, message me today", text: "This invented post breaks the community rules on advertising, so that a moderator has something to decide.",
        reports: { create: { reporterId: seeker.id, reason: "SPAM", details: "This is advertising, not a discussion." } },
      },
    }),
  ]);
}

export async function seed(db: PrismaClient) {
  const created = await addDayOne(db);
  await addDayTwo(db);
  await addDayThree(db);
  await addDayFour(db);
  return created;
}

async function addDayOne(db: PrismaClient) {
  if (await db.province.count()) return false;
  const password = await hashPassword(DEMO_PASSWORD);

  await db.$transaction(async (tx) => {
    const suburbs = new Map<string, string>();
    for (const [province, cities] of Object.entries(PLACES)) {
      const p = await tx.province.create({ data: { name: province, slug: slug(province) } });
      for (const [city, { alt = [], suburbs: names }] of Object.entries(cities)) {
        const c = await tx.city.create({ data: { provinceId: p.id, name: city, slug: slug(city), altNames: alt } });
        for (const name of names) {
          const s = await tx.suburb.create({ data: { cityId: c.id, name, slug: slug(`${name}-${city}`) } });
          suburbs.set(name, s.id);
        }
      }
    }
    const features = new Map<string, string>();
    for (const [group, names] of Object.entries(FEATURES)) {
      for (const name of names) features.set(name, (await tx.feature.create({ data: { name, group } })).id);
    }

    const person = (key: string, name: string, staff?: StaffRoleName, id = randomUUID()) => tx.user.create({
      data: {
        id, name, email: `${key}@vhudzulo.test`, emailVerified: true,
        accounts: { create: { accountId: id, providerId: "credential", password } },
        consents: { create: [{ document: "TERMS", version: LEGAL_VERSIONS.TERMS }, { document: "PRIVACY", version: LEGAL_VERSIONS.PRIVACY }] },
        staffRoles: staff && { create: { role: staff } },
      },
    });
    const seeker = await person("seeker", "Lindiwe Dube");
    const privateOwner = await person("provider", "Thabo Mokoena");
    const agent = await person("agent", "Naledi Khumalo");
    const owner = await person("owner", "Pieter van Wyk");
    const developer = await person("developer", "Aisha Patel");
    const otherAgent = await person("agent-b", "Sipho Ndlovu");
    const otherOwner = await person("owner-b", "Karen Botha");
    await person("moderator", "Mpho Maluleke", "LISTING_MODERATOR");
    await person("community", "Zanele Mthembu", "COMMUNITY_MODERATOR");
    await person("admin", "Rofhiwa Netshifhefhe", "ADMIN");
    await person("superadmin", "Johan Steyn", "SUPER_ADMIN");

    const now = new Date();
    const profile = (userId: string, type: "PRIVATE_SELLER" | "PRIVATE_LANDLORD" | "DEVELOPER", displayName: string) =>
      tx.providerProfile.create({ data: { userId, type, displayName, termsAcceptedAt: now } });
    const sellerProfile = await profile(privateOwner.id, "PRIVATE_SELLER", "Thabo M.");
    const landlordProfile = await profile(privateOwner.id, "PRIVATE_LANDLORD", "Thabo M.");
    const developerProfile = await profile(developer.id, "DEVELOPER", "Baobab Living (demo)");

    const agency = (name: string, ownerId: string, agentId: string, certificateNumber: string) => tx.agency.create({
      data: {
        name, slug: slug(name), certificateNumber, certificateExpiry: new Date("2027-12-31"),
        memberships: { create: [{ userId: ownerId, role: "OWNER" }, { userId: agentId, role: "AGENT", invitedById: ownerId }] },
      },
    });
    const marula = await agency("Marula Homes (demo)", owner.id, agent.id, "DEMO-0001");
    const protea = await agency("Protea Realty (demo)", otherOwner.id, otherAgent.id, "DEMO-0002");

    const development = await tx.development.create({
      data: { name: "Baobab Row", description: "An invented row of townhouses for demonstrations.", status: "UNDER_CONSTRUCTION", expectedCompletion: new Date("2027-09-30"), providerProfileId: developerProfile.id, suburbId: suburbs.get("Waterfall")! },
    });

    type Owner = { agencyId: string; assignedAgentId: string; createdById: string } | { providerProfileId: string; createdById: string; developmentId?: string };
    const byMarula: Owner = { agencyId: marula.id, assignedAgentId: agent.id, createdById: agent.id };
    const byProtea: Owner = { agencyId: protea.id, assignedAgentId: otherAgent.id, createdById: otherAgent.id };
    const bySeller: Owner = { providerProfileId: sellerProfile.id, createdById: privateOwner.id };
    const byLandlord: Owner = { providerProfileId: landlordProfile.id, createdById: privateOwner.id };
    const byDeveloper: Owner = { providerProfileId: developerProfile.id, createdById: developer.id, developmentId: development.id };

    const list: [string, Owner, string, ListingCategory, PropertyType, number, [number, number, number, number, number], string, string[], ListingStatus, number, string][] = [
      ["Sunbird Villa", byMarula, "Constantia", "SALE", "VILLA", 8_950_000, [4, 3, 2, 420, 1100], "villa-dusk", ["Swimming pool", "Garden", "Solar power", "Alarm"], "PUBLISHED", 2, "A wide, light-filled home around a long pool, with living rooms that open fully to the garden."],
      ["Hilltop House", byProtea, "Umhlanga", "SALE", "HOUSE", 6_400_000, [5, 4, 2, 380, 900], "hilltop-golden", ["Swimming pool", "Balcony", "Fibre internet"], "PUBLISHED", 5, "Three stacked levels with a balcony on each, set high enough to catch the evening light."],
      ["Garden Pavilion", bySeller, "Bendor", "SALE", "HOUSE", 2_350_000, [3, 2, 2, 210, 850], "pavilion-day", ["Garden", "Borehole", "Braai area"], "PUBLISHED", 9, "A single-storey family home under one broad roof, with everything on the same level."],
      ["Skyline Apartment", byMarula, "Rosebank", "RENT", "APARTMENT", 14_500, [2, 2, 1, 92, 0], "apartments-dusk", ["Balcony", "Fibre internet", "Access gate"], "PUBLISHED", 3, "A corner apartment on the third floor, a short walk from the station and shops."],
      ["Jacaranda Cottage", byLandlord, "Brooklyn", "RENT", "COTTAGE", 9_800, [1, 1, 1, 58, 0], "cottage-day", ["Garden", "Prepaid electricity", "Furnished"], "PUBLISHED", 21, "A quiet furnished cottage with its own entrance and a small garden."],
      ["Baobab Row, Unit 4", byDeveloper, "Waterfall", "DEVELOPMENT", "TOWNHOUSE", 1_890_000, [3, 2, 2, 145, 180], "townhouses-golden", ["Solar power", "Access gate", "Built-in cupboards"], "PUBLISHED", 12, "One of twelve new townhouses, planned for completion in September 2027."],
      ["Berea Family Home", byProtea, "Berea", "SALE", "HOUSE", 1_975_000, [4, 2, 2, 240, 620], "cottage-day", ["Garden", "Alarm"], "PENDING_REVIEW", 0, "A roomy older home with a wide veranda, waiting for its listing review."],
      ["Melville Studio", byMarula, "Melville", "RENT", "APARTMENT", 6_900, [1, 1, 0, 38, 0], "apartments-dusk", ["Prepaid electricity"], "DRAFT", 0, "A compact studio. This listing is still a draft."],
    ];
    for (const [title, by, suburb, category, type, price, [bedrooms, bathrooms, parking, floorArea, landArea], photo, has, status, age, description] of list) {
      const publishedAt = status === "PUBLISHED" ? new Date(Date.now() - age * DAY) : null;
      const property = await tx.property.create({
        data: {
          ...by, title, description, category, type, price, bedrooms, bathrooms, parking, floorArea,
          landArea: landArea || null, rentalPeriod: category === "RENT" ? "MONTH" : null, privateAddress: "1 Example Street",
          suburbId: suburbs.get(suburb)!, status, publishedAt, expiresAt: publishedAt && new Date(publishedAt.getTime() + 60 * DAY),
          media: { create: { fileKey: `demo/${photo}.webp`, altText: `Illustration of ${title}`, isCover: true } },
          features: { create: has.map((name) => ({ featureId: features.get(name)! })) },
        },
      });
      if (title === "Sunbird Villa") {
        await tx.favourite.create({ data: { userId: seeker.id, propertyId: property.id } });
      }
    }
  }, { timeout: 60_000, maxWait: 10_000 });
  return true;
}

if (process.argv[1]?.replaceAll("\\", "/").endsWith("prisma/seed.ts")) {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_DATA !== "true") {
    throw new Error("Demo accounts must never be created on the public site. Set ALLOW_DEMO_DATA=true on staging only.");
  }
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  console.log(await seed(db) ? "Demo data created." : "Demo data already exists.");
  await db.$disconnect();
}
