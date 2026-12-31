import { chooseTheme } from "./theme-helper";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { basePath, docsPath } from "../site.config";

const home = "http://127.0.0.1:4173" + basePath;

test("landing content and verified examples are prerendered and readable without JS", async ({
  browser,
}) => {
  const html = await readFile("build/client/index.html", "utf8");
  expect(html).toContain("Video processing through an API.");
  expect(html).toContain("flower.mp4");
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(home);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Video processing through an API.",
  );
  for (const id of [
    "product-preview",
    "capabilities",
    "developer-experience",
    "architecture",
    "getting-started",
  ])
    await expect(page.locator(`#${id}`)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Read the docs", exact: true }),
  ).toHaveAttribute("href", `${basePath}${docsPath.slice(1)}`);
  await expect(page.getByRole("link", { name: "Open the playground" }))
    .toHaveAttribute("href", "#playground");
  await expect(page.getByRole("link", { name: "Open dashboard" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "rendition downloads" }),
  ).toHaveAttribute("href", `${basePath}docs/api/get-rendition/`);
  const snippet = page.locator("#developer-experience pre");
  for (const text of ["@lumen-media/node", "registerMedia", "uploadMedia", "waitForOutput"])
    await expect(snippet).toContainText(text);
  await expect(snippet).not.toContainText("curl");
  await expect(page.locator(".processing-graph")).toHaveAttribute("data-phase", "static");
  await expect(page.getByRole("list", { name: "Metadata and rendition branch" })).toContainText("Renditions");
  await expect(page.locator("#product-preview")).toContainText(
    "Sample footage from MDN",
  );
  for (const name of ["Metadata", "Thumbnail", "Renditions"])
    await expect(
      page
        .locator("#product-preview")
        .getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Play simulation" }),
  ).toHaveCount(0);
  await context.close();
});

test("API workflow reveals on scroll without changing its content", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(basePath);
  const section = page.locator(".home-reveal").filter({ has: page.locator("#developer-experience") });
  await expect(section).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 38)");
  await section.evaluate(element => element.scrollIntoView({ block: "start" }));
  await expect(section).toHaveCSS("transform", "none");
  await expect(page.locator(".api-workflow-card")).not.toHaveCSS("padding-top", "0px");
});

test("homepage processing runs on entry, loops, and respects reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install();
  await page.goto(basePath);
  const graph = page.locator(".processing-graph");
  await expect(graph).toHaveAttribute("data-phase", "static");
  await graph.scrollIntoViewIfNeeded();
  await expect(graph).toHaveAttribute("data-phase", "0");
  await page.clock.runFor(1200);
  await expect(graph).toHaveAttribute("data-phase", "0");
  await page.clock.runFor(3600);
  await expect(graph).toHaveAttribute("data-phase", "3");
  await expect(graph.locator('[data-state="running"] h3')).toHaveText(["Thumbnail", "Metadata"]);
  await page.clock.runFor(2200);
  await expect(graph.locator('[data-state="running"] h3')).toHaveText(["Renditions"]);
  await page.clock.runFor(2300);
  await expect(graph.locator('[data-state="complete"]')).toHaveCount(6);
  await page.clock.runFor(3200);
  await expect(graph).toHaveAttribute("data-phase", "0");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(graph).toHaveAttribute("data-phase", "static");
  await expect(graph.getByRole("heading", { name: "Renditions", exact: true })).toBeVisible();
});

test("pipeline play/pause/replay preserves independent states and never calls an API", async ({
  page,
}) => {
  await page.clock.install();
  const unexpected: string[] = [];
  page.on("request", (req) => {
    if (!req.url().startsWith(home) || /\/v1\//.test(req.url()))
      unexpected.push(req.url());
  });
  await page.goto(basePath + "docs/guides/processing/");
  const pipeline = page.locator("#pipeline");
  const values = pipeline.locator(".pipeline-states strong");
  await pipeline
    .getByRole("button", { name: "Play simulation", exact: true })
    .click();
  await expect(values).toHaveText(["uploading", "not queued", "not queued"]);
  for (let step = 0; step < 3; step++) await page.clock.runFor(1200);
  await expect(values).toHaveText(["ready", "queued", "queued"]);
  await pipeline.getByRole("button", { name: "Pause simulation" }).click();
  await page.clock.fastForward(8000);
  await expect(values).toHaveText(["ready", "queued", "queued"]);
  await expect(pipeline.getByRole("status")).toContainText("paused");
  await pipeline.getByRole("button", { name: "Resume simulation" }).click();
  for (let step = 0; step < 3; step++) await page.clock.runFor(1200);
  await expect(values).toHaveText(["ready", "completed", "processing"]);
  for (let step = 0; step < 2; step++) await page.clock.runFor(1200);
  await expect(values).toHaveText(["ready", "completed", "completed"]);
  await expect(
    pipeline.getByRole("button", { name: "Replay simulation" }),
  ).toBeVisible();
  await expect(pipeline.getByRole("status")).toContainText(
    "Simulation complete",
  );
  await pipeline.getByRole("button", { name: "Replay simulation" }).click();
  await expect(values).toHaveText(["uploading", "not queued", "not queued"]);
  await pipeline.getByRole("button", { name: "Reset simulation" }).click();
  await expect(values).toHaveText(["ready", "independent", "independent"]);
  expect(unexpected).toEqual([]);
});

test("reduced motion offers the complete static flow and keyboard activation works", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(basePath + "docs/guides/processing/");
  const pipeline = page.locator("#pipeline");
  await expect(pipeline).toContainText("Reduced motion: static overview.");
  await expect(
    pipeline.getByRole("button", { name: "Play simulation" }),
  ).toHaveCount(0);
  await expect(
    pipeline.getByRole("heading", { name: "Extract metadata", exact: true }),
  ).toBeVisible();
  await expect(
    pipeline.getByRole("heading", { name: "Generate thumbnail", exact: true }),
  ).toBeVisible();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const play = pipeline.getByRole("button", { name: "Play simulation" });
  await play.focus();
  await page.keyboard.press("Enter");
  await expect(
    pipeline.getByRole("button", { name: "Pause simulation" }),
  ).toBeFocused();
  await page.keyboard.press("Space");
  await expect(
    pipeline.getByRole("button", { name: "Resume simulation" }),
  ).toBeFocused();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(pipeline).toContainText("Reduced motion: static overview.");
  await expect(pipeline.locator(".pipeline-states strong")).toHaveText([
    "ready",
    "independent",
    "independent",
  ]);
});

test("landing reflows, supports both themes and copies the selected SDK example", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(basePath);
  const demo = page.locator("#developer-experience");
  const javaScript = demo.getByRole("radio", { name: "JavaScript", exact: true });
  const typeScript = demo.getByRole("radio", { name: "TypeScript", exact: true });
  const python = demo.getByRole("radio", { name: "Python", exact: true });
  await expect(javaScript).toBeChecked();
  await expect(demo.locator(".integration-header")).toContainText("Node.js SDK");
  await javaScript.press("ArrowRight");
  await expect(typeScript).toBeChecked();
  await demo.getByRole("button", { name: "Copy code" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("const input: RegisterMediaInput");
  expect(copied).toContain('from "@lumen-media/node"');
  await typeScript.press("ArrowRight");
  await expect(python).toBeChecked();
  await expect(demo.locator(".integration-header")).toContainText("Python SDK");
  await expect(demo.locator(".source-note")).toContainText("PYTHONPATH=sdk/python/src");
  await expect(demo.getByRole("link", { name: "sdk/python on GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/Divy2095/Lumen/tree/main/sdk/python",
  );
  await expect(demo.getByRole("link", { name: "Open the Node.js quickstart" })).toHaveAttribute(
    "href",
    `${basePath}docs/getting-started/installation/`,
  );
  await demo.getByRole("button", { name: "Copy code" }).click();
  const copiedPython = await page.evaluate(() => navigator.clipboard.readText());
  expect(copiedPython).toContain("from lumen_media import LumenClient, RegisterMediaInput, ThumbnailTarget");
  expect(copiedPython).toContain("lumen.register_media");
  expect(copiedPython).toContain("lumen.upload_media");
  expect(copiedPython).toContain("lumen.wait_for_output");
  await python.press("Home");
  await expect(javaScript).toBeChecked();
  await python.click();
  await expect(python).toBeChecked();
  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  for (const theme of ["light", "dark"]) {
    await chooseTheme(page, theme);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  }
  await page.setViewportSize({ width: 320, height: 812 });
  await page.addStyleTag({ content: "html {font-size:200%}" });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("landing SDK snippet has no automated accessibility violations in all languages and themes", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(basePath);
  await page.setViewportSize({ width: 1440, height: 1000 });
  const demo = page.locator("#developer-experience");
  await demo.scrollIntoViewIfNeeded();
  await expect(demo).toBeVisible();
  for (const [label, ariaLabel] of [
    ["JavaScript", "javascript code"],
    ["TypeScript", "TypeScript code"],
    ["Python", "python code"],
  ] as const) {
    const radio = demo.getByRole("radio", { name: label, exact: true });
    if (!(await radio.isChecked())) await radio.click();
    await expect(radio).toBeChecked();
    await expect(demo.locator(`pre.shiki[aria-label="${ariaLabel}"]`)).toBeVisible();
    for (const theme of ["light", "dark"]) {
      await chooseTheme(page, theme);
      expect(
        (
          await new AxeBuilder({ page })
            .include("#developer-experience")
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze()
        ).violations,
        `${label} (${theme})`,
      ).toEqual([]);
    }
  }
});

test("landing has no automated accessibility violations on desktop/mobile in both themes", async ({
  page,
}) => {
  await page.goto(basePath);
  await page.getByRole("radio", { name: "TypeScript", exact: true }).click();
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const theme of ["light", "dark"]) {
      await chooseTheme(page, theme);
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze()
        ).violations,
      ).toEqual([]);
    }
  }
});
