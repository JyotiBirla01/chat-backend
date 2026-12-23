import type { IUserRepository } from '../repositories/user.repository';
import type { UserChatsResponse } from '../types/api';
import { NotFoundError } from '../types/errors';

export class UserService {
  constructor(private readonly userRepository: IUserRepository) {}

  async getUserChats(userId: string): Promise<UserChatsResponse> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundError(`User '${userId}' not found`);
    }

    const chats = await this.userRepository.findChatsByUserId(userId);

    return {
      userId,
      chats: chats.map((chat) => ({
        id: chat.id,
        type: chat.type,
        name: chat.name,
        createdAt: chat.createdAt.toISOString(),
        memberIds: chat.memberIds,
      })),
    };
  }
}
