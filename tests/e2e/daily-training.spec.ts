import { expect, test, type Page } from "@playwright/test";

const FIRST = "Well, there is a lot of context here. The programme has had some challenges with registration, and I think it's mostly fine overall.";
const SECOND = "On track, with one risk. Two units haven't registered their models, which could delay the audit. I need a note from you to both directors by Friday.";

async function rateAll(page: Page, rating: number) {
  await expect(page.getByRole("heading", { name: /rate your response/i })).toBeVisible();
  for (const fieldset of await page.locator("fieldset").all()) await fieldset.getByRole("radio").nth(rating).check();
}

async function startToday(page: Page) {
  await page.goto("/");
  await page.getByRole("link", { name: /start today/i }).click();
  await expect(page).toHaveURL(/\/train\?/);
}

test.describe("daily training vertical slice", () => {
  test("completes a full AI-coached session within two interactions to start, and persists it", async ({ page }) => {
    await startToday(page); // interaction 1
    await page.getByRole("checkbox").check(); // one-time AI disclosure
    await page.getByRole("button", { name: /i.m ready/i }).click(); // interaction 2
    await expect(page.getByRole("heading", { name: /first attempt/i })).toBeVisible();

    await page.getByLabel(/your response/i).fill(FIRST);
    await page.getByRole("button", { name: /submit for coaching/i }).click();
    await expect(page.getByRole("heading", { name: "Coaching" })).toBeVisible();
    await expect(page.getByText(/priority improvement/i)).toBeVisible();
    await expect(page.getByText(/for your next attempt/i)).toBeVisible();

    await page.getByRole("button", { name: /try again/i }).click();
    await expect(page.getByText(/apply this/i)).toBeVisible();
    await page.getByLabel(/your response/i).fill(SECOND);
    await page.getByRole("button", { name: /submit for coaching/i }).click();
    await expect(page.getByRole("heading", { name: /what changed/i })).toBeVisible();

    await page.getByRole("button", { name: /take it to work/i }).click();
    await expect(page.getByText(/workplace challenge/i)).toBeVisible();
    await page.getByRole("button", { name: /i.ll try this/i }).click();
    await expect(page.getByRole("heading", { name: /session complete/i })).toBeVisible();

    // Persistence across reload.
    await page.goto("/progress");
    await page.reload();
    await expect(page.getByText("Training history")).toBeVisible();
    await expect(page.locator("text=All sessions").locator("..").getByText("1")).toBeVisible();
  });

  test("keeps the answer when the coaching API fails and allows self-assessment", async ({ page }) => {
    await page.route("**/api/coach", (route) => route.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ ok: false, error: "provider_error", message: "The AI provider could not be reached.", retryable: true }) }));
    await startToday(page);
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: /i.m ready/i }).click();
    await page.getByLabel(/your response/i).fill(FIRST);
    await page.getByRole("button", { name: /submit for coaching/i }).click();
    await expect(page.getByRole("alert").filter({ hasText: /could not be reached/i })).toBeVisible();
    await expect(page.getByText(FIRST)).toBeVisible(); // saved answer shown

    // Survives a reload.
    await page.reload();
    await page.goto("/");
    await page.getByRole("link", { name: /resume session/i }).click();
    await expect(page.getByText(FIRST)).toBeVisible();

    await page.getByRole("button", { name: /use self-assessment instead/i }).click();
    await expect(page.getByText(/model answer, for comparison/i)).toBeVisible();
    await rateAll(page, 1);
    await page.getByRole("button", { name: /see guidance/i }).click();
    await expect(page.getByRole("heading", { name: "Coaching" })).toBeVisible();
    await expect(page.getByText(/self-assessment\./i)).toBeVisible();
  });

  test("works entirely in zero-cost self-assessment mode without calling the API", async ({ page }) => {
    let apiCalls = 0;
    await page.route("**/api/coach", (route) => {
      apiCalls++;
      return route.abort();
    });
    await page.goto("/settings");
    await page.getByLabel(/self-assessment/i).check();
    await startToday(page);
    await page.getByRole("button", { name: /i.m ready/i }).click();
    await page.getByLabel(/your response/i).fill(FIRST);
    await page.getByRole("button", { name: /rate myself/i }).click();
    await rateAll(page, 1);
    await page.getByRole("button", { name: /see guidance/i }).click();
    await page.getByRole("button", { name: /try again/i }).click();
    await page.getByLabel(/your response/i).fill(SECOND);
    await page.getByRole("button", { name: /rate myself/i }).click();
    await rateAll(page, 3);
    await page.getByRole("button", { name: /compare attempts/i }).click();
    await expect(page.getByText(/second attempt was stronger/i)).toBeVisible();
    expect(apiCalls).toBe(0);
  });

  test("exports and deletes data", async ({ page }) => {
    await page.goto("/settings");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: /export my data/i }).click();
    expect((await download).suggestedFilename()).toMatch(/executive-edge-export/);
    await page.getByRole("button", { name: /delete all my data/i }).click();
    await page.getByRole("button", { name: /yes, delete everything/i }).click();
    await expect(page.getByText(/have been deleted/i)).toBeVisible();
  });

  test("does not expose API credentials to the browser", async ({ page }) => {
    const bodies: string[] = [];
    page.on("response", async (r) => {
      if (r.url().includes("/_next/static/") && r.url().endsWith(".js")) bodies.push(await r.text().catch(() => ""));
    });
    await page.goto("/");
    await page.goto("/settings");
    expect(bodies.join("\n")).not.toMatch(/ANTHROPIC_API_KEY|sk-ant-/);
  });
});
