import { describe, expect, it } from "vitest";
import { formatPrice, safeNext } from "@/lib/format";
import { passwordSchema, profileSchema, registerSchema } from "@/lib/validation/account";
import { renderMail } from "@/server/jobs/email";

describe("passwords", () => {
  it.each(["short", "password123", "Password2026!", "aaaaaaaaaaaa", "1234567890", "Vhudzulo2026"])("refuses %s", (p) => expect(passwordSchema.safeParse(p).success).toBe(false));
  it.each(["marula-tree-demo-27", "blue kettle walks home"])("accepts %s", (p) => expect(passwordSchema.safeParse(p).success).toBe(true));
});

it("registration needs consent, while marketing stays optional", () => {
  const form = { name: "Test Person", email: "T@Example.test", password: "blue kettle walks", acceptTerms: true, marketingEmails: false };
  expect(registerSchema.parse(form).email).toBe("t@example.test");
  expect(registerSchema.safeParse({ ...form, acceptTerms: false }).success).toBe(false);
});

it("a profile update cannot carry extra fields", () => {
  const profile = { name: "Test Person", phone: "", wantsToSearch: true, wantsToAdvertise: false, marketingEmails: false };
  expect(profileSchema.safeParse(profile).success).toBe(true);
  expect(profileSchema.safeParse({ ...profile, status: "ACTIVE" }).success).toBe(false);
  expect(profileSchema.safeParse({ ...profile, phone: "123" }).success).toBe(false);
});

it.each([
  ["/dashboard/profile?x=1", "/dashboard/profile?x=1"], ["//evil.example", "/dashboard"], ["/\\evil.example", "/dashboard"],
  ["https://evil.example", "/dashboard"], ["/\t/evil.example", "/dashboard"], [null, "/dashboard"],
])("after login, %s leads to %s", (next, expected) => expect(safeNext(next)).toBe(expected));

it("shows rand amounts with spaces", () => {
  expect(formatPrice(8_950_000, null)).toBe("R 8 950 000");
  expect(formatPrice(14_500, "MONTH")).toBe("R 14 500 / month");
});

it("escapes email content", () => {
  expect(renderMail({ intro: "<script>x</script>", outro: "ok" }).html).not.toContain("<script>");
});
