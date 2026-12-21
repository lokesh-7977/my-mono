import { swaggerUI } from "@hono/swagger-ui";
import { OpenAPIHono } from "@hono/zod-openapi";
import { cors } from "hono/cors";

import { authRoutes } from "./routes/auth.route.js";
import { LocationRoutes } from "./routes/location.route.js";
import { MasterTrekRoutes } from "./routes/master-trek.route.js";
import { onboardingRoutes } from "./routes/onboarding.route.js";
import { adminVendorRoutes } from "./routes/admin-vendor.route.js";
import { staffReviewRoutes } from "./routes/staff-review.route.js";
import { teamRoutes } from "./routes/team.route.js";
import { BookingRoutes } from "./routes/booking.route.js";
import { PackageRoutes } from "./routes/package.route.js";
import { PaymentRoutes } from "./routes/payment.route.js";
import { ReviewRoutes } from "./routes/review.route.js";
import { VendorRoutes } from "./routes/vendor.route.js";
import config from "./config/index.js";
import { uploadRoutes } from "./routes/upload.route.js";
import { tagRoutes } from "./routes/tag.route.js";
import { languageRoutes } from "./routes/language.route.js";
import { wishlistRoutes } from "./routes/wishlist.route.js";

const app = new OpenAPIHono();

app.use(
    "*",
    cors({
        origin: [config.WEB_ORIGIN, config.ADMIN_ORIGIN],
        credentials: true,
    }),
);

app.openAPIRegistry.registerComponent(
    "securitySchemes",
    "bearerAuth",
    {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
    },
);


// OpenAPI documentation
app.doc("/openapi.json", {
    openapi: "3.0.0",

    info: {
        title: "My API",
        version: "1.0.0",
        description: "My Hono API",
    },
});

// Swagger UI
app.get(
    "/swagger",
    swaggerUI({
        url: "/openapi.json",
    }),
);

// Routes
app.route("/api/auth", authRoutes);
app.route("/api/onboarding", onboardingRoutes);
app.route("/api/admin", adminVendorRoutes);
app.route("/api/admin", staffReviewRoutes);
app.route("/api/team", teamRoutes);
app.route("/api/master-trek", MasterTrekRoutes);
app.route("/api/location", LocationRoutes);
app.route("/api/package", PackageRoutes);
app.route("/api/wishlist", wishlistRoutes);
app.route("/api/booking", BookingRoutes);
app.route("/api/payment", PaymentRoutes);
app.route("/api/review", ReviewRoutes);
app.route("/api/vendor", VendorRoutes);
app.route("/api/upload", uploadRoutes);
app.route("/api/tag", tagRoutes);
app.route("/api/language", languageRoutes);


// Basic route
app.get("/", (c) => {
    return c.json({ message: "Welcome to Scout API" });
});

export { app };

