import { Resend } from "resend";
import "dotenv/config";
import { logger } from "../utils/logger.js";

const resend = new Resend(process.env.RESEND_API_KEY);

export const sendVendorOnboardingInvitationEmail = async (
  email: string,
  teamName: string,
  invitationId: string,
) => {
  const onboardingUrl =
    `${process.env.FRONTEND_URL}/vendor/onboarding?teamInvitationId=${invitationId}`;

  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to: email,
    subject: `Invitation to join ${teamName}`,
    html: `
      <h2>You've been invited to join ${teamName}</h2>

      <p>
        Complete your vendor onboarding to become
        eligible to join the team.
      </p>

      <a href="${onboardingUrl}">
        Complete Vendor Onboarding
      </a>
    `,
  });

  if (error) {
    throw new Error(error.message);
  }
};


/** User-entered text goes into HTML emails; escape it. */
const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Confirmation promised by the Send Enquiry form (package-enquiry-checklist.md). */
export const sendEnquiryConfirmationEmail = async (
  email: string,
  firstName: string,
  packageTitle: string,
) => {
  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to: email,
    subject: `We received your enquiry about ${packageTitle}`,
    html: `
      <p>Hi ${escapeHtml(firstName)},</p>
      <p>Thanks for your enquiry about <strong>${escapeHtml(packageTitle)}</strong>.
      Our team will reach out to you shortly.</p>
      <p>— Scoutripper</p>
    `,
  });

  if (error) {
    throw new Error(error.message);
  }
};

/** Tells the Scoutripper team about a new enquiry. */
export const sendEnquiryNotificationEmail = async (
  to: string,
  enquiry: {
    id: string;
    firstName: string;
    email: string;
    phone: string;
    message: string | null;
    preferredDate: string | null;
    groupSize: number | null;
  },
  packageTitle: string,
) => {
  const rows = [
    ["Package", packageTitle],
    ["Name", enquiry.firstName],
    ["Email", enquiry.email],
    ["Phone", enquiry.phone],
    ["Preferred date", enquiry.preferredDate ?? "—"],
    ["Group size", enquiry.groupSize?.toString() ?? "—"],
    ["Message", enquiry.message ?? "—"],
    ["Enquiry ID", enquiry.id],
  ]
    .map(([label, value]) => `<tr><th align="left">${label}</th><td>${escapeHtml(String(value))}</td></tr>`)
    .join("");

  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to,
    replyTo: enquiry.email,
    subject: `New enquiry: ${packageTitle}`,
    html: `<table cellpadding="4">${rows}</table>`,
  });

  if (error) {
    throw new Error(error.message);
  }
};

/** A short plain notice: one paragraph per line. Throws when the provider refuses it. */
export const sendNotice = async (to: string, subject: string, paragraphs: string[]) => {
  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to,
    subject: subject.replace(/[\r\n]+/g, " "),
    html: [...paragraphs, "— Scoutripper"].map((text) => `<p>${escapeHtml(text)}</p>`).join("\n"),
  });

  if (error) {
    throw new Error(error.message);
  }
};

/** Tells the Scoutripper team; only logged when no staff address is configured. */
export const notifyStaff = async (subject: string, paragraphs: string[]) => {
  const to = process.env.STAFF_NOTIFY_EMAIL || process.env.ENQUIRY_NOTIFY_EMAIL;

  if (!to) {
    logger.warn({ subject }, "STAFF_NOTIFY_EMAIL not set; staff not notified");
    return;
  }

  await sendNotice(to, subject, paragraphs);
};
