import { strict as assert } from "node:assert";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import nextConfig from "../next.config";
import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { proxy, config as stagingProxyConfig } from "../src/proxy";
import { getFinanceStagingAuthConfig, getFinanceStagingTrustedOrigins, resolveFinanceStagingSiteSlug } from "../src/lib/hostinger-finance-staging";
import { assertFinanceHostingerDatabaseIsolation } from "../src/lib/database-isolation";

const stage = "HOSTINGER_FINANCE_STAGING";
const martin = "HOSTINGER_FINANCE_MARTIN_HOST";
const flextech = "HOSTINGER_FINANCE_FLEXTECH_HOST";
const martinHost = "noted-mediumturquoise-chough-21.hostingersite.com";
const flexHost = "synthetic-flextech-fixture.hostingersite.com";

function withStage(values: Record<string, string | undefined>, run: () => Promise<void> | void) {
  const prior = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  const apply = (entries: Record<string, string | undefined>) => {
    for (const [key, value] of Object.entries(entries)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
  apply(values);
  return Promise.resolve().then(run).finally(() => apply(prior));
}

test("noindex is on all routes only for the explicit Finance staging deployment", async () => {
  await withStage({ [stage]: undefined }, async () => {
    const headers = (await nextConfig.headers?.()) as { headers: { key: string; value: string }[] }[];
    assert.equal(headers.flatMap((route) => route.headers).some((header) => header.key === "X-Robots-Tag"), false);
  });
  await withStage({ [stage]: "true" }, async () => {
    const headers = (await nextConfig.headers?.()) as { source: string; headers: { key: string; value: string }[] }[];
    const wildcard = headers.find((rule) => rule.source === "/:path*");
    assert.equal(wildcard?.headers.find((header) => header.key === "X-Robots-Tag")?.value, "noindex, nofollow");
  });
});

test("staging host override requires exact, distinct Hostinger temporary hosts", async () => {
  const vars = { [martin]: martinHost, [flextech]: flexHost };
  await withStage({ ...vars, [stage]: undefined }, () => assert.equal(resolveFinanceStagingSiteSlug(flexHost), null));
  await withStage({ ...vars, [stage]: "true" }, () => {
    assert.equal(resolveFinanceStagingSiteSlug(martinHost), "martin-mukoya");
    assert.equal(resolveFinanceStagingSiteSlug(flexHost.toUpperCase() + ":443"), "flextech-media");
    assert.equal(resolveFinanceStagingSiteSlug("other.hostingersite.com"), null);
    assert.equal(resolveFinanceStagingSiteSlug("flextech-media.com"), null);
  });
  await withStage({ ...vars, [stage]: "true", [flextech]: martinHost }, () => {
    assert.equal(resolveFinanceStagingSiteSlug(martinHost), null);
  });
  await withStage({ ...vars, [stage]: "true", [flextech]: "flextech-media.com" }, () => {
    assert.equal(resolveFinanceStagingSiteSlug("flextech-media.com"), null);
  });
});

test("trusted staging origins are exact HTTPS hosts and absent until opted in", async () => {
  await withStage({ [stage]: undefined, [martin]: martinHost, [flextech]: flexHost }, () =>
    assert.deepEqual(getFinanceStagingTrustedOrigins(), []));
  await withStage({ [stage]: "true", [martin]: martinHost }, () =>
    assert.deepEqual(getFinanceStagingTrustedOrigins(), [`https://${martinHost}`]));
  await withStage({ [stage]: "true", [martin]: martinHost, [flextech]: flexHost }, () =>
    assert.deepEqual(getFinanceStagingTrustedOrigins(), [`https://${martinHost}`, `https://${flexHost}`]));
});

test("staging DB requires explicit exact Neon hostname, database and TLS", () => {
  const expectedHost = "ep-finance-fixture.eu-central-1.neon.tech";
  const expectedDatabase = "neondb";
  const input = {
    staging: true, expectedHost, expectedDatabase,
    databaseUrl: `postgresql://synthetic:synthetic@${expectedHost}/neondb?sslmode=require`
  };
  assert.doesNotThrow(() => assertFinanceHostingerDatabaseIsolation(input));
  assert.doesNotThrow(() => assertFinanceHostingerDatabaseIsolation({ staging: false }));
  assert.throws(() => assertFinanceHostingerDatabaseIsolation({ ...input, expectedHost: undefined }));
  assert.throws(() => assertFinanceHostingerDatabaseIsolation({ ...input, expectedDatabase: "other" }));
  assert.throws(() => assertFinanceHostingerDatabaseIsolation({ ...input, databaseUrl: input.databaseUrl.replace("sslmode=require", "sslmode=disable") }));
  assert.throws(() => assertFinanceHostingerDatabaseIsolation({ ...input, databaseUrl: "postgresql://example.supabase.co/neondb?sslmode=require" }));
});

test("only the exact Hostinger staging branch disables Vercel Git deploys", () => {
  const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.equal(config.installCommand, "pnpm install --frozen-lockfile");
  assert.equal(config.buildCommand, "pnpm build");
  assert.deepEqual(config.git.deploymentEnabled, { "staging/hostinger-finance-dual-host": false });
  for (const branch of ["main", "fix/public-booking-contact-select", "staging/other"]) {
    assert.equal(config.git.deploymentEnabled[branch] ?? true, true);
  }
});

test("mounted staging proxy matcher covers page, metadata and API routes", () => {
  for (const url of ["/", "/robots.txt", "/sitemap.xml", "/admin", "/api/auth/get-session", "/api/admin/documents/probe/pdf", "/api/admin/business-documents/probe/pdf"]) {
    assert.equal(unstable_doesMiddlewareMatch({ config: stagingProxyConfig, nextConfig: {}, url }), true, url);
  }
  assert.equal(unstable_doesMiddlewareMatch({ config: stagingProxyConfig, nextConfig: {}, url: "/_next/static/app.js" }), false);
});

test("staging proxy rejects unknown and unconfigured API hosts, and is inert in production", async () => {
  const api = (host: string) => new NextRequest(`https://${host}/api/auth/get-session`, { headers: { host } });
  await withStage({ [stage]: "true", [martin]: martinHost, [flextech]: undefined }, async () => {
    const missing = await proxy(api(flexHost));
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get("X-Robots-Tag"), "noindex, nofollow");
    assert.equal(missing.headers.get("Cache-Control"), "private, no-store");
    assert.equal((await proxy(api(martinHost))).headers.get("x-middleware-next"), "1");
  });
  await withStage({ [stage]: "true", [martin]: martinHost, [flextech]: flexHost }, async () => {
    assert.equal((await proxy(api(flexHost))).headers.get("x-middleware-next"), "1");
    assert.equal((await proxy(api("unmapped.hostingersite.com"))).status, 404);
  });
  await withStage({ [stage]: undefined }, async () => {
    assert.equal((await proxy(api("unmapped.hostingersite.com"))).headers.get("x-middleware-next"), "1");
  });
});

test("staging auth cannot use production or mismatched runtime origins", async () => {
  const martinURL = `https://${martinHost}`;
  const flexURL = `https://${flexHost}`;
  await withStage({ [stage]: undefined }, () =>
    assert.equal(getFinanceStagingAuthConfig("https://martinmukoya.com", undefined), null));
  await withStage({ [stage]: "true", [martin]: martinHost, [flextech]: flexHost }, () => {
    assert.deepEqual(getFinanceStagingAuthConfig(martinURL, martinURL), { baseURL: martinURL, trustedOrigins: [martinURL, flexURL] });
    assert.deepEqual(getFinanceStagingAuthConfig(flexURL, flexURL), { baseURL: flexURL, trustedOrigins: [martinURL, flexURL] });
    assert.throws(() => getFinanceStagingAuthConfig(martinURL, flexURL));
    assert.throws(() => getFinanceStagingAuthConfig("https://martinmukoya.com", "https://martinmukoya.com"));
    assert.throws(() => getFinanceStagingAuthConfig("http://" + martinHost, "http://" + martinHost));
  });
});
