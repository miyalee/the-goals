# 构建镜像时准备 Linux + Node.js 24；运行时由 Node 直接执行可擦除类型的 TS。
FROM node:24-alpine

# 容器内部目录，不是宿主机仓库里的文件夹；后续相对目标路径以此为准。
WORKDIR /app

# 先复制依赖清单，源码变化时可复用这一层缓存。
COPY package.json package-lock.json ./
# 按 lock 文件安装运行依赖，在镜像内生成 node_modules，不复制 Mac 的依赖。
RUN npm ci --omit=dev

# Compose 的 build: ./api 将 api/ 设为构建来源，此处复制 api/src 到 /app/src。
COPY src ./src

ENV NODE_ENV=production
# 声明应用端口；EXPOSE 本身不会向宿主机或公网开放端口。
EXPOSE 8080

# 只记录默认启动命令；docker compose up 启动容器时才执行，build 时不执行。
CMD ["node", "src/server.ts"]
