import type { z } from "@hono/zod-openapi";
import type { CreatePackageEnquirySchema } from "../validators/package-enquiry.validator.js";

export type CreatePackageEnquiryInput = z.infer<typeof CreatePackageEnquirySchema>;

export type PackageEnquiryRecord = {
  id: string;
  packageId: string;
  userId: string | null;
  firstName: string;
  email: string;
  phone: string;
  message: string | null;
  preferredDate: string | null;
  groupSize: number | null;
  status: string;
  createdAt: Date;
};
