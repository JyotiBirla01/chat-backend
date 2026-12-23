import { Router, type Request, type Response } from 'express';
import type { ChatController } from '../controllers/chat.controller';
import type { UserController } from '../controllers/user.controller';
import { createChatRouter } from './chat.routes';
import { createUserRouter } from './user.routes';

export interface RouteDependencies {
  chatController: ChatController;
  userController: UserController;
}

export function createRootRouter(deps: RouteDependencies): Router {
  const router = Router();

  router.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  router.use('/chat', createChatRouter(deps.chatController));
  router.use('/user', createUserRouter(deps.userController));

  return router;
}
