import { Router } from 'express';
import type { UserController } from '../controllers/user.controller';
import { validate } from '../middlewares/validate';
import { userIdParamsSchema } from '../validators/user.validator';

export function createUserRouter(userController: UserController): Router {
  const router = Router();

  router.get(
    '/:userId/chats',
    validate({ params: userIdParamsSchema }),
    userController.getUserChats,
  );

  return router;
}
