import { app } from "./app.ts";

const port = Number(process.env.PORT ?? 8080);

// app.ts defines the request pipeline; listen opens the port. Docker CMD runs this file.
// Omitting host accepts container-network requests forwarded by Caddy to api:8080.
app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
});
