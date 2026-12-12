/**
 * Fail closed on Vercel previews until an independently verified staging
 * PostgreSQL URL is configured. The Vercel project historically scoped the
 * production DATABASE_URL to both Production and Preview.
 *
 * The preview opt-in alone is not proof of isolation: reject the known
 * production Supabase project even if the flag was accidentally enabled.
 */
const PRODUCTION_SUPABASE_PROJECT = "ujuxpamgzerbksmqbxqj";

export function assertPreviewDatabaseIsolation(input: {
  vercelEnv?: string;
  databaseUrl?: string;
  isolationConfirmed?: string;
}): void {
  if (input.vercelEnv !== "preview") return;

  if (input.isolationConfirmed !== "true") {
    throw new Error("Preview database access is disabled until isolated staging is configured.");
  }

  let parsed: URL;
  try {
    parsed = new URL(input.databaseUrl ?? "");
  } catch {
    throw new Error("Preview database connection URL is not configured.");
  }

  if (!["postgres:", "postgresql:"].includes(parsed.protocol)) {
    throw new Error("Preview database must use PostgreSQL.");
  }

  const connectionIdentity = [parsed.username, parsed.hostname, parsed.pathname].join("/");
  if (connectionIdentity.includes(PRODUCTION_SUPABASE_PROJECT)) {
    throw new Error("Preview database cannot use the production Supabase project.");
  }
}

export function assertFinanceHostingerDatabaseIsolation(input: {
  staging: boolean;
  databaseUrl?: string;
  expectedHost?: string;
  expectedDatabase?: string;
}) {
  if (!input.staging) return;
  const host = input.expectedHost?.trim().toLowerCase() ?? "";
  const database = input.expectedDatabase?.trim() ?? "";
  if (!/^ep-[a-z0-9-]+\.[a-z0-9.-]+\.neon\.tech$/.test(host) || !/^[a-zA-Z0-9_]+$/.test(database)) {
    throw new Error("Finance Hostinger staging requires an explicit Neon hostname and database.");
  }
  let url: URL;
  try {
    url = new URL(input.databaseUrl ?? "");
  } catch {
    throw new Error("Finance Hostinger staging database URL is missing or invalid.");
  }
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      url.hostname.toLowerCase() !== host || url.pathname !== `/${database}` ||
      !["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") ?? "")) {
    throw new Error("Finance Hostinger staging database does not match its verified Neon TLS target.");
  }
}
