import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { test, expect, type Page, type APIRequestContext } from "@playwright/test";
import { samples } from "../tests/fixtures";
import { connectDatabase } from "../server/core/database";
import { projectsFor } from "../server/projects/repository";
import { analyze, stats } from "../server/reviews/service";

const testDatabase = "mongodb://127.0.0.1:27017/briefready_e2e";

const password = "Integration-" + randomUUID();
const created: string[] = [];
const account = () => {
  const email = randomUUID() + "@example.invalid";
  created.push(email);
  return { email, password, name: "Test freelancer" };
};
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const saved = (page: Page) => expect(page.locator(".save-row [role=status]")).toHaveText("Saved");
async function signUp(request: APIRequestContext) {
  const r = await request.post("/api/auth/register", { data: account() });
  expect(r.status()).toBe(201);
  return (await r.json()).user.id as string;
}

// Populate the deck via the repository so the UI test doesn't spend the
// shared review request quota needed by the API validation tests.
async function createDeck(ownerId: string) {
  const db = await connectDatabase(testDatabase);
  try {
    const repo = projectsFor(db, ownerId);
    for (const title of ["First", "Second", "Third"]) {
      const input = { title, client: "Clinic", message: samples[1].message };
      const review = await analyze({ ...input, mode: "standard" });
      await repo.create({ ...input, review, ...stats(review) });
    }
    return (await repo.list("", false, 1)).items;
  } finally {
    await db.close();
  }
}
async function submit(request: APIRequestContext, title = "Clinic", message = samples[1].message) {
  const res = await request.post("/api/projects", {
    data: { title, client: "Clinic", message, mode: "standard" },
  });
  expect(res.status()).toBe(201);
  return res.json();
}
test.afterAll(async () => {
  if (!created.length) return;
  const mongo = new MongoClient(testDatabase);
  try {
    const db = mongo.db();
    const users = db.collection<{ _id: string; email: string }>("users");
    const ids = (await users.find({ email: { $in: created } }).toArray()).map((u) => u._id);
    await db.collection("projects").deleteMany({ ownerId: { $in: ids } });
    await db.collection("sessions").deleteMany({ userId: { $in: ids } });
    await users.deleteMany({ _id: { $in: ids } });
  } finally {
    await mongo.close();
  }
});

test("portal reverses and project deck supports keyboard and pointer", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/motion/);
  const offset = () => page.locator(".left-door").evaluate((el) => el.getBoundingClientRect().x);
  const before = await offset();
  await page.evaluate(() => window.scrollTo({ top: 700, behavior: "instant" }));
  await expect.poll(offset).toBeLessThan(before - 100);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect.poll(offset).toBe(before);
  const [first, second] = await createDeck(await signUp(page.request));
  await page.goto("/workspace");
  await button(page, "Deck view").click();
  const deck = page.locator(".deck");
  await deck.focus();
  await page.keyboard.press("ArrowRight");
  const link = page.getByRole("link", { name: "Open project" });
  await expect(link).toHaveAttribute("href", "/workspace/" + second.id);
  await deck.scrollIntoViewIfNeeded();
  const box = (await deck.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5, { steps: 8 });
  await page.mouse.up();
  await expect(link).toHaveAttribute("href", "/workspace/" + first.id);
  await link.click();
  await expect(page.locator("h1")).toContainText(first.title);
});

test("register, save draft, review, autosave and resume after sign-out", async ({ page, context }) => {
  const user = account();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/workspace");
  await button(page, "Create account").click();
  await page.getByLabel("Your name").fill(user.name);
  await page.getByLabel("Email address").fill(user.email);
  await page.locator("#password").fill(password);
  await button(page, "Create account").click();
  await expect(page.getByText("Start your first project")).toBeVisible();
  await page.getByRole("link", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Clinic website");
  await page.locator("#message").fill("x".repeat(10001));
  await expect(page.locator("#input-hint")).toContainText("10,000");
  await page.locator("#message").fill(samples[1].message);
  await button(page, "Save draft").click();
  await page.getByRole("link", { name: /Clinic website/ }).click();
  await expect(page.locator("#message")).toHaveValue(samples[1].message);
  await expect(button(page, "AI assisted")).toHaveCount(0);
  await button(page, "Review request").click();
  await expect(page.locator(".source-text")).toHaveText(samples[1].message);
  await button(page, "“appointment request form”").click();
  await expect(button(page, "appointment request form")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".finding:focus")).toContainText("Appointment request form");
  await tab(page, "Brief").click();
  await button(page, "Edit Website").click();
  await page.getByRole("textbox", { name: "Edit Website" }).fill("Create a clinic website");
  await button(page, "Done").click();
  await button(page, "Copy brief").click();
  expect(await clipboard(page)).toContain("Create a clinic website [Edited by you]");
  await tab(page, "Checklist").click();
  await expect(page.getByText("Create a clinic website", { exact: true })).toBeVisible();
  await button(page, "Add task").click();
  await page.getByLabel("New text").fill("Calendar sync");
  await button(page, "Add").click();
  await page.getByLabel("Complete Calendar sync").check();
  await page.getByLabel("Copy format").selectOption("Markdown");
  await button(page, "Copy checklist").click();
  expect(await clipboard(page)).toContain("- [x] Calendar sync [Edited by you]");
  await tab(page, "Reply").click();
  await page.getByLabel("Include question 1", { exact: true }).uncheck();
  await button(page, "Edit question 2").click();
  await page.getByLabel("Question text").fill("When is the camp?");
  await button(page, "Done").click();
  await button(page, "Email").click();
  await button(page, "Copy reply").click();
  expect(await clipboard(page)).toContain("1. When is the camp?");
  await saved(page);
  await button(page, "Account").click();
  await button(page, "Sign out").click();
  await page.getByLabel("Email address").fill(user.email);
  await page.locator("#password").fill(password);
  await button(page, "Sign in").click();
  await page.getByRole("link", { name: /Clinic website/ }).click();
  await tab(page, "Checklist").click();
  await expect(page.getByLabel("Complete Calendar sync")).toBeChecked();
  await expect(page.getByLabel("Complete Create a clinic website")).toBeVisible();
  await tab(page, "Reply").click();
  await expect(page.locator(".preview")).toContainText("**Subject");
  await expect(page.locator(".preview")).toContainText("1. When is the camp?");
  await tab(page, "Checklist").click();
  await button(page, "Reset checklist").click();
  await button(page, "Reset").click();
  await saved(page);
  await page.reload();
  await tab(page, "Checklist").click();
  await expect(page.getByText("Build the website", { exact: true })).toBeVisible();
  await expect(page.getByText("Calendar sync")).toHaveCount(0);
});

test("mobile source drawer returns focus, manual copy works", async ({ page }) => {
  await signUp(page.request);
  const project = await submit(page.request);
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace/" + project.id);
  const quote = button(page, "“No member login.”");
  await quote.click();
  await expect(page.getByRole("dialog").locator("[aria-current=true]")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(quote).toBeFocused();
  for (const title of ["Brief", "Checklist", "Reply"]) {
    await tab(page, title).click();
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  }
  await button(page, "Copy reply").click();
  await expect(page.getByRole("dialog").getByRole("textbox")).toHaveValue(/form/);
});

test("owner isolation, stale updates, consent and validation", async ({ page, request }) => {
  expect((await request.get("/api/projects")).status()).toBe(401);
  await signUp(request);
  await signUp(page.request);
  const p = await submit(request);
  const path = "/api/projects/" + p.id;
  expect((await page.request.get(path)).status()).toBe(404);
  expect((await page.request.delete(path, { data: { version: 1 } })).status()).toBe(404);
  expect((await page.request.patch(path, { data: { version: 1, title: "Changed" } })).status()).toBe(
    404,
  );
  expect((await request.patch(path, { data: { version: 1, title: "Edited" } })).status()).toBe(200);
  expect((await request.patch(path, { data: { version: 1, title: "Stale" } })).status()).toBe(409);
  expect((await request.patch(path, { data: { version: 2, ownerId: "other" } })).status()).toBe(400);
  const data = { title: "private", client: "", message: "hello", mode: "ai" };
  expect((await request.post("/api/projects", { data })).status()).toBe(400);
  expect((await request.post("/api/projects", { data: { ...data, consent: true } })).status()).toBe(503);
  expect(
    (
      await request.post("/api/projects", {
        data: { ...data, mode: "standard", message: " ".repeat(3) },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await request.post("/api/projects", {
        data: { ...data, mode: "standard", message: "x".repeat(10001) },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await request.delete(path, { headers: { origin: "https://other.invalid" }, data: { version: 2 } })
    ).status(),
  ).toBe(403);
  expect((await request.post("/api/auth/logout", { data: {} })).status()).toBe(204);
  expect((await request.get(path)).status()).toBe(401);
});

test("search, rename, archive, restore, rerun and delete", async ({ page }) => {
  await signUp(page.request);
  const record = await submit(page.request);
  await page.goto("/workspace");
  await button(page, "Edit details for Clinic").click();
  await page.getByLabel("Project name").fill("New name");
  await button(page, "Save changes").click();
  await button(page, "Archive New name").click();
  await expect(page.getByText("Start your first project")).toBeVisible();
  await button(page, "Archived").click();
  await button(page, "Restore New name").click();
  await expect(page.getByText("Archive is empty")).toBeVisible();
  await button(page, "Active").click();
  await page.getByLabel("Search projects").fill("unrelated");
  await expect(page.getByText("No matches")).toBeVisible();
  await page.getByLabel("Search projects").fill("new name");
  await page.getByRole("link", { name: /New name/ }).click();
  await button(page, "Edit").click();
  await page.locator("#message").fill("Build a modern website quickly");
  await button(page, "Review request").click();
  await button(page, "Replace review").click();
  await expect(page.locator(".source-text")).toHaveText("Build a modern website quickly");
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await button(page, "Delete New name").click();
  await button(page, "Delete project").click();
  await expect(page.getByText("Start your first project")).toBeVisible();
  expect((await page.request.get("/api/projects/" + record.id)).status()).toBe(404);
});

// Hold the real network request until the intermediate UI has been checked.
async function pauseRequest(page: Page, pattern: string) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    pattern,
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  return release;
}

test("visitors can preview a real message and carry it into an unsaved project", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("link", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.locator("header").getByRole("link", { name: "Sign up" }).click();
  await expect(page.getByRole("heading", { name: "Create account" })).toBeVisible();
  await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Home" }).click();
  await button(page, "Menu").click();
  await page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "Try it" }).click();
  const message = samples[1].message;
  await expect(page.locator("#preview-message")).toBeInViewport();
  await page.locator("#preview-message").fill(message);
  const release = await pauseRequest(page, "**/api/preview");
  await button(page, "Preview my brief").click();
  try {
    await expect(page.locator(".skeleton-preview")).toBeVisible();
  } finally {
    release();
  }
  await expect(page.locator(".trial-result")).toContainText("15 May");
  await button(page, "Checklist").click();
  await expect(page.locator(".preview-task").first()).toBeVisible();
  await button(page, "Reply").click();
  await expect(page.locator(".preview-reply")).toContainText("?");
  await button(page, "Use in a project").click();
  const user = account();
  await page.getByLabel("Your name").fill(user.name);
  await page.getByLabel("Email address").fill(user.email);
  await page.locator("#password").fill(password);
  await button(page, "Create account").click();
  await expect(page.locator("#message")).toHaveValue(message);
  await expect(page).toHaveURL(/\/workspace\/new$/);
  expect(await page.evaluate(() => sessionStorage.getItem("briefready:new-request"))).toBeNull();
  expect((await (await page.request.get("/api/projects")).json()).total).toBe(0);
  await page.getByLabel("Project name").fill("New booking form");
  const resume = await pauseRequest(page, "**/api/projects");
  await button(page, "Review request").click();
  try {
    await expect(page.locator(".review-progress")).toContainText("Reading your message");
  } finally {
    resume();
  }
  await expect(page.locator(".crumb-project")).toHaveText("New booking form");
  await tab(page, "Brief").click();
  await expect(page.locator(".crumbs [aria-current]")).toHaveText("Brief");
  await page.locator(".crumb-project").click();
  await expect(tab(page, "Breakdown")).toHaveAttribute("aria-selected", "true");
  await page.locator(".crumbs").getByRole("link", { name: "Home" }).click();
  await expect(page.getByRole("link", { name: "My projects" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Log in" })).toHaveCount(0);
});

test("workspace shows loading and skeleton states while fetching the session, list and review", async ({
  page,
}) => {
  await signUp(page.request);
  const project = await submit(page.request);
  const session = await pauseRequest(page, "**/api/session");
  const list = await pauseRequest(page, "**/api/projects?*");
  const inbox = await pauseRequest(page, "**/api/notifications");
  await page.goto("/workspace");
  try {
    await expect(page.locator(".loading-page")).toBeVisible();
  } finally {
    session();
  }
  try {
    await expect(page.locator(".skeleton-list")).toBeVisible();
  } finally {
    list();
  }
  const nextInbox = await pauseRequest(page, "**/api/notifications");
  await button(page, "Notifications").click();
  try {
    await expect(page.locator(".skeleton-inbox")).toBeVisible();
  } finally {
    inbox();
    nextInbox();
  }
  await expect(page.locator(".update-link")).toContainText(project.title);
  await page.keyboard.press("Escape");
  await expect(button(page, "Notifications")).toBeFocused();
  const review = await pauseRequest(page, "**/api/projects/" + project.id);
  await page.getByRole("link", { name: /Clinic/ }).click();
  try {
    await expect(page.locator(".skeleton-review")).toBeVisible();
  } finally {
    review();
  }
  await expect(page.locator("h1")).toContainText(project.title);
});

test("notifications belong to the account and read status survives navigation without changing edits", async ({
  page,
  request,
}) => {
  expect((await request.get("/api/notifications")).status()).toBe(401);
  await signUp(page.request);
  const one = await submit(page.request, "First brief");
  const inbox = async () => (await page.request.get("/api/notifications")).json();
  const first = await inbox();
  expect(first.unread).toBe(1);
  await signUp(request);
  expect((await (await request.get("/api/notifications")).json()).items).toEqual([]);
  await request.patch("/api/notifications", { data: { id: first.items[0].id } });
  expect((await inbox()).unread).toBe(1);
  const two = await submit(page.request, "Second brief");
  await page.goto("/workspace");
  await button(page, "Notifications").click();
  await expect(page.locator(".read-actions")).toContainText("2 unread");
  await page.getByRole("dialog").getByRole("button", { name: /First brief/ }).click();
  await expect(page.locator("h1")).toContainText(one.title);
  expect((await inbox()).unread).toBe(1);
  expect((await (await page.request.get("/api/projects/" + one.id)).json()).version).toBe(one.version);
  await button(page, "Notifications").click();
  await button(page, "Mark all as read").click();
  await expect(page.locator(".read-actions")).toContainText("caught up");
  await page.reload();
  await button(page, "Notifications").click();
  await expect(page.locator(".read-actions")).toContainText("caught up");
  await button(page, "Close notifications").click();
  await tab(page, "Checklist").click();
  const tasks = page.getByRole("checkbox", { name: /^Complete / });
  expect(await tasks.count()).toBeGreaterThan(0);
  for (const box of await tasks.all()) await box.check();
  await saved(page);
  await expect(page.locator(".unread-dot")).toBeVisible();
  await button(page, "Notifications").click();
  await expect(page.locator(".update-link").first()).toContainText("All tasks are checked off");
  await page.request.patch("/api/projects/" + two.id, {
    data: { archived: true, version: two.version },
  });
  expect((await inbox()).items.map((item: { projectId: string }) => item.projectId)).toEqual([one.id]);
});
