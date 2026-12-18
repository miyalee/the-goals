import { app } from "./app.ts";

const port = Number(process.env.PORT ?? 8080);

// app.ts 组装路由；listen 才真正监听端口。Dockerfile 的 CMD 会运行本文件。
// 未指定 host 时可接收容器网络中的请求，Caddy 通过 api:8080 转发到这里。
app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
});
