import { afterEach, beforeEach, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({ Resend: class { emails = { send }; } }));
const { notifyStaff, sendNotice } = await import("./email.service.js");

beforeEach(() => {
  send.mockReset().mockResolvedValue({ error: null });
  vi.stubEnv("STAFF_NOTIFY_EMAIL", "");
  vi.stubEnv("ENQUIRY_NOTIFY_EMAIL", "");
});
afterEach(() => vi.unstubAllEnvs());

it("escapes what users typed and drops line breaks from the subject", async () => {
  await sendNotice("a@example.com", "Triund\r\nBcc: x", ["Reason: <script>"]);
  expect(send.mock.calls[0]![0]).toMatchObject({ to: "a@example.com", subject: "Triund Bcc: x" });
  expect(send.mock.calls[0]![0].html).toContain("&lt;script&gt;");
});

it("throws when the provider refuses, so the caller can retry", async () => {
  send.mockResolvedValue({ error: { message: "quota" } });
  await expect(sendNotice("a@example.com", "s", [])).rejects.toThrow("quota");
});

it("sends staff mail to STAFF_NOTIFY_EMAIL, else to the enquiry inbox, else nowhere", async () => {
  await notifyStaff("s", []);
  expect(send).not.toHaveBeenCalled();
  vi.stubEnv("ENQUIRY_NOTIFY_EMAIL", "enquiries@example.com");
  await notifyStaff("s", []);
  vi.stubEnv("STAFF_NOTIFY_EMAIL", "ops@example.com");
  await notifyStaff("s", []);
  expect(send.mock.calls.map(([mail]) => mail.to)).toEqual(["enquiries@example.com", "ops@example.com"]);
});
