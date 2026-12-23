import type { IChatRepository } from '../repositories/chat.repository';
import type { IUserRepository } from '../repositories/user.repository';
import type { IMessageRepository } from '../repositories/message.repository';
import type {
  CreateDirectChatResult,
  MarkReadResponse,
  MessageDTO,
  PaginatedMessagesResponse,
  UpdateLastSeenResponse,
} from '../types/api';
import { BadRequestError, ForbiddenError, NotFoundError } from '../types/errors';

export function buildDirectKey(userAId: string, userBId: string): string {
  return [userAId, userBId].sort().join(':');
}

export class ChatService {
  constructor(
    private readonly chatRepository: IChatRepository,
    private readonly userRepository: IUserRepository,
    private readonly messageRepository: IMessageRepository,
  ) {}

  async createDirectChat(userAId: string, userBId: string): Promise<CreateDirectChatResult> {
    if (userAId === userBId) {
      throw new BadRequestError('Cannot create a direct chat with the same user');
    }

    const users = await this.userRepository.findByIds([userAId, userBId]);
    const foundIds = new Set(users.map((user) => user.id));

    if (!foundIds.has(userAId)) {
      throw new NotFoundError(`User '${userAId}' not found`);
    }
    if (!foundIds.has(userBId)) {
      throw new NotFoundError(`User '${userBId}' not found`);
    }

    const directKey = buildDirectKey(userAId, userBId);
    return this.chatRepository.findOrCreateDirectChat(userAId, userBId, directKey);
  }

  async sendMessage(chatId: string, senderId: string, text: string): Promise<MessageDTO> {
    await this.assertChatExistsAndMember(chatId, senderId);
    return this.messageRepository.createMessage(chatId, senderId, text);
  }

  async getMessages(
    chatId: string,
    limit: number,
    before?: string,
  ): Promise<PaginatedMessagesResponse> {
    const chat = await this.chatRepository.findById(chatId);
    if (!chat) {
      throw new NotFoundError(`Chat '${chatId}' not found`);
    }

    return this.messageRepository.getMessages(chatId, limit, before);
  }

  async markMessageRead(
    chatId: string,
    messageId: string,
    userId: string,
  ): Promise<MarkReadResponse> {
    await this.assertChatExistsAndMember(chatId, userId);
    return this.messageRepository.markMessageRead(chatId, messageId, userId);
  }

  async updateLastSeen(
    chatId: string,
    userId: string,
    messageId: string,
  ): Promise<UpdateLastSeenResponse> {
    await this.assertChatExistsAndMember(chatId, userId);
    return this.messageRepository.updateLastSeen(chatId, userId, messageId);
  }

  private async assertChatExistsAndMember(chatId: string, userId: string): Promise<void> {
    const chat = await this.chatRepository.findById(chatId);
    if (!chat) {
      throw new NotFoundError(`Chat '${chatId}' not found`);
    }

    if (!chat.memberIds.includes(userId)) {
      throw new ForbiddenError(`User '${userId}' is not a member of chat '${chatId}'`);
    }
  }
}
