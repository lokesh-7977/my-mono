import { describe, expect, it } from "vitest";
import { checkEnquiryRateLimit } from "./enquiry-rate-limit.js";
describe("enquiry limits", () => {
 it("limits normalized emails and permits requests after expiry", () => {
  for (let i = 0; i < 5; i++) checkEnquiryRateLimit("Limit@Example.com", undefined, 0);
  expect(() => checkEnquiryRateLimit("limit@example.com", undefined, 1)).toThrow("Too many enquiries");
  expect(() => checkEnquiryRateLimit("limit@example.com", undefined, 3600000)).not.toThrow();
 });
 it("limits one address across distinct email addresses", () => {
  for (let i = 0; i < 20; i++) checkEnquiryRateLimit(`visitor${i}@example.com`, "192.0.2.1", 3600000);
  expect(() => checkEnquiryRateLimit("next@example.com", "192.0.2.1", 3600001)).toThrow("Too many enquiries");
 });
});
