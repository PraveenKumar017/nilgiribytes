import { join } from "node:path";
import { CONTACT_EMAIL } from "./site";

let envLoaded = false;

function loadSmtpEnv() {
  if (envLoaded) return;
  envLoaded = true;
  if (typeof process.loadEnvFile !== "function") return;
  try {
    process.loadEnvFile(join(process.cwd(), ".env.smtp"));
  } catch {
    /* .env.smtp is optional; deployed environments set SMTP_* vars directly */
  }
}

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

export function getSmtpConfig() {
  loadSmtpEnv();
  const host = clean(process.env.SMTP_HOST) || "smtp.gmail.com";
  const port = Number(clean(process.env.SMTP_PORT) || "465");
  const user = clean(process.env.SMTP_USER);
  const pass = clean(process.env.SMTP_PASS);
  const from =
    clean(process.env.SMTP_FROM) || clean(process.env.EMAIL_FROM) || user;
  const to =
    clean(process.env.EMAIL_TO) ||
    clean(process.env.WHOLESALE_ENQUIRY_EMAIL) ||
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
