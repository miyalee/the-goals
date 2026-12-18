import pg from "pg";

// 整个 API 进程共用一个连接池；pool.query 会借用连接，查询结束后自动归还。
// 本地由 node --env-file 读取 .env，部署时由 Compose environment 传入配置。
export const pool = new pg.Pool({
    // 容器中的 localhost 指自己；Compose 用服务名 db 找到 PostgreSQL 容器。
    host: process.env.DB_HOST ?? "localhost",
    port: 5432,
    user: "goals",
    password: process.env.DB_PASSWORD, // API 登录数据库的密码，不是 SSH 私钥口令。
    database: "goals",
});
