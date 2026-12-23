import { Router } from 'express';
import type { ChatController } from '../controllers/chat.controller';
import { validate } from '../middlewares/validate';
import {
  chatIdParamsSchema,
  createChatSchema,
  getMessagesQuerySchema,
  markReadBodySchema,
  messageIdParamsSchema,
  sendMessageBodySchema,
  updateLastSeenBodySchema,
} from '../validators/chat.validator';

export function createChatRouter(chatController: ChatController): Router {
  const router = Router();

  router.post(
    '/create',
    validate({ body: createChatSchema }),
    chatController.createChat,
  );

  router.post(
    '/:chatId/message/send',
    validate({ params: chatIdParamsSchema, body: sendMessageBodySchema }),
    chatController.sendMessage,
  );

  router.get(
    '/:chatId/messages',
    validate({ params: chatIdParamsSchema, query: getMessagesQuerySchema }),
    chatController.getMessages,
  );

  router.post(
    '/:chatId/message/:messageId/read',
    validate({ params: messageIdParamsSchema, body: markReadBodySchema }),
    chatController.markMessageRead,
  );

  router.post(
    '/:chatId/lastseen',
    validate({ params: chatIdParamsSchema, body: updateLastSeenBodySchema }),
    chatController.updateLastSeen,
  );

  return router;
}
