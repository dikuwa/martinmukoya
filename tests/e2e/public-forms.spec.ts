import { expect, test } from "@playwright/test";

const sites = [
  { host: "martinmukoya.com", slug: "martin-mukoya" },
  { host: "flextech-media.com", slug: "flextech-media" },
] as const;

const enquiry = {
  name: "Synthetic Form Visitor",
  email: "public-form@example.invalid",
  message: "Please review this synthetic enquiry about a sample project.",
};

for (const { host, slug } of sites) {
  test.describe(host, () => {
    test.use({ extraHTTPHeaders: { "x-forwarded-host": host } });

    test.beforeEach(async ({ baseURL }) => {
      expect(new URL(baseURL!).hostname).toMatch(/^(localhost|127\.0\.0\.1)$/);
    });

    test("contact validates before sending a JSON POST for the current site", async ({ page }) => {
      const submissions: unknown[] = [];
      await page.route("**/api/contact-messages", async (route) => {
        expect(route.request().method()).toBe("POST");
        expect(new URL(route.request().url()).search).toBe("");
        submissions.push(route.request().postDataJSON());
        await route.fulfill({ status: 201, json: { id: "synthetic-contact" } });
      });

      await page.goto("/contact");
      const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Send Message" }) });
      const send = form.getByRole("button", { name: "Send Message" });
      await expect(send).toBeEnabled();
      await send.click();
      await expect(form.getByText("Enter your name.")).toBeVisible();
      expect(submissions).toEqual([]);

      await form.getByPlaceholder("Your full name").fill(enquiry.name);
      await form.getByPlaceholder("you@example.com").fill(enquiry.email);
      await form.getByPlaceholder("Tell me what you want to build, fix, or improve...").fill(enquiry.message);
      await send.click();
      await expect(page.getByText("Message received", { exact: true })).toBeVisible();
      expect(submissions).toMatchObject([{
        ...enquiry, siteSlug: slug, sourcePage: "/contact", website: "",
        message: `Preferred contact: Email\n\n${enquiry.message}`,
      }]);
    });

    test("project communication method uses the themed selector and submits the selected value", async ({ page }) => {
      const submissions: unknown[] = [];
      await page.route("**/api/leads", async (route) => {
        submissions.push(route.request().postDataJSON());
        await route.fulfill({ status: 201, json: { id: "synthetic-lead" } });
      });

      await page.goto("/start-project");
      const form = page.locator("form").filter({ has: page.getByRole("heading", { name: "Choose your services" }) });
      await form.getByRole("button", { name: /^Other\b/ }).click();
      await form.getByPlaceholder("Describe the custom work or integration you need...").fill("Synthetic communication selector test");
      await form.getByRole("button", { name: "Next", exact: true }).click();
      await page.getByRole("button", { name: "Next", exact: true }).click();

      const selector = page.getByRole("button", { name: "Preferred contact method" });
      await selector.click();
      await expect(page.getByRole("listbox", { name: "Preferred contact method" })).toBeVisible();
      await expect(page.getByRole("option", { name: "Email" })).toHaveAttribute("aria-selected", "true");
      await page.getByRole("option", { name: "WhatsApp" }).click();
      await expect(selector).toContainText("WhatsApp");

      await page.getByPlaceholder("Your Name").fill(enquiry.name);
      await page.getByPlaceholder("Your Email").fill(enquiry.email);
      await page.getByPlaceholder("Tell me more about the project...").fill(enquiry.message);
      await page.locator("label").filter({ hasText: "Schedule is flexible" }).click();
      await page.getByRole("button", { name: "Submit Request" }).click();
      await expect(page.getByText("Request received", { exact: true })).toBeVisible();
      expect(submissions).toMatchObject([{ preferredContact: "WHATSAPP", siteSlug: slug }]);
    });

    test("mobile navigation keeps active labels visible and switches themes", async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      const failedImages: string[] = [];
      page.on("response", (response) => {
        if (response.request().resourceType() === "image" && response.status() >= 400) {
          failedImages.push(`${response.status()} ${response.url()}`);
        }
      });
      await page.goto("/");
      await page.waitForLoadState("load");
      expect(failedImages).toEqual([]);

      const mobileNav = page.locator(".public-mobile-nav");
      await expect(mobileNav).toBeVisible();
      await expect(mobileNav.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
      await expect(mobileNav.getByRole("link", { name: "Home" })).toContainText("Home");
      await expect(mobileNav.getByRole("link", { name: "Start" })).toContainText("Start");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(380);

      const navMetrics = await mobileNav.evaluate((element) => {
        const parseColor = (value: string) => {
          const match = value.match(/rgba?\(([^)]+)\)/);
          if (!match) return null;
          const channels = match[1].split(",").map(Number);
          return { r: channels[0], g: channels[1], b: channels[2], a: channels[3] ?? 1 };
        };
        const luminance = (color: { r: number; g: number; b: number }) =>
          [color.r, color.g, color.b].map((channel) => channel / 255).map((channel) =>
            channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
          ).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
        const style = getComputedStyle(element);
        const link = element.querySelector("a");
        const linkStyle = link ? getComputedStyle(link) : null;
        const foreground = linkStyle && parseColor(linkStyle.color);
        const background = linkStyle && parseColor(linkStyle.backgroundColor);
        const surface = parseColor(style.backgroundColor);
        const blendedBackground = background && surface
          ? {
              r: background.r * background.a + surface.r * (1 - background.a),
              g: background.g * background.a + surface.g * (1 - background.a),
              b: background.b * background.a + surface.b * (1 - background.a),
            }
          : null;
        const contrastRatio = foreground && blendedBackground
          ? (Math.max(luminance(foreground), luminance(blendedBackground)) + 0.05) /
            (Math.min(luminance(foreground), luminance(blendedBackground)) + 0.05)
          : 0;
        return {
          paddingTop: style.paddingTop,
          paddingBottom: style.paddingBottom,
          activeBackground: linkStyle?.backgroundColor,
          activeColor: linkStyle?.color,
          contrastRatio,
        };
      });
      expect(navMetrics.paddingTop).toBe(navMetrics.paddingBottom);
      expect(navMetrics.activeBackground).not.toBe("rgba(0, 0, 0, 0)");
      expect(navMetrics.activeColor).not.toBe(navMetrics.activeBackground);
      expect(navMetrics.contrastRatio).toBeGreaterThanOrEqual(3);

      const whatsapp = page.getByRole("link", { name: "Chat on WhatsApp" });
      await expect(whatsapp).toBeVisible();
      await expect(whatsapp.locator("svg")).toBeVisible();

      const cookieAccept = page.getByRole("button", { name: "Accept", exact: true });
      if (await cookieAccept.isVisible()) await cookieAccept.click();

      const chatbot = page.getByRole("button", { name: "Open chat" });
      await chatbot.click();
      const chatClose = page.getByRole("button", { name: "Close chat" }).first();
      await expect(chatClose).toBeVisible();
      await chatClose.click();
      await expect(chatbot).toBeVisible();

      const toggle = page.getByRole("button", { name: "Toggle theme" });
      await toggle.click();
      await expect(page.locator("html")).toHaveClass(/dark/);
      await expect(toggle.locator(".theme-icon-sun")).toBeVisible();
      await toggle.click();
      await expect(page.locator("html")).toHaveClass(/light/);
      await expect(toggle.locator(".theme-icon-moon")).toBeVisible();
    });

    test("selected public choices retain readable contrast", async ({ page }) => {
      await page.goto("/start-project");
      const form = page.locator("form").filter({ has: page.getByRole("heading", { name: "Choose your services" }) });
      await expect(form).toBeVisible();
      const service = form.getByRole("button", { name: /^Web Applications/ });
      await expect(service).toBeVisible();
      await service.click();
      const contrastRatio = await service.evaluate((element) => {
        const parse = (value: string) => {
          const match = value.match(/rgba?\(([^)]+)\)/);
          if (!match) return null;
          const values = match[1].split(",").map(Number);
          return { r: values[0], g: values[1], b: values[2], a: values[3] ?? 1 };
        };
        const luminance = (color: { r: number; g: number; b: number }) =>
          [color.r, color.g, color.b].map((channel) => channel / 255).map((channel) =>
            channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
          ).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
        const style = getComputedStyle(element);
        const foreground = parse(style.color);
        const background = parse(style.backgroundColor);
        if (!foreground || !background) return 0;
        const ratio = (Math.max(luminance(foreground), luminance(background)) + 0.05) /
          (Math.min(luminance(foreground), luminance(background)) + 0.05);
        return ratio;
      });
      expect(contrastRatio).toBeGreaterThanOrEqual(3);
    });

    test("project images resolve to successful responses", async ({ page }) => {
      const failedImages: string[] = [];
      page.on("response", (response) => {
        if (response.request().resourceType() === "image" && response.status() >= 400) {
          failedImages.push(`${response.status()} ${response.url()}`);
        }
      });
      await page.goto("/projects");
      await page.waitForLoadState("load");
      expect(failedImages).toEqual([]);
    });

    test("project requires a timeline, sends a site-specific POST, and restarts at step one", async ({ page }) => {
      const submissions: unknown[] = [];
      await page.route("**/api/leads", async (route) => {
        expect(route.request().method()).toBe("POST");
        expect(new URL(route.request().url()).search).toBe("");
        submissions.push(route.request().postDataJSON());
        await route.fulfill({ status: 201, json: { id: "synthetic-lead" } });
      });

      await page.goto("/start-project");
      const form = page.locator("form").filter({ has: page.getByRole("heading", { name: "Choose your services" }) });
      await form.getByRole("button", { name: /^Other\b/ }).click();
      await form.getByPlaceholder("Describe the custom work or integration you need...").fill("Synthetic integration");
      await form.getByRole("button", { name: "Next", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Select a budget range" })).toBeVisible();
      await page.getByRole("button", { name: "Next", exact: true }).click();

      await page.getByPlaceholder("Your Name").fill(enquiry.name);
      await page.getByPlaceholder("Your Email").fill(enquiry.email);
      await page.getByPlaceholder("Tell me more about the project...").fill(enquiry.message);
      const submit = page.getByRole("button", { name: "Submit Request" });
      await expect(submit).toBeEnabled();
      await submit.click();
      await expect(page.getByText("Choose a timeline or mark the timeline as flexible.")).toBeVisible();
      expect(submissions).toEqual([]);

      await page.locator("label").filter({ hasText: "Schedule is flexible" }).click();
      await expect(page.getByRole("checkbox", { name: "Schedule is flexible" })).toBeChecked();
      await submit.click();
      await expect(page.getByText("Request received", { exact: true })).toBeVisible();
      expect(submissions).toMatchObject([{
        name: enquiry.name, email: enquiry.email, siteSlug: slug, source: "start-project",
        website: "", projectGoal: "Project services requested: Other: Synthetic integration.",
        message: expect.stringContaining(enquiry.message),
      }]);
      await page.getByRole("button", { name: "Start another request" }).click();
      await expect(form.getByRole("heading", { name: "Choose your services" })).toBeVisible();
      await expect(form.getByRole("button", { name: /^Other\b/ })).toHaveAttribute("aria-pressed", "false");
    });

    test.describe("without JavaScript", () => {
      test.use({ javaScriptEnabled: false });

      test("public forms retain a POST-only fallback without JavaScript", async ({ page }) => {
        await page.goto("/contact");
        const contactForm = page.locator("form").first();
        await expect(contactForm).toHaveAttribute("method", "post");
        await expect(contactForm).not.toHaveAttribute("method", "get");

        await page.goto("/start-project");
        const wizard = page.locator("form").first();
        await expect(wizard).toHaveAttribute("method", "post");
        await expect(wizard).not.toHaveAttribute("method", "get");
      });
    });
  });
}
