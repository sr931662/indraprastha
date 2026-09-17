import { chromium } from "playwright";

const BASE = "http://localhost:5200";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.on("pageerror", (e) => errors.push(String(e).slice(0, 120)));
p.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 120)));

const step = async (label, fn) => {
  try { await fn(); console.log(`  ok   ${label}`); }
  catch (e) { console.log(`  FAIL ${label}: ${String(e).split("\n")[0].slice(0, 110)}`); }
};

// 1. guard
await step("unauthenticated /admin redirects to login", async () => {
  await p.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
  if (!p.url().includes("/admin/login")) throw new Error(`landed on ${p.url()}`);
});

// 2. sign in
await step("sign in with the seeded administrator", async () => {
  await p.fill('input[name="email"]', "admin@indraprastha.design");
  await p.fill('input[name="password"]', "ChangeMe!2026");
  await p.click('button[type="submit"]');
  await p.waitForURL("**/admin", { timeout: 15000 });
});

// 3. dashboard
await step("dashboard renders stats", async () => {
  await p.waitForSelector(".adm-stat__value", { timeout: 10000 });
});

// 4. menu
await step("sidebar lists content types", async () => {
  const n = await p.locator(".adm__link").count();
  if (n < 5) throw new Error(`only ${n} menu items`);
});

// 5. list
await step("journal list loads rows", async () => {
  await p.click('a[href="/admin/content/post"]');
  await p.waitForSelector(".adm-table tbody tr", { timeout: 10000 });
  const rows = await p.locator(".adm-table tbody tr").count();
  if (rows === 0) throw new Error("no rows");
});

// 6. editor renders generated fields
await step("editor generates fields from the schema", async () => {
  await p.click(".adm-table__title");
  await p.waitForSelector(".adm-form .adm-field", { timeout: 10000 });
  const fields = await p.locator(".adm-form .adm-field").count();
  if (fields < 8) throw new Error(`only ${fields} fields rendered`);
});

// 7. revisions
await step("revision history is shown", async () => {
  await p.waitForSelector(".adm-revisions", { timeout: 8000 });
});

// 8. round-trip a real edit
await step("edit + save round-trips to the API", async () => {
  const stamp = `CMS check ${Date.now()}`;
  const save = p.locator('[data-testid="save"]');

  // The label cycles Save/Saved/Saving…, so match the button, not its text,
  // and wait for the edit to register before clicking a button that stays
  // disabled until the form is dirty.
  await p.fill("#field-title", stamp);
  await save.and(p.locator("button:not([disabled])")).waitFor({ timeout: 8000 });

  const [response] = await Promise.all([
    p.waitForResponse(
      (r) => r.url().includes("/api/admin/content/post/") && r.request().method() === "PATCH",
      { timeout: 15000 },
    ),
    save.click(),
  ]);
  if (!response.ok()) {
    throw new Error(`PATCH ${response.status()}: ${(await response.text()).slice(0, 160)}`);
  }

  await p.waitForSelector('.adm-notice:has-text("Saved")', { timeout: 12000 });

  // Reload rather than trust the in-memory form: the point is that it persisted.
  await p.reload({ waitUntil: "networkidle" });
  await p.waitForSelector("#field-title", { timeout: 12000 });
  await p.waitForFunction(
    (want) => document.querySelector("#field-title")?.value === want,
    stamp,
    { timeout: 10000 },
  );
});

console.log(errors.length ? `\n  console errors: ${[...new Set(errors)].slice(0,3).join(" | ")}` : "\n  console errors: none");
await p.screenshot({ path: "../temp/cms-editor.png" });
await b.close();
