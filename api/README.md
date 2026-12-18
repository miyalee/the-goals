# 后端代码阅读顺序

这是 Node.js 24 + TypeScript + Express 5 API，使用 PostgreSQL 存储招聘需求数据。先沿着一个请求阅读，再看部署文件，比较容易把各部分连起来。

## 从浏览器请求到 JSON

以 `GET /api/scores?occupations=2H,26` 为例：

1. [server.ts](src/server.ts) 调用 `app.listen(8080)`，让程序开始接收 HTTP 请求。端口可用 `PORT` 环境变量覆盖。
2. [app.ts](src/app.ts) 按顺序配置 CORS、`/api` 路由前缀、404 和统一错误处理。
3. [routes.ts](src/routes.ts) 先用 Zod 检查查询参数，再向 PostgreSQL 查询职业和各城市的汇总指标。用户输入通过 `$1` 参数传递，不拼进 SQL。
4. [db.ts](src/db.ts) 提供整个进程共享的连接池。`pool.query` 自动借用、归还连接，调用方只需 `await` 结果。
5. [scores.ts](src/scores.ts) 把指标归一化到 0–100，计算综合分和家庭排名。它是纯函数，可以脱离 HTTP 和数据库单独测试。
6. 路由通过 `res.json` 返回 [types.ts](src/types.ts) 约定的数据。前端 `web/src/api.ts` 请求 JSON，`useScores` 管理取消和过期响应，图表与摘要共享这份结果。

类型声明只帮助编译检查，不会验证实际外部输入。请求参数由 Zod 检查，评分函数另行检查数值有效性。

## 状态码与评分约定

- 200：成功。`/health` 只说明进程能响应；`/scores` 成功才能同时证明本次数据库查询和计算成功。
- 400：参数格式错误，例如没有职业、超过两位成员。
- 404：职业代码不存在，或没有对应的路由。
- 500：数据库或内部计算出现异常。具体错误留在服务端日志，响应只给通用信息。

所有职业先在全部八城归一化，城市勾选只影响展示。current2025 是 2025 月均需求；增长比较 2025 与 2019；CV 使用截至 2025-12 的历史月份。家庭分取同城成员中较低的综合分。响应的成员顺序与请求职业顺序一致，同职业双成员也保留两份结果。

## 数据和部署文件

- [schema.sql](db/schema.sql)：创建三张表、主键和外键，并放入八城信息。
- [import.sql](db/import.sql)：CSV 先进入临时表，校验后写入正式表。事务使失败时整批回滚；主键冲突会跳过，不会更新旧值。
- [Dockerfile](Dockerfile)：构建包含 Node、依赖和源码的镜像；`CMD` 只记录启动命令，启动容器时才执行。
- [compose.yml](../compose.yml)：提供数据库密码、内部网络、数据卷、启动依赖和日志轮换。`db`/`api` 是内部主机名，容器内 `localhost` 指容器自己。
- [Caddyfile](../Caddyfile)：公网 HTTPS 入口，把请求转给 `api:8080`。数据库数据与 HTTPS 证书分别保存在独立的命名卷里。

本地启动脚本通过 `--env-file=../.env` 读取配置；服务器由 Compose 传入环境变量。数据库密码和 SSH 私钥口令是不同的凭据。改变 `.env` 不会自动改变数据库中已有的用户密码。

## 检查

在 `api/` 目录执行：

```sh
npm run typecheck
npm test
```

`scores.test.ts` 验证计算、边界值和输入不被修改；`routes.test.ts` 启动临时 HTTP 服务，只替换数据库查询，验证参数校验、成员顺序、错误响应及 CORS。运行这些测试不需要数据库密码，也不会写入实际数据库。
