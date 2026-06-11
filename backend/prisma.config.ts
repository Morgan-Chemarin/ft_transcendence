import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

config({ path: '../.env.local', override: false }); // si .env.local existe, prend la priorité
config({ path: '../.env' }); // fallback Docker

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: { url: process.env['DATABASE_URL'] },
});
