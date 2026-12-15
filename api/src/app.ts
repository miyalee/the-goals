import express from "express";
import type { ErrorRequestHandler } from "express";
import cors from "cors";
import { routes } from "./routes.ts";

export const app = express();
const allowedOrigins = process.env.CORS_ORIGIN?.split(",").map((origin) => origin.trim()).filter(Boolean) ?? [];

app.use(cors({ origin: allowedOrigins }));
app.use("/api", routes);

app.use((req, res) => {
    res.status(404).json({ error: `Not found: ${req.path}` });
});

// Express 5 forwards rejected async route promises to this handler.
const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
};
app.use(errorHandler);
