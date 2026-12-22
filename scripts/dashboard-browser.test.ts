import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { build } from "vite";
import tailwindcss from "@tailwindcss/vite";
import type { DashboardKey, DashboardProject } from "../app/dashboard/api.ts";

const site = "http://127.0.0.1:4173";
const api = "http://127.0.0.1:3000";
const firstId = "01900000-0000-7000-8000-000000000001";
const secondId = "01900000-0000-7000-8000-000000000002";
const keyId = "01900000-0000-7000-8000-000000000003";
const secret = "lumen_test_fixture_only";

test("dashboard switches projects, reveals a credential once, and recovers by reading after an uncertain write", async () => {
  const result = await build({
    configFile: false, logLevel: "silent",
    define: {
      "import.meta.env.VITE_LUMEN_API_BASE_URL": JSON.stringify(api),
      "import.meta.env.VITE_CLERK_PUBLISHABLE_KEY": '"pk_test_dashboard-offline"',
      "process.env.NODE_ENV": '"production"',
    },
    plugins: [tailwindcss(), {
      name: "dashboard-offline-clerk",
      enforce: "pre",
      resolveId: id => id === "@clerk/react" ? "\0dashboard-clerk" : undefined,
      load: id => id === "\0dashboard-clerk" ? `
        import React from 'react';
        let signedIn = !location.pathname.endsWith('/sign-in/') && !location.pathname.endsWith('/sign-up/');
        let signedOutUrl;
        export const ClerkProvider = ({ children, afterSignOutUrl }) => { signedOutUrl = afterSignOutUrl; return children; };
        export const UserButton = () => React.createElement("button", {
          onClick: () => location.assign(signedOutUrl)
        }, "Sign out");
        export const useAuth = () => ({ isLoaded: true, isSignedIn: signedIn, userId: 'test-owner',
          sessionId: 'test-session', getToken: async () => 'test-dashboard-clerk-token' });
        export const SignIn = (props) => React.createElement("form", { "data-return": props.forceRedirectUrl, "data-sign-up": props.signUpUrl }, React.createElement("input", { "aria-label": "Email address" }));
        export const SignUp = SignIn;
        export const useClerk = () => ({
          redirectToSignIn: async options => { document.body.dataset.redirect = options.signInForceRedirectUrl; },
        });
      ` : undefined,
    }],
    build: {
      write: false, lib: { entry: "scripts/fixtures/dashboard-harness.tsx", formats: ["es"] },
      rolldownOptions: { output: { codeSplitting: false } },
    },
  });
  const bundle = Array.isArray(result) ? result[0] : result;
  assert.ok("output" in bundle);
  const script = bundle.output.find(item => item.type === "chunk" && item.isEntry);
  const styles = bundle.output.find(item => item.type === "asset" && item.fileName.endsWith(".css"));
  assert.ok(script && script.type === "chunk" && styles && styles.type === "asset");

  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    const projects: DashboardProject[] = [{ id: firstId, name: "Studio", status: "active" }];
    const metadata: DashboardKey = {
      id: keyId, projectId: secondId, name: "App server", keyPrefix: "lumen_test",
      createdAt: "2026-12-21T10:00:00Z", expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
      revokedAt: null, status: "active",
    };
    const records: DashboardKey[] = [];
    const calls: { path: string; method: string }[] = [];
    const cors = {
      "access-control-allow-origin": site, "access-control-allow-methods": "GET,POST,PATCH",
      "access-control-allow-headers": "authorization,content-type",
    };
    await page.route(`${site}/**`, async route => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/test.js") await route.fulfill({ contentType: "text/javascript", body: script.code });
      else if (path === "/test.css") await route.fulfill({ contentType: "text/css", body: String(styles.source) });
      else await route.fulfill({ contentType: "text/html", body: '<!doctype html><html lang="en" data-theme="dark"><link rel="stylesheet" href="/test.css"><div id="root"></div><script type="module" src="/test.js"></script></html>' });
    });
    await page.route(`${api}/**`, async route => {
      const request = route.request();
      const method = request.method();
      if (method === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      assert.equal(request.headers().authorization, "Bearer test-dashboard-clerk-token");
      const path = new URL(request.url()).pathname;
      calls.push({ path, method });
      const finish = (json: unknown, status = 200) => route.fulfill({ headers: cors, json, status });
      if (path.endsWith("/projects")) {
        if (method === "GET") return finish({ projects });
        const created: DashboardProject = { id: secondId, name: request.postDataJSON().name, status: "active" };
        projects.push(created);
        return finish(created, 201);
      }
      if (path.endsWith("/revoke")) {
        records[0] = { ...metadata, revokedAt: "2026-12-21T11:00:00Z", status: "revoked" };
        return finish(records[0]);
      }
      if (path.endsWith(`/${secondId}/keys`)) {
        if (method === "GET") return finish({ keys: records });
        if (records.length) return finish({ error: "outcome_unknown" }, 503);
        records.push(metadata);
        return finish({ ...metadata, secret }, 201);
      }
      return finish({ keys: [] });
    });

    await page.goto(`${site}/lumen-web/dashboard/`);
    await expect(page.getByRole("heading", { name: "Studio" })).toBeVisible();
    await page.getByRole("button", { name: "Create project" }).click();
    let dialog = page.getByRole("dialog");
    await dialog.getByLabel("Project name").fill("Delivery");
    await dialog.getByRole("button", { name: "Create project" }).click();
    await expect(page.getByRole("heading", { name: "Delivery" })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`project=${secondId}$`));
    await expect(page.getByRole("link", { name: "Open playground" })).toHaveCount(0);
    await page.getByRole("button", { name: "Hide projects" }).click();
    await expect(page.getByRole("complementary", { name: "Projects" })).toBeHidden();
    await page.getByRole("button", { name: "Show projects" }).click();
    await expect(page.getByRole("complementary", { name: "Projects" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Delivery" })).toBeVisible();

    await page.getByRole("button", { name: "Create key" }).click();
    await dialog.getByLabel("Key name").fill("App server");
    await dialog.getByRole("button", { name: "Create key" }).click();
    await expect(dialog.getByRole("heading", { name: "Save your API key" })).toBeVisible();
    await expect(dialog.getByText(secret, { exact: false })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Reveal API key" }).press("Enter");
    await expect(dialog.getByText(`API key: ${secret}`, { exact: true })).toHaveCount(1);
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(page.getByText(secret, { exact: false })).toHaveCount(0);
    await expect(page.getByRole("table", { name: "Project API keys" })).toBeVisible();
    const details = page.getByRole("complementary", { name: "Project details" });
    await expect(details.getByText(secondId)).toBeVisible();
    await expect(details.getByText(api)).toBeVisible();
    await page.getByRole("radio", { name: "Expiring soon" }).click();
    await expect(page.getByRole("table").getByText("App server")).toBeVisible();
    await page.getByRole("searchbox", { name: "Search API keys" }).fill("missing key");
    await expect(page.getByRole("heading", { name: "No matching keys" })).toBeVisible();
    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(page.getByRole("table").getByText("App server")).toBeVisible();
    assert.ok(!(await page.evaluate(() => JSON.stringify(localStorage))).includes(secret));
    for (const theme of ["dark", "light"]) {
      await page.locator("html").evaluate((element, value) => element.setAttribute("data-theme", value), theme);
      const accessibility = await new AxeBuilder({ page }).include("#main")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      assert.deepEqual(accessibility.violations.map(({ id, nodes }) => ({
        id, targets: nodes.map(node => node.target),
      })), [], `Dashboard accessibility in ${theme} mode`);
    }

    await page.getByRole("button", { name: "Create key" }).click();
    await dialog.getByLabel("Key name").fill("Check connection");
    const from = calls.length;
    await dialog.getByRole("button", { name: "Create key" }).click();
    await expect(page.getByRole("alert")).toContainText("could not confirm");
    await expect(dialog).toHaveCount(0);
    assert.deepEqual(calls.slice(from).map(call => call.method), ["POST", "GET"]);

    await page.getByRole("button", { name: "Revoke key App server" }).click();
    const hold = dialog.getByRole("button", { name: "Hold to revoke key" });
    await hold.click();
    await expect(dialog).toBeVisible();
    assert.equal(calls.some(call => call.path.endsWith("/revoke")), false);
    await hold.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "App server was revoked" })).toBeVisible();
    await page.getByRole("radio", { name: "All keys" }).click();
    await expect(page.getByRole("table").getByText("revoked", { exact: true })).toBeVisible();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

    const next = encodeURIComponent(`/dashboard/?project=${secondId}`);
    await page.goto(`${site}/lumen-web/sign-in/?next=${next}`);
    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(page.locator("form")).toHaveAttribute("data-return", `/lumen-web/dashboard/?project=${secondId}`);
    await expect(page.locator("form")).toHaveAttribute("data-sign-up", /sign-up/);
    await expect(page).toHaveURL(/sign-in/);
    await expect(page.locator(".auth-illustration canvas")).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1120, height: 800 });
    await expect(page.locator(".auth-illustration canvas")).toBeVisible();
    await page.goto(`${site}/lumen-web/dashboard/?project=${secondId}`);
    const panel = page.locator(".workspace-glow");
    await expect(panel.getByRole("heading", { name: "API keys" })).toBeVisible();
    await panel.hover({ position: { x: 4, y: 75 } });
    await expect(panel.locator("[data-border-highlight]")).not.toHaveCSS("opacity", "0");
    await page.getByRole("radio", { name: "Settings" }).click();
    await expect(panel.getByRole("heading", { name: "Project settings" })).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(`${site}/lumen-web/sign-in/`);
    await expect(page.getByLabel("Email address")).toBeVisible();
  } finally {
    await browser.close();
  }
});
