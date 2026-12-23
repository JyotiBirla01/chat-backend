import { createApp } from './app';
import { getEnv } from './config/env';
import { getDb } from './config/firestore';
import { disconnectPrisma, getPrisma } from './config/prisma';
import { PrismaChatRepository } from './repositories/chat.repository';
import { FirestoreMessageRepository } from './repositories/message.repository';
import { PrismaUserRepository } from './repositories/user.repository';

function startServer(): void {
  const env = getEnv();
  const prisma = getPrisma();
  const db = getDb();

  const app = createApp({
    chatRepository: new PrismaChatRepository(prisma),
    userRepository: new PrismaUserRepository(prisma),
    messageRepository: new FirestoreMessageRepository(db),
  });

  const server = app.listen(env.PORT, () => {
    console.log(`Chat backend listening on http://localhost:${env.PORT}`);
    if (env.FIRESTORE_EMULATOR_HOST) {
      console.log(`Using Firestore emulator at ${env.FIRESTORE_EMULATOR_HOST}`);
    }
  });

  const shutdown = (signal: string): void => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await disconnectPrisma();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
