import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: "../.env" }); // .env est à la racine, pas dans backend/

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL_LOCAL"] ?? process.env["DATABASE_URL"],
  },
});

