FROM node:26-alpine AS dev
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npx prisma generate
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db push && npm run start:dev"]

FROM node:26-alpine AS prod
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npx prisma generate
RUN npm run build
RUN npm prune --omit=dev
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db push && npm run start:prod"]
