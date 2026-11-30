import { CONTACT_EMAIL } from "./site";

const DEFAULT_FROM = "Nilgiribytes <onboarding@resend.dev>";

function clean(value?: string | null): string | undefined {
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
