import nodemailer from "nodemailer";
import { formatINR } from "./format";
import type { PricedOrderLine } from "./order-pricing";
import { absoluteUrl, PHONE_DISPLAY } from "./site";
import { getSmtpConfig } from "./email-config";

export type OrderConfirmationEmail = {
  customerName: string;
  customerEmail?: string | null;
  customerPhone: string;
  address?: string | null;
  orderNumber: string;
  paymentId: string;
  razorpayOrderId: string;
  paymentMethod?: "ONLINE" | "COD";
  lines: PricedOrderLine[];
  subtotalPaise: number;
  totalPaise?: number;
  discountPaise?: number;
  shippingPaise?: number;
  shippingDiscountPaise?: number;
  codFeePaise?: number;
  paidAt?: Date;
};

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] ?? character
  );
}

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function buildHtml(
  data: OrderConfirmationEmail,
  orderUrl: string,
  trackUrl: string
): string {
  const paidAt = data.paidAt ?? new Date();
  const isCod = data.paymentMethod === "COD";
  const totalPaise = data.totalPaise ?? data.subtotalPaise;
  const shippingPaise = data.shippingPaise ?? 0;
  const discountPaise = data.discountPaise ?? 0;
  const shippingDiscountPaise = data.shippingDiscountPaise ?? 0;
  const codFeePaise = data.codFeePaise ?? 0;
  const shippingBasePaise = shippingPaise + shippingDiscountPaise;
  const itemRows = data.lines
    .map((line) => {
      const size = line.sizeLabel
        ? `<span style="display:block;color:#6e6258;font-size:12px;margin-top:2px;">${escapeHtml(
            line.sizeLabel
          )}</span>`
        : "";
      return `
        <tr>
          <td style="padding:12px 14px;border-bottom:1px solid #efe3cd;color:#35170f;font-size:14px;vertical-align:top;">
            ${escapeHtml(line.name)}${size}
          </td>
          <td style="padding:12px 14px;border-bottom:1px solid #efe3cd;color:#35170f;font-size:14px;text-align:center;vertical-align:top;white-space:nowrap;">
            ${line.quantity}
          </td>
          <td style="padding:12px 14px;border-bottom:1px solid #efe3cd;color:#6e6258;font-size:14px;text-align:right;vertical-align:top;white-space:nowrap;">
            ${escapeHtml(formatINR(line.unitPricePaise))}
          </td>
          <td style="padding:12px 14px;border-bottom:1px solid #efe3cd;color:#35170f;font-size:14px;text-align:right;vertical-align:top;white-space:nowrap;">
            ${escapeHtml(formatINR(line.lineTotalPaise))}
          </td>
        </tr>`;
    })
    .join("");

  const detailRow = (label: string, value: string) => `
    <tr>
      <td style="padding:8px 14px;color:#6e6258;font-size:13px;width:36%;vertical-align:top;">${escapeHtml(
        label
      )}</td>
      <td style="padding:8px 14px;color:#35170f;font-size:14px;vertical-align:top;">${escapeHtml(
        value
      )}</td>
    </tr>`;

  const detailRows = [
    detailRow("Order ID", data.orderNumber),
    isCod ? "" : detailRow("Razorpay order ID", data.razorpayOrderId),
    detailRow(isCod ? "Order reference" : "Payment ID", data.paymentId),
    detailRow("Order date", formatDateTime(paidAt)),
    detailRow("Payment status", isCod ? "Pay on delivery" : "Paid"),
    data.address ? detailRow("Delivery address", data.address) : "",
    detailRow("Name", data.customerName),
    detailRow("Phone", data.customerPhone),
    data.customerEmail ? detailRow("Email", data.customerEmail) : "",
  ].join("");

  return `
  <div style="margin:0;padding:24px;background:#fbf7ef;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e4d7c1;border-radius:14px;overflow:hidden;">
      <div style="padding:22px 26px;background:#35170f;color:#f2e4c5;">
        <p style="margin:0 0 6px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#c79a42;">Nilgiribytes</p>
        <h1 style="margin:0;font-size:22px;line-height:1.3;color:#f2e4c5;">Order confirmed</h1>
      </div>
      <div style="padding:22px 26px 8px;">
        <p style="margin:0;color:#35170f;font-size:15px;line-height:1.6;">
          Hi ${escapeHtml(data.customerName)}, thank you for your order. ${
            isCod
              ? "Your order is confirmed and will be paid on delivery."
              : "Your payment was successful and we are preparing your items fresh."
          }
        </p>
      </div>
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;">
        ${detailRows}
      </table>
      <div style="padding:20px 26px 4px;">
        <h2 style="margin:0 0 10px;color:#35170f;font-size:16px;">Items ordered</h2>
        <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;">
          <thead>
            <tr>
              <th align="left" style="padding:10px 14px;background:#fbf7ef;border-bottom:1px solid #e4d7c1;color:#6e6258;font-size:12px;text-transform:uppercase;letter-spacing:0.04em;">Item</th>
              <th align="center" style="padding:10px 14px;background:#fbf7ef;border-bottom:1px solid #e4d7c1;color:#6e6258;font-size:12px;text-transform:uppercase;letter-spacing:0.04em;">Qty</th>
              <th align="right" style="padding:10px 14px;background:#fbf7ef;border-bottom:1px solid #e4d7c1;color:#6e6258;font-size:12px;text-transform:uppercase;letter-spacing:0.04em;">Price</th>
              <th align="right" style="padding:10px 14px;background:#fbf7ef;border-bottom:1px solid #e4d7c1;color:#6e6258;font-size:12px;text-transform:uppercase;letter-spacing:0.04em;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemRows}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3" align="right" style="padding:8px 14px;color:#6e6258;font-size:13px;">Items subtotal</td>
              <td align="right" style="padding:8px 14px;color:#35170f;font-size:14px;white-space:nowrap;">${escapeHtml(
                formatINR(data.subtotalPaise)
              )}</td>
            </tr>
            ${
              discountPaise > 0
                ? `<tr>
                    <td colspan="3" align="right" style="padding:8px 14px;color:#6e6258;font-size:13px;">Coupon discount</td>
                    <td align="right" style="padding:8px 14px;color:#35170f;font-size:14px;white-space:nowrap;">-${escapeHtml(
                      formatINR(discountPaise)
                    )}</td>
                  </tr>`
                : ""
            }
            <tr>
              <td colspan="3" align="right" style="padding:8px 14px;color:#6e6258;font-size:13px;">Shipping</td>
              <td align="right" style="padding:8px 14px;color:#35170f;font-size:14px;white-space:nowrap;">${
                shippingBasePaise > 0
                  ? escapeHtml(formatINR(shippingBasePaise))
                  : "Free"
              }</td>
            </tr>
            ${
              shippingDiscountPaise > 0
                ? `<tr>
                    <td colspan="3" align="right" style="padding:8px 14px;color:#6e6258;font-size:13px;">Shipping offer</td>
                    <td align="right" style="padding:8px 14px;color:#35170f;font-size:14px;white-space:nowrap;">-${escapeHtml(
                      formatINR(shippingDiscountPaise)
                    )}</td>
                  </tr>`
                : ""
            }
            ${
              isCod && codFeePaise > 0
                ? `<tr>
                    <td colspan="3" align="right" style="padding:8px 14px;color:#6e6258;font-size:13px;">COD extra charge</td>
                    <td align="right" style="padding:8px 14px;color:#35170f;font-size:14px;white-space:nowrap;">${escapeHtml(
                      formatINR(codFeePaise)
                    )}</td>
                  </tr>`
                : ""
            }
            <tr>
              <td colspan="3" align="right" style="padding:14px;color:#35170f;font-size:14px;font-weight:600;">${
                isCod ? "Amount due on delivery" : "Total paid"
              }</td>
              <td align="right" style="padding:14px;color:#35170f;font-size:16px;font-weight:700;white-space:nowrap;">${escapeHtml(
                formatINR(totalPaise)
              )}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div style="padding:16px 26px 24px;">
        <a href="${escapeHtml(
          orderUrl
        )}" style="display:inline-block;padding:11px 22px;background:#6b4423;color:#fbf7ef;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">View order details</a>
        <a href="${escapeHtml(
          trackUrl
        )}" style="display:inline-block;margin-left:10px;padding:10px 20px;background:#ffffff;color:#6b4423;text-decoration:none;border:1px solid #6b4423;border-radius:8px;font-size:14px;font-weight:600;">Track your order</a>
      </div>
      <div style="padding:16px 26px;background:#fbf7ef;color:#6e6258;font-size:12px;line-height:1.7;">
        Need help with your order? Reply to this email or WhatsApp us at ${escapeHtml(
          PHONE_DISPLAY
        )}.<br />
        Nilgiribytes, Kotagiri, Tamil Nadu 643217
      </div>
    </div>
  </div>`;
}

function buildText(
  data: OrderConfirmationEmail,
  orderUrl: string,
  trackUrl: string
): string {
  const paidAt = data.paidAt ?? new Date();
  const isCod = data.paymentMethod === "COD";
  const totalPaise = data.totalPaise ?? data.subtotalPaise;
  const shippingPaise = data.shippingPaise ?? 0;
  const discountPaise = data.discountPaise ?? 0;
  const shippingDiscountPaise = data.shippingDiscountPaise ?? 0;
  const codFeePaise = data.codFeePaise ?? 0;
  const shippingBasePaise = shippingPaise + shippingDiscountPaise;
  const items = data.lines.map(
    (line) =>
      `- ${line.name}${line.sizeLabel ? ` (${line.sizeLabel})` : ""} x ${
        line.quantity
      } - ${formatINR(line.lineTotalPaise)}`
  );

  return [
    "Order confirmed",
    "",
    `Hi ${data.customerName}, thank you for your order. ${
      isCod ? "Your order is confirmed and will be paid on delivery." : "Your payment was successful."
    }`,
    "",
    `Order ID: ${data.orderNumber}`,
    isCod ? "" : `Razorpay order ID: ${data.razorpayOrderId}`,
    `${isCod ? "Order reference" : "Payment ID"}: ${data.paymentId}`,
    `Order date: ${formatDateTime(paidAt)}`,
    `Payment status: ${isCod ? "Pay on delivery" : "Paid"}`,
    data.address ? `Delivery address: ${data.address}` : "",
    `Phone: ${data.customerPhone}`,
    data.customerEmail ? `Email: ${data.customerEmail}` : "",
    "",
    "Items ordered:",
    ...items,
    "",
    `Items subtotal: ${formatINR(data.subtotalPaise)}`,
    discountPaise > 0 ? `Coupon discount: -${formatINR(discountPaise)}` : "",
    `Shipping: ${shippingBasePaise > 0 ? formatINR(shippingBasePaise) : "Free"}`,
    shippingDiscountPaise > 0
      ? `Shipping offer: -${formatINR(shippingDiscountPaise)}`
      : "",
    isCod && codFeePaise > 0 ? `COD extra charge: ${formatINR(codFeePaise)}` : "",
    `${isCod ? "Amount due on delivery" : "Total paid"}: ${formatINR(totalPaise)}`,
    "",
    `View order details: ${orderUrl}`,
    `Track your order: ${trackUrl}`,
    "",
    `Need help? WhatsApp us at ${PHONE_DISPLAY}.`,
    "Nilgiribytes, Kotagiri, Tamil Nadu 643217",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

export async function sendOrderConfirmationEmail(
  data: OrderConfirmationEmail
): Promise<boolean> {
  const customerEmail = data.customerEmail?.trim();
  const smtp = getSmtpConfig();

  if (!smtp.configured) {
    console.error("[order-email] SMTP not configured", {
      hasUser: Boolean(smtp.user),
      hasPass: Boolean(smtp.pass),
      hasFrom: Boolean(smtp.from),
    });
    return false;
  }

  const toCustomer = customerEmail ? [customerEmail] : [];
  const bccStore =
    smtp.to && smtp.to.toLowerCase() !== customerEmail?.toLowerCase()
      ? [smtp.to]
      : undefined;
  const recipients = toCustomer.length ? toCustomer : smtp.to ? [smtp.to] : [];

  if (recipients.length === 0) {
    console.error(
      `[order-email] Order ${data.orderNumber} skipped: no recipient configured.`
    );
    return false;
  }

  const orderUrl = absoluteUrl(
    `/order-confirmation?order=${encodeURIComponent(
      data.orderNumber
    )}&payment=${encodeURIComponent(data.paymentId)}`
  );
  const trackUrl = absoluteUrl(
    `/track-order?order=${encodeURIComponent(data.orderNumber)}`
  );

  try {
    console.log("[order-email] Sending confirmation", {
      orderNumber: data.orderNumber,
      from: smtp.from,
      to: recipients,
      bcc: bccStore,
      host: smtp.host,
      port: smtp.port,
    });
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: { user: smtp.user, pass: smtp.pass },
    });

    const info = await transporter.sendMail({
      from: smtp.from,
      to: recipients,
      bcc: bccStore,
      subject: `Order ${data.orderNumber} confirmed - Nilgiribytes`,
      html: buildHtml(data, orderUrl, trackUrl),
      text: buildText(data, orderUrl, trackUrl),
    });

    console.log("[order-email] Sent", {
      orderNumber: data.orderNumber,
      messageId: info.messageId,
      accepted: info.accepted,
      rejected: info.rejected,
    });
    return true;
  } catch (error) {
    const err = error as Record<string, unknown>;
    console.error("[order-email] SMTP send failed", {
      orderNumber: data.orderNumber,
      message: err?.message,
      code: err?.code,
      command: err?.command,
      response: err?.response,
      responseCode: err?.responseCode,
      raw: error,
    });
    return false;
  }
}
