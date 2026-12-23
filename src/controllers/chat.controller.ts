import type { Request, Response } from 'express';
import type { ChatService } from '../services/chat.service';
import type {
  ChatIdParams,
  CreateChatBody,
  GetMessagesQuery,
  MarkReadBody,
  MessageIdParams,
  SendMessageBody,
  UpdateLastSeenBody,
} from '../validators/chat.validator';

export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  createChat = async (req: Request, res: Response): Promise<void> => {
    const { userAId, userBId } = req.body as CreateChatBody;
    const result = await this.chatService.createDirectChat(userAId, userBId);

    res.status(result.created ? 201 : 200).json({ chatId: result.chatId });
  };

  sendMessage = async (req: Request, res: Response): Promise<void> => {
    const { chatId } = req.params as ChatIdParams;
    const { senderId, text } = req.body as SendMessageBody;
    const message = await this.chatService.sendMessage(chatId, senderId, text);

    res.status(201).json(message);
  };

  getMessages = async (req: Request, res: Response): Promise<void> => {
    const { chatId } = req.params as ChatIdParams;
    const { limit, before } = res.locals.validatedQuery as GetMessagesQuery;
    const result = await this.chatService.getMessages(chatId, limit, before);

    res.status(200).json(result);
  };

  markMessageRead = async (req: Request, res: Response): Promise<void> => {
    const { chatId, messageId } = req.params as MessageIdParams;
    const { userId } = req.body as MarkReadBody;
    const result = await this.chatService.markMessageRead(chatId, messageId, userId);

    res.status(200).json(result);
  };

  updateLastSeen = async (req: Request, res: Response): Promise<void> => {
    const { chatId } = req.params as ChatIdParams;
    const { userId, messageId } = req.body as UpdateLastSeenBody;
    const result = await this.chatService.updateLastSeen(chatId, userId, messageId);

    res.status(200).json(result);
  };
}
