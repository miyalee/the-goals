import express from "express";
import type { ErrorRequestHandler } from "express";
import cors from "cors";
import { routes } from "./routes.ts";

export const app = express();
const allowedOrigins = process.env.CORS_ORIGIN
    ?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean) ?? [];

// CORS controls which browser origins can read responses; it does not authenticate callers.
app.use(cors({ origin: allowedOrigins }));
// Errors and health checks are never cached; successful public-data routes override this.
app.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
// Mount the router under /api, so its /scores route becomes /api/scores.
app.use("/api", routes);

// Middleware runs in order; return 404 only when no earlier route matched.
app.use((req, res) => {
    res.status(404).json({ error: `Not found: ${req.path}` });
});

// Express 5 forwards async route errors here; four parameters identify error middleware.
// Log details on the server and return a generic error to avoid exposing database internals.
const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    console.error(err);
    res.set("Cache-Control", "no-store");
    res.status(500).json({ error: "Internal server error" });
};
app.use(errorHandler);
