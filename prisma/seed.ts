import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const SAMPLE_USERS = [
  { id: 'user_alice', name: 'Alice' },
  { id: 'user_bob', name: 'Bob' },
  { id: 'user_charlie', name: 'Charlie' },
  { id: 'user_diana', name: 'Diana' },
] as const;

async function main(): Promise<void> {
  console.log('Seeding sample users...');

  for (const user of SAMPLE_USERS) {
    await prisma.user.upsert({
      where: { id: user.id },
      update: { name: user.name },
      create: {
        id: user.id,
        name: user.name,
      },
    });
  }

  console.log(`Seeded ${SAMPLE_USERS.length} users successfully.`);
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
