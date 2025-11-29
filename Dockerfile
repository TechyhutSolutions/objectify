# syntax=docker/dockerfile:1

# Build stage: install deps and create production bundle
FROM node:20.18.0-alpine AS build
WORKDIR /app

# Install dependencies with pnpm (via npm to avoid Corepack key issues)
COPY package.json pnpm-lock.yaml ./
RUN npm install -g pnpm@9.12.0 \
	&& pnpm install --frozen-lockfile --prod=false

# Copy source and build the Vite app
COPY . .
RUN pnpm build

# Runtime stage: serve static assets with NGINX
FROM nginx:1.27.3-alpine AS runtime
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
