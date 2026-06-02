FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .


# TODO ? npx prisma migrate dev --name init

# to load prisma shemas
RUN npx prisma generate

EXPOSE 3000

CMD ["npm", "run", "start:dev"]
