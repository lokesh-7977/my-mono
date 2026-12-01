import { describe, expect, it } from "vitest";
import { assertUploadAllowed, buildMediaKey } from "./media-rules.js";
import { CustomError } from "./custom-error.js";

const MB = 1024 * 1024;

const expectError = (fn: () => void, statusCode: number) => {
    try {
        fn();
    } catch (error) {
        expect(error).toBeInstanceOf(CustomError);
        expect((error as CustomError).statusCode).toBe(statusCode);
        return;
    }
    throw new Error("expected CustomError to be thrown");
};

describe("assertUploadAllowed", () => {
    it("allows avatar png at exactly 5 MB", () => {
        expect(() =>
            assertUploadAllowed("AVATAR", "image/png", 5 * MB, "USER"),
        ).not.toThrow();
    });

    it("rejects avatar one byte over 5 MB with 400", () => {
        expectError(
            () => assertUploadAllowed("AVATAR", "image/png", 5 * MB + 1, "USER"),
            400,
        );
    });

    it("rejects pdf avatar with 400", () => {
        expectError(
            () => assertUploadAllowed("AVATAR", "application/pdf", 100, "USER"),
            400,
        );
    });

    it("allows svg icon at 1 MB for admin", () => {
        expect(() =>
            assertUploadAllowed("ICON", "image/svg+xml", MB, "ADMIN"),
        ).not.toThrow();
    });

    it("rejects icon upload by USER with 403", () => {
        expectError(
            () => assertUploadAllowed("ICON", "image/png", 100, "USER"),
            403,
        );
    });

    it("allows 100 MB mp4 trek video for vendor", () => {
        expect(() =>
            assertUploadAllowed("TREK_VIDEO", "video/mp4", 100 * MB, "VENDOR"),
        ).not.toThrow();
    });

    it("allows 10 MB pdf certificate for user", () => {
        expect(() =>
            assertUploadAllowed("CERTIFICATE", "application/pdf", 10 * MB, "USER"),
        ).not.toThrow();
    });
});

describe("assertUploadAllowed input guards", () => {
    it.each([0, -1, 1.5, Number.NaN])("rejects size %s with 400", (size) => {
        expectError(
            () => assertUploadAllowed("AVATAR", "image/png", size, "USER"),
            400,
        );
    });

    it("rejects unknown purpose with 400", () => {
        expectError(
            () =>
                assertUploadAllowed("NOPE" as never, "image/png", 100, "USER"),
            400,
        );
    });
});

describe("buildMediaKey", () => {
    it("builds purpose/user/id.ext from mime type", () => {
        expect(buildMediaKey("TREK_GALLERY", "u1", "m1", "image/jpeg")).toBe(
            "trek_gallery/u1/m1.jpg",
        );
    });
});
