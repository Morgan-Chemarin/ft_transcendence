// Seeds ready-to-use, already-verified test accounts so developers can log in
// right after `make dev`, without going through the email-verification flow.
// Idempotent (upsert on the unique email), so it is safe to run on every boot.
//
// Written in plain CommonJS and run with `node` (no ts-node needed) to keep the
// `make dev` boot fast and dependency-free.
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

// Same construction as PrismaService: Prisma 7 requires an explicit driver adapter.
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const TEST_USERS = [
  {
    username: 'test',
    email: 'test@test.com',
    password: 'Test1234!qqqqqqqqqq',
  },
  {
    username: 'test2',
    email: 'test2@test.com',
    password: 'Test1234!qqqqqqqqqq',
  },
  {
    username: 'test3',
    email: 'test3@test.com',
    password: 'Test1234!qqqqqqqqqq',
  },
];

async function main() {
  const passwordHash = await bcrypt.hash(TEST_USERS[0].password, 12);

  for (const user of TEST_USERS) {
    const created = await prisma.user.upsert({
      where: { email: user.email },
    // Re-assert the dev-friendly state in case a previous run changed it.
      update: { passwordHash, emailVerified: true, anonymized: false },
      create: {
        username: user.username,
        email: user.email,
        passwordHash,
        emailVerified: true,
      },
    });

    console.log(
      `Seed OK: test user #${created.id} — login with ${user.email} / ${user.password}`,
    );
  }
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());