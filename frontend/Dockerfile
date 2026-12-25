# Built from the root of the repository, for the shared code: `docker build -f frontend/Dockerfile .`
FROM node:24-alpine AS dev
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY frontend/package.json frontend/
# Without the mobile app, which is large and has no use here.
RUN npm ci --workspace shared --workspace frontend
COPY shared shared
COPY frontend frontend
WORKDIR /app/frontend
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

FROM dev AS build
RUN npm run build

# Production: nginx serves the built app and forwards /api to the backend.
FROM nginx:1.29-alpine AS prod
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
