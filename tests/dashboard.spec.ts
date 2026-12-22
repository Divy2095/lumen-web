import { chooseTheme } from "./theme-helper";
import { expect, test } from "@playwright/test";
import { basePath } from "../site.config";

test("dashboard and playground are real static routes and can refresh with project links", async ({ page, request }) => {
  for (const [path, title] of [["dashboard", "Developer dashboard"], ["playground", "Project playground"]]) {
    const url = `${basePath}${path}/?project=01900000-0000-7000-8000-000000000001`;
    const response = await request.get(url);
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain(title);
    await page.goto(url);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page).toHaveURL(url);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await chooseTheme(page, "light");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await chooseTheme(page, "dark");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  }
});
