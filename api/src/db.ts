import pg from "pg";

// Share one pool across the API process; pool.query borrows and automatically releases a connection.
// Locally, node --env-file loads .env; in production, Compose supplies the environment.
export const pool = new pg.Pool({
    // Inside a container, localhost refers to itself; Compose resolves db to the PostgreSQL service.
    host: process.env.DB_HOST ?? "localhost",
    port: 5432,
    user: "goals",
    password: process.env.DB_PASSWORD, // Credential used by the API to connect to PostgreSQL.
    database: "goals",
});
