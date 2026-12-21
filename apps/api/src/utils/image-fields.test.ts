// The media cleanup deletes every upload these fields don't mention, so a missed field loses files.
import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { imageFields } from "./image-fields.js";

const schema = await readFile(new URL("../../../../packages/database/prisma/schema.prisma", import.meta.url), "utf8");
const found = imageFields(schema).flatMap(({ model, fields }) => fields.map((field) => `${model}.${field}`));

it("finds every field an upload can be attached to", () => {
  expect(found).toEqual(expect.arrayContaining([
    "User.avatarUrl", "Team.logoUrl", "TeamExperience.imageUrls", "UserExperience.imageUrls", "UserCertification.certificateUrl",
    "Badge.iconUrl", "Activity.iconUrl", "Location.heroImageUrl", "Review.imageUrls",
    "MasterTrek.coverImageUrl", "MasterTrek.videoUrl", "MasterTrek.galleryImages", "TrekItineraryDay.imageUrls",
    "Package.galleryImages", "PackageItineraryDay.imageUrls",
  ]));
});

it("misses no field that looks like a file under another name", () => {
  const suspects = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].flatMap(([, model = "", body = ""]) =>
    [...body.matchAll(/^\s*(\w*(?:image|photo|video|logo|icon|avatar|gallery|certificateFile|document|file)\w*)\s+String/gim)].map(([, field]) => `${model}.${field}`));
  expect(suspects.filter((field) => !found.includes(field) && !field.startsWith("Media."))).toEqual([]);
});

it("does not count the uploads themselves as a use", () => {
  expect(found.some((field) => field.startsWith("Media."))).toBe(false);
});
