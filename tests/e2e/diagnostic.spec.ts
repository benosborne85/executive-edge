import { expect, test } from "@playwright/test";

test("questionnaire recommends a learning path that Today then follows", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Take the questionnaire" }).click();
  await expect(page.getByRole("heading", { name: "Find your focus" })).toBeVisible();

  const groups = page.locator("fieldset");
  await expect(groups).toHaveCount(16);
  for (let i = 0; i < 16; i++) await groups.nth(i).locator("label").nth(i % 2 ? 1 : 3).click();
  await expect(page.getByText("16 of 16 answered")).toBeVisible();
  await page.getByRole("button", { name: "See my results" }).click();
  await expect(page.getByRole("heading", { name: "Your starting focus" })).toBeVisible();
  await expect(page.getByText("Recommended learning path")).toBeVisible();
  const pathTitle = (await page.locator("#rec-path").innerText()).trim();

  await page.getByRole("button", { name: "Start this path" }).click();
  await expect(page.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
  await expect(page.locator("#path-progress")).toHaveText(pathTitle);
  await expect(page.getByText(/module 1/i).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Take the questionnaire" })).toHaveCount(0);

  await page.goto("/practise");
  await expect(page.getByRole("tab", { name: "Learning paths" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Your path")).toBeVisible();
  await expect(page.getByText(/· locked/).first()).toBeVisible();
});
