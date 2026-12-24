import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const pw = readFileSync("prisma/seed.ts","utf8").match(/DEMO_PASSWORD\s*=\s*"([^"]+)"/)?.[1] ?? readFileSync("tests/e2e/helpers.ts","utf8").match(/DEMO_PASSWORD\s*=\s*"([^"]+)"/)[1];
const b = await chromium.launch({ channel: "msedge" });
async function go(who, size, pages) {
  const p = await (await b.newContext({ viewport: size, baseURL: "http://localhost:3000" })).newPage(); p.setDefaultTimeout(45000);
  p.on("pageerror", e => console.log("PAGE ERROR", p.url(), e.message.slice(0,200)));
  if (who) { await p.goto("/login"); await p.waitForLoadState("networkidle"); await p.getByLabel("Email").fill(`${who}@vhudzulo.test`); await p.getByLabel("Password", { exact: true }).fill(pw); await p.getByRole("button",{name:"Log in"}).click(); await p.waitForURL(/dashboard/); }
  for (const [name, url, click] of pages) { await p.goto(url); await p.waitForLoadState("networkidle"); if (click) await p.getByRole("button",{name:click}).click(); await p.waitForTimeout(300); await p.screenshot({ path: `.local/shots/${name}.png`, fullPage: true }); console.log(name, await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)); }
}
const phone={width:390,height:800}, desk={width:1200,height:800};
await go(null, phone, [["p-search","/search?q=rosbank","Filter and sort"]]);
await go(null, desk, [["d-search","/search?q=johannesburg"]]);
await go("seeker", phone, [["p-property","/property/VHU-10004","Request a viewing"],["p-viewings","/dashboard/viewings"]]);
await go("agent", desk, [["d-viewings","/provide/viewings"],["d-enquiries","/provide/enquiries"]]);
await b.close();
