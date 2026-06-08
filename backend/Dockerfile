FROM node:26-alpine AS dev
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .

RUN npx prisma generate
# a chaque modif de schema prisma, tout le monde doit faire :
#  npx prisma migrate dev --name init

EXPOSE 3000
CMD ["npm", "run", "start:dev"]

FROM node:26-alpine AS prod
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build
RUN npm prune --omit=dev
EXPOSE 3000
CMD ["npm", "run", "start:prod"]
