FROM node:24-bookworm-slim
WORKDIR /app
RUN npm install -g pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN mkdir -p storage && chown -R node:node /app
USER node
RUN pnpm build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh","-c","pnpm seed && exec pnpm start"]
