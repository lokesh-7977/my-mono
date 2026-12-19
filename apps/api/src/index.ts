import { serve } from "@hono/node-server";
import { app } from "./app.js";
import { startJobs } from "./jobs/index.js";

serve(
  {
    fetch: app.fetch,
    port: 4000,
  },
  (info) => {
    console.log(`Server is running on http://localhost:${info.port}`);
    startJobs();
  },
);