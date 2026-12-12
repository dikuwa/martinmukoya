export function isFinanceHostingerStaging() {
  return process.env.HOSTINGER_FINANCE_STAGING === "true";
}

function configuredHost(value: string | undefined) {
  const host = value?.trim().toLowerCase() ?? "";
  return /^(?:[a-z0-9-]+\.)+hostingersite\.com$/.test(host) ? host : null;
}

function financeStagingHosts() {
  if (!isFinanceHostingerStaging()) return { martin: null, flextech: null };
  const martin = configuredHost(process.env.HOSTINGER_FINANCE_MARTIN_HOST);
  const flextech = configuredHost(process.env.HOSTINGER_FINANCE_FLEXTECH_HOST);
  return martin !== null && martin === flextech ? { martin: null, flextech: null } : { martin, flextech };
}

export function getFinanceStagingTrustedOrigins() {
  const { martin, flextech } = financeStagingHosts();
  return [martin, flextech].flatMap((host) => host ? [`https://${host}`] : []);
}

export function getFinanceStagingAuthConfig(baseURL: string | undefined, appURL: string | undefined) {
  if (!isFinanceHostingerStaging()) return null;
  const trustedOrigins = getFinanceStagingTrustedOrigins();
  if (!baseURL || baseURL !== appURL || !trustedOrigins.includes(baseURL)) {
    throw new Error("Finance Hostinger staging auth requires matching exact temporary HTTPS base and public app origins.");
  }
  return { baseURL, trustedOrigins };
}

export function resolveFinanceStagingSiteSlug(host: string | null) {
  const { martin, flextech } = financeStagingHosts();
  const requestHost = host?.trim().toLowerCase().replace(/:443$/, "");
  if (!requestHost) return null;
  if (requestHost === flextech) return "flextech-media";
  if (requestHost === martin) return "martin-mukoya";
  return null;
}
