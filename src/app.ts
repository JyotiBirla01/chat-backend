import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { ChatController } from './controllers/chat.controller';
import { UserController } from './controllers/user.controller';
import { errorHandler } from './middlewares/errorHandler';
import { notFoundHandler } from './middlewares/notFound';
import type { IChatRepository } from './repositories/chat.repository';
import type { IMessageRepository } from './repositories/message.repository';
import type { IUserRepository } from './repositories/user.repository';
import { createRootRouter } from './routes';
import { ChatService } from './services/chat.service';
import { UserService } from './services/user.service';

export interface AppRepositories {
  chatRepository: IChatRepository;
  userRepository: IUserRepository;
  messageRepository: IMessageRepository;
}

export function createApp(repos: AppRepositories): Express {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  const chatService = new ChatService(
    repos.chatRepository,
    repos.userRepository,
    repos.messageRepository,
  );
  const userService = new UserService(repos.userRepository);

  const chatController = new ChatController(chatService);
  const userController = new UserController(userService);

  app.use(createRootRouter({ chatController, userController }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
