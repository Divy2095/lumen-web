import { expect, type Page } from "@playwright/test";
export async function chooseTheme(page: Page, theme: string) {
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  const root = page.locator("html");
  if (await root.getAttribute("data-theme") !== theme) {
    await page.getByRole("button", { name: "Dark theme", exact: true }).click();
  }
  await expect(root).toHaveAttribute("data-theme", theme);
}
