import pg from "pg";

// One pool for the whole process; each query borrows a connection and returns it
export const pool = new pg.Pool({
    host: process.env.DB_HOST ?? "localhost",
    port: 5432,
    user: "goals",
    password: process.env.DB_PASSWORD,
    database: "goals",
});
