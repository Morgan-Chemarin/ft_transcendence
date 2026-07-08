// Seeds a ready-to-use, already-verified test account so developers can log in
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

const TEST_USER = {
  username: 'test',
  email: 'test@test.com',
  password: 'Test1234!qqqqqqqqqq',
};

async function main() {
  const passwordHash = await bcrypt.hash(TEST_USER.password, 12);

  const user = await prisma.user.upsert({
    where: { email: TEST_USER.email },
    // Re-assert the dev-friendly state in case a previous run changed it.
    update: { passwordHash, emailVerified: true, anonymized: false },
    create: {
      username: TEST_USER.username,
      email: TEST_USER.email,
      passwordHash,
      emailVerified: true,
    },
  });

  console.log(
    `Seed OK: test user #${user.id} — login with ${TEST_USER.email} / ${TEST_USER.password}`,
  );
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
