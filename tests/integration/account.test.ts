import { readdir, readFile } from "node:fs/promises";
import { afterAll, describe, expect, it } from "vitest";
import { LEGAL_VERSIONS } from "@/lib/legal";
import { auth } from "@/server/auth";
import { loadActor } from "@/server/auth/actor";
import { db } from "@/server/db";
import { getAgencyWorkspace } from "@/server/services/agencies";
import { updateOwnProfile } from "@/server/services/account";
import { getListing, listManaged, listPublished, reference } from "@/server/services/properties";
import { getReviewQueue } from "@/server/services/moderation";
import { listUsers, setStaffRole } from "@/server/services/staff";
import { totp } from "../totp";

const ORIGIN = "http://localhost:3000";
const DEMO_PASSWORD = "marula-tree-demo-27";
let visitor = 1;

/** Talks to the real login API. Each client has its own address, as separate visitors do. */
class Client {
  cookies = new Map<string, string>();
  ip = `10.0.0.${visitor++}`;
  async call(path: string, body?: object) {
    const response = await auth.handler(new Request(path.startsWith("http") ? path : `${ORIGIN}/api/auth${path}`, {
      method: body ? "POST" : "GET",
      headers: { origin: ORIGIN, "content-type": "application/json", "x-forwarded-for": this.ip, cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ") },
      body: body && JSON.stringify(body),
    }));
    for (const line of response.headers.getSetCookie()) {
      const [pair = ""] = line.split(";");
      const at = pair.indexOf("=");
      if (/max-age=0/i.test(line)) this.cookies.delete(pair.slice(0, at));
      else this.cookies.set(pair.slice(0, at), pair.slice(at + 1));
    }
    const text = await response.text();
    return { status: response.status, body: text.startsWith("{") ? JSON.parse(text) : text };
  }
  async session() { const { body } = await this.call("/get-session"); return body && typeof body === "object" ? body : null; }
}

const signUp = (email: string, extra: object = {}) => ({
  name: "Test Person", email, password: "blue kettle walks home",
  acceptTerms: true, termsVersion: LEGAL_VERSIONS.TERMS, privacyVersion: LEGAL_VERSIONS.PRIVACY, ...extra,
});
async function lastMail(to: string): Promise<{ subject: string; url: string }> {
  const files = (await readdir(".local/mail-test")).filter((f) => f.endsWith(`-${to}.json`)).sort();
  return JSON.parse(await readFile(`.local/mail-test/${files.at(-1)}`, "utf8"));
}
const demoUser = (key: string) => db.user.findUniqueOrThrow({ where: { email: `${key}@vhudzulo.test` } });
const demoActor = async (key: string) => (await loadActor((await demoUser(key)).id))!;
const hidden = { code: "NOT_FOUND" };

afterAll(() => db.$disconnect());

describe("registration and login", () => {
  it("is refused without consent, even when the form is bypassed", async () => {
    for (const extra of [{ acceptTerms: false }, { acceptTerms: "yes" }, { termsVersion: "old" }]) {
      expect((await new Client().call("/sign-up/email", signUp("noconsent@vhudzulo.test", extra))).status).toBe(400);
    }
    expect(await db.user.count({ where: { email: "noconsent@vhudzulo.test" } })).toBe(0);
  });

  it("refuses common passwords", async () => {
    expect((await new Client().call("/sign-up/email", signUp("weak@vhudzulo.test", { password: "Password2026!" }))).status).toBe(400);
  });

  it("cannot be used to choose a role, status or verified email", async () => {
    const email = "sneaky@vhudzulo.test";
    await new Client().call("/sign-up/email", signUp(email, { status: "SUSPENDED", emailVerified: true, role: "ADMIN", staffRoles: ["ADMIN"], twoFactorEnabled: true }));
    const user = await db.user.findUnique({ where: { email }, include: { staffRoles: true } });
    if (user) expect(user).toMatchObject({ status: "ACTIVE", emailVerified: false, twoFactorEnabled: false, staffRoles: [] });
  });

  it("completes the whole flow: register, verify, log out, log in, reset", async () => {
    const email = "newperson@vhudzulo.test";
    const client = new Client();
    expect((await client.call("/sign-up/email", signUp(email))).status).toBe(200);
    expect(await client.session()).toBeNull();

    const user = await db.user.findUniqueOrThrow({ where: { email }, include: { consents: true } });
    expect(user.consents.map((c) => [c.document, c.version]).sort()).toEqual([["PRIVACY", LEGAL_VERSIONS.PRIVACY], ["TERMS", LEGAL_VERSIONS.TERMS]]);
    expect(user.consents[0]!.acceptedAt).toBeInstanceOf(Date);

    const login = { email, password: "blue kettle walks home" };
    expect((await client.call("/sign-in/email", login)).status).toBe(403);

    await client.call((await lastMail(email)).url);
    expect((await client.session())?.user.email).toBe(email);

    await client.call("/sign-out", {});
    expect(await client.session()).toBeNull();
    expect((await client.call("/sign-in/email", { ...login, password: "wrong password here" })).status).toBe(401);
    expect((await client.call("/sign-in/email", login)).status).toBe(200);

    const other = new Client();
    expect((await other.call("/request-password-reset", { email, redirectTo: "/reset-password" })).status).toBe(200);
    const token = new URL((await lastMail(email)).url).pathname.split("/").at(-1)!;
    expect((await other.call("/reset-password", { token, newPassword: "password123" })).status).toBe(400);
    expect((await other.call("/reset-password", { token, newPassword: "green ladder sings low" })).status).toBe(200);
    expect(await client.session(), "a reset signs out every device").toBeNull();
    expect((await other.call("/reset-password", { token, newPassword: "another good phrase" })).status, "a link works once").toBe(400);
    expect((await other.call("/sign-in/email", login)).status).toBe(401);
    expect((await other.call("/sign-in/email", { email, password: "green ladder sings low" })).status).toBe(200);
  });

  it("does not reveal whether an email address has an account", async () => {
    const taken = await new Client().call("/sign-up/email", signUp("seeker@vhudzulo.test"));
    const free = await new Client().call("/sign-up/email", signUp("someone-new@vhudzulo.test"));
    expect(taken.status).toBe(free.status);
    expect(Object.keys(taken.body.user).sort()).toEqual(Object.keys(free.body.user).sort());
    const reset = (email: string) => new Client().call("/request-password-reset", { email, redirectTo: "/reset-password" });
    expect(await reset("nobody@vhudzulo.test")).toEqual(await reset("seeker@vhudzulo.test"));
  });

  it("limits repeated login attempts", async () => {
    const client = new Client();
    const codes = [];
    for (let i = 0; i < 10; i++) codes.push((await client.call("/sign-in/email", { email: "seeker@vhudzulo.test", password: "wrong password" })).status);
    expect(codes[0]).toBe(401);
    expect(codes.at(-1)).toBe(429);
  });

  it("keeps suspended people out, including those already logged in", async () => {
    const client = new Client();
    const login = { email: "community@vhudzulo.test", password: DEMO_PASSWORD };
    expect((await client.call("/sign-in/email", login)).status).toBe(200);
    const { id } = await demoUser("community");
    await db.user.update({ where: { id }, data: { status: "SUSPENDED" } });
    expect(await loadActor(id)).toBeNull();
    expect((await new Client().call("/sign-in/email", login)).status).toBe(403);
    await db.user.update({ where: { id }, data: { status: "ACTIVE" } });
  });
});

describe("staff", () => {
  it("have no staff powers until two-factor login is on, then need a code to log in", async () => {
    const { id } = await demoUser("moderator");
    expect(await loadActor(id)).toMatchObject({ staffRoles: [], staffNeedsTwoFactor: true });
    await expect(getReviewQueue(await loadActor(id))).rejects.toMatchObject(hidden);

    const client = new Client();
    const login = { email: "moderator@vhudzulo.test", password: DEMO_PASSWORD };
    await client.call("/sign-in/email", login);
    const { body } = await client.call("/two-factor/enable", { password: DEMO_PASSWORD });
    const secret = new URL(body.totpURI).searchParams.get("secret")!;
    expect((await loadActor(id))!.staffRoles, "starting the set-up is not enough").toEqual([]);
    expect((await client.call("/two-factor/verify-totp", { code: totp(secret) })).status).toBe(200);
    expect(await loadActor(id)).toMatchObject({ staffRoles: ["LISTING_MODERATOR"], staffNeedsTwoFactor: false });
    expect((await getReviewQueue(await loadActor(id))).listings.map((l) => l.title)).toContain("Berea Family Home");

    const again = new Client();
    expect((await again.call("/sign-in/email", login)).body.twoFactorRedirect).toBe(true);
    expect(await again.session(), "a password alone is not enough").toBeNull();
    expect((await again.call("/two-factor/verify-totp", { code: "000000" })).status).toBe(401);
    expect((await again.call("/two-factor/verify-totp", { code: totp(secret) })).status).toBe(200);
    expect((await again.session())?.user.id).toBe(id);
  });

  it("role changes follow the rules and are recorded", async () => {
    for (const key of ["admin", "superadmin"]) await db.user.update({ where: { email: `${key}@vhudzulo.test` }, data: { twoFactorEnabled: true } });
    const [admin, superAdmin, agencyOwner, seeker] = await Promise.all(["admin", "superadmin", "owner", "seeker"].map(demoActor));

    await expect(setStaffRole(agencyOwner!, seeker!.userId, "SUPPORT", true)).rejects.toMatchObject(hidden);
    await expect(listUsers(agencyOwner!)).rejects.toMatchObject(hidden);
    await expect(setStaffRole(admin!, admin!.userId, "SUPER_ADMIN", true)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(setStaffRole(admin!, seeker!.userId, "ADMIN", true)).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(await setStaffRole(admin!, seeker!.userId, "SUPPORT", true)).toEqual({ changed: true });
    expect(await setStaffRole(admin!, seeker!.userId, "SUPPORT", true), "a repeat changes nothing").toEqual({ changed: false });
    expect(await setStaffRole(superAdmin!, seeker!.userId, "SUPPORT", false)).toEqual({ changed: true });
    const log = await db.auditLog.findMany({ where: { recordId: seeker!.userId }, orderBy: { createdAt: "asc" } });
    expect(log.map((l) => [l.action, l.actorId])).toEqual([["staff_role.granted", admin!.userId], ["staff_role.revoked", superAdmin!.userId]]);
    await expect(db.auditLog.delete({ where: { id: log[0]!.id } })).rejects.toThrow(/cannot be changed or deleted/);
  });
});

describe("private records", () => {
  it("public results contain published listings only, without private details", async () => {
    const cards = await listPublished();
    expect(cards.length).toBeGreaterThan(0);
    expect(new Set(cards.map((c) => c.status))).toEqual(new Set(["PUBLISHED"]));
    const listing = await getListing(null, cards[0]!.reference);
    expect(listing.address).toBeNull();
    expect(JSON.stringify(listing)).not.toMatch(/Example Street|@vhudzulo|createdById|[0-9a-f]{8}-[0-9a-f]{4}/);
  });

  it("a draft is 'not found' for everyone except the people who manage it", async () => {
    const draft = await db.property.findFirstOrThrow({ where: { title: "Melville Studio" } });
    const ref = reference(draft.number);
    for (const key of ["seeker", "agent-b", "owner-b", "provider"]) await expect(getListing(await demoActor(key), ref)).rejects.toMatchObject(hidden);
    await expect(getListing(null, ref)).rejects.toMatchObject(hidden);
    expect((await getListing(await demoActor("agent"), ref)).title).toBe(draft.title);
  });

  it("agencies cannot see each other, and access ends with the membership", async () => {
    const agent = await demoActor("agent");
    const [ownAgency, otherAgency] = [agent.memberships[0]!.agencyId, (await demoActor("agent-b")).memberships[0]!.agencyId];
    expect((await getAgencyWorkspace(agent, ownAgency)).members).toHaveLength(2);
    await expect(getAgencyWorkspace(agent, otherAgency)).rejects.toMatchObject(hidden);
    expect(await listManaged(agent, otherAgency)).toEqual([]);

    await db.agencyMembership.updateMany({ where: { agencyId: ownAgency, userId: agent.userId }, data: { status: "DEACTIVATED", endedAt: new Date() } });
    const former = await demoActor("agent");
    await expect(getAgencyWorkspace(former, ownAgency)).rejects.toMatchObject(hidden);
    expect(await listManaged(former, ownAgency)).toEqual([]);
    expect(await db.agencyMembership.count({ where: { userId: agent.userId } }), "history stays").toBe(1);
  });

  it("a profile update changes only the signed-in person", async () => {
    const input = { name: "New Name", phone: "082 123 4567", wantsToSearch: true, wantsToAdvertise: true, marketingEmails: false };
    await expect(updateOwnProfile(null, input)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    await updateOwnProfile(await demoActor("developer"), input);
    expect(await db.user.count({ where: { name: "New Name" } })).toBe(1);
  });
});

describe("database rules", () => {
  it("a listing has exactly one owner and a second active membership is refused", async () => {
    const listing = await db.property.findFirstOrThrow({ where: { agencyId: { not: null } } });
    const profile = await db.providerProfile.findFirstOrThrow();
    await expect(db.property.update({ where: { id: listing.id }, data: { providerProfileId: profile.id } })).rejects.toThrow();
    await expect(db.property.update({ where: { id: listing.id }, data: { agencyId: null } })).rejects.toThrow();
    const m = await db.agencyMembership.findFirstOrThrow({ where: { status: "ACTIVE" } });
    await expect(db.agencyMembership.create({ data: { agencyId: m.agencyId, userId: m.userId, role: "AGENT" } })).rejects.toThrow();
  });
});
