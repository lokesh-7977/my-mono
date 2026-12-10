/**
 * Send Enquiry form (apps/docs/checklists/done/package/package-enquiry-checklist.md).
 * Stores the enquiry, emails the visitor the promised confirmation, and
 * notifies the Scoutripper team at ENQUIRY_NOTIFY_EMAIL.
 */
import * as EmailService from "../lib/email.service.js";
import {
  createPackageEnquiry,
  findEnquirablePackage,
} from "../repositories/package-enquiry.repository.js";
import type { CreatePackageEnquiryInput } from "../types/package-enquiry.js";
import { CustomError } from "../utils/custom-error.js";
import { logger } from "../utils/logger.js";

export const createPackageEnquiryService = async (
  packageId: string,
  input: CreatePackageEnquiryInput,
  userId: string | null,
): Promise<{ id: string; status: string }> => {
  const pkg = await findEnquirablePackage(packageId);

  if (!pkg) {
    throw new CustomError("Package not found", 404);
  }

  const enquiry = await createPackageEnquiry({
    packageId,
    userId,
    firstName: input.firstName,
    email: input.email,
    phone: input.phone,
    message: input.message ?? null,
    preferredDate: input.preferredDate ?? null,
    groupSize: input.groupSize ?? null,
  });

  const packageTitle = pkg.title ?? "your trek";

  // Emails never fail the request: the enquiry is already stored.
  const results = await Promise.allSettled([
    EmailService.sendEnquiryConfirmationEmail(input.email, input.firstName, packageTitle),
    process.env.ENQUIRY_NOTIFY_EMAIL
      ? EmailService.sendEnquiryNotificationEmail(process.env.ENQUIRY_NOTIFY_EMAIL, enquiry, packageTitle)
      : Promise.resolve(),
  ]);

  results.forEach((result, index) => {
    if (result.status === "rejected") {
      logger.error(
        { error: result.reason, enquiryId: enquiry.id },
        index === 0 ? "Enquiry confirmation email failed" : "Enquiry team notification failed",
      );
    }
  });

  if (!process.env.ENQUIRY_NOTIFY_EMAIL) {
    logger.warn({ enquiryId: enquiry.id }, "ENQUIRY_NOTIFY_EMAIL not set; team not notified");
  }

  return { id: enquiry.id, status: enquiry.status };
};
