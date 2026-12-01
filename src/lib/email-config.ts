import { CONTACT_EMAIL } from "./site";

const DEFAULT_FROM = "Nilgiribytes <onboarding@resend.dev>";

export function clean(value?: string | null): string | undefined {
  if (!value) return undefined;
  let result = value.trim();
  if (
    (result.startsWith('"') && result.endsWith('"')) ||
    (result.startsWith("'") && result.endsWith("'"))
  ) {
    result = result.slice(1, -1).trim();
  }
  return result || undefined;
}

/**
 * Single email configuration shared by every outbound email
 * (order confirmations and wholesale enquiries).
 *
 * One API key, one sender address and one inbox for all purposes.
 * Falls back to the older WHOLESALE_* names so existing deployments keep working.
 */
export function getEmailConfig() {
  return {
    apiKey: clean(process.env.RESEND_API_KEY),
    from:
      clean(process.env.EMAIL_FROM) ||
      clean(process.env.WHOLESALE_FROM_EMAIL) ||
      DEFAULT_FROM,
    to:
      clean(process.env.EMAIL_TO) ||
      clean(process.env.WHOLESALE_ENQUIRY_EMAIL) ||
      CONTACT_EMAIL,
  };
}

export function getWholesaleSmtpConfig() {
  const host = clean(process.env.SMTP_HOST) || "smtp.hostinger.com";
  const port = Number(clean(process.env.SMTP_PORT) || "465");
  const user = clean(process.env.SMTP_USER);
  const pass = clean(process.env.SMTP_PASS);
  const from =
    clean(process.env.SMTP_FROM) ||
    clean(process.env.WHOLESALE_FROM_EMAIL) ||
    user;
  const to =
    clean(process.env.WHOLESALE_ENQUIRY_EMAIL) ||
    clean(process.env.EMAIL_TO) ||
    CONTACT_EMAIL;

  return {
    host,
    port,
    secure: port === 465,
    user,
    pass,
    from,
    to,
    configured: Boolean(user && pass && from),
  };
}
