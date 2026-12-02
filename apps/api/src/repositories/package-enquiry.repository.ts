import { uuidv7 } from "uuidv7";
import { prisma } from "../utils/prisma.js";

/** Only published, public packages accept enquiries. */
export const findEnquirablePackage = async (packageId: string) => {
  return prisma.package.findFirst({
    where: { id: packageId, status: "PUBLISHED", visibility: "PUBLIC" },
    select: { id: true, title: true },
  });
};

export const createPackageEnquiry = async (data: {
  packageId: string;
  userId: string | null;
  firstName: string;
  email: string;
  phone: string;
  message: string | null;
  preferredDate: string | null;
  groupSize: number | null;
}) => {
  return prisma.packageEnquiry.create({
    data: { id: uuidv7(), ...data },
  });
};
