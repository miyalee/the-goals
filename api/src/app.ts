import express from "express";
import type { ErrorRequestHandler } from "express";
import cors from "cors";
import { routes } from "./routes.ts";

export const app = express();
const allowedOrigins = process.env.CORS_ORIGIN
    ?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean) ?? [];

// CORS 告诉浏览器哪些前端来源可以读取响应；它不是登录验证或访问权限控制。
app.use(cors({ origin: allowedOrigins }));
// routes.ts 里的 /scores 在这里加上前缀，最终地址是 /api/scores。
app.use("/api", routes);

// 中间件按顺序执行：前面的路由都没匹配到时，才返回 404。
app.use((req, res) => {
    res.status(404).json({ error: `Not found: ${req.path}` });
});

// Express 5 会把异步路由抛出的错误交给这里；四个参数是错误中间件的约定。
// 详细错误留在服务端日志，对外只返回通用信息，避免暴露数据库细节。
const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
};
app.use(errorHandler);
