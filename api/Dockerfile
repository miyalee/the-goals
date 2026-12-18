# Use Linux and Node.js 24, which runs TypeScript with erasable type syntax directly.
FROM node:24-alpine

# Set the working directory inside the image for subsequent relative destination paths.
WORKDIR /app

# Copy dependency manifests first so source changes can reuse the dependency layer.
COPY package.json package-lock.json ./
# Install production dependencies from the lockfile for the container platform.
RUN npm ci --omit=dev

# Compose sets api/ as the build context; copy api/src into /app/src.
COPY src ./src

ENV NODE_ENV=production
# Document the application port; EXPOSE does not publish it to the host.
EXPOSE 8080

# Record the default command; it runs when the container starts, not during the build.
CMD ["node", "src/server.ts"]
