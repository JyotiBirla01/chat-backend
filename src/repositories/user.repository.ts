import type { PrismaClient } from '@prisma/client';
import type { ChatRecord, UserSummary } from '../types/api';

export interface IUserRepository {
  findById(userId: string): Promise<UserSummary | null>;
  findByIds(userIds: string[]): Promise<UserSummary[]>;
  findChatsByUserId(userId: string): Promise<ChatRecord[]>;
}

export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(userId: string): Promise<UserSummary | null> {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, createdAt: true },
    });
  }

  async findByIds(userIds: string[]): Promise<UserSummary[]> {
    return this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, createdAt: true },
    });
  }

  async findChatsByUserId(userId: string): Promise<ChatRecord[]> {
    const chats = await this.prisma.chat.findMany({
      where: {
        members: {
          some: { userId },
        },
      },
      include: {
        members: {
          select: { userId: true },
          orderBy: { joinedAt: 'asc' },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    return chats.map((chat) => ({
      id: chat.id,
      type: chat.type,
      name: chat.name,
      directKey: chat.directKey,
      createdAt: chat.createdAt,
      memberIds: chat.members.map((member) => member.userId),
    }));
  }
}
