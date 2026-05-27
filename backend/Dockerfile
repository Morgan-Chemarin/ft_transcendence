FROM node:20-alpine

WORKDIR /app

COPY package*.json ./

# RUN apk add npm --no-cache npm
RUN npm install

COPY . .

EXPOSE 3000

CMD ["npm", "run", "start:dev"]
