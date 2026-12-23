import { Prisma, type PrismaClient } from '@prisma/client';
import type { ChatRecord, CreateDirectChatResult } from '../types/api';

export interface IChatRepository {
  findById(chatId: string): Promise<ChatRecord | null>;
  findOrCreateDirectChat(
    userAId: string,
    userBId: string,
    directKey: string,
  ): Promise<CreateDirectChatResult>;
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
  );
}

export class PrismaChatRepository implements IChatRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(chatId: string): Promise<ChatRecord | null> {
    const chat = await this.prisma.chat.findUnique({
      where: { id: chatId },
      include: {
        members: {
          select: { userId: true },
          orderBy: { joinedAt: 'asc' },
        },
      },
    });

    if (!chat) {
      return null;
    }

    return {
      id: chat.id,
      type: chat.type,
      name: chat.name,
      directKey: chat.directKey,
      createdAt: chat.createdAt,
      memberIds: chat.members.map((member) => member.userId),
    };
  }

  async findOrCreateDirectChat(
    userAId: string,
    userBId: string,
    directKey: string,
  ): Promise<CreateDirectChatResult> {
    const existing = await this.prisma.chat.findUnique({
      where: { directKey },
      select: { id: true },
    });

    if (existing) {
      return { chatId: existing.id, created: false };
    }

    try {
      const created = await this.prisma.chat.create({
        data: {
          type: 'DIRECT',
          directKey,
          members: {
            create: [{ userId: userAId }, { userId: userBId }],
          },
        },
        select: { id: true },
      });

      return { chatId: created.id, created: true };
    } catch (error) {
      // Handle race condition where two concurrent requests try to insert the same directKey.
      if (isUniqueConstraintError(error)) {
        const winner = await this.prisma.chat.findUnique({
          where: { directKey },
          select: { id: true },
        });
        if (winner) {
          return { chatId: winner.id, created: false };
        }
      }
      throw error;
    }
  }
}
