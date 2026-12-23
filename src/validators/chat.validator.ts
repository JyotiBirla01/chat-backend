import { z } from 'zod';

export const MAX_MESSAGE_LENGTH = 2000;
export const DEFAULT_MESSAGES_LIMIT = 50;
export const MAX_MESSAGES_LIMIT = 100;

const nonEmptyIdSchema = z
  .string({ required_error: 'ID is required', invalid_type_error: 'ID must be a string' })
  .trim()
  .min(1, 'ID must not be empty')
  .max(128, 'ID must be at most 128 characters');

export const createChatSchema = z
  .object({
    userAId: nonEmptyIdSchema,
    userBId: nonEmptyIdSchema,
  })
  .refine((data) => data.userAId !== data.userBId, {
    message: 'userAId and userBId must be different',
    path: ['userBId'],
  });

export const chatIdParamsSchema = z.object({
  chatId: nonEmptyIdSchema,
});

export const messageIdParamsSchema = z.object({
  chatId: nonEmptyIdSchema,
  messageId: nonEmptyIdSchema,
});

export const sendMessageBodySchema = z.object({
  senderId: nonEmptyIdSchema,
  text: z
    .string({ required_error: 'text is required', invalid_type_error: 'text must be a string' })
    .trim()
    .min(1, 'Message text must not be empty')
    .max(MAX_MESSAGE_LENGTH, `Message text must be at most ${MAX_MESSAGE_LENGTH} characters`),
});

export const getMessagesQuerySchema = z.object({
  limit: z.coerce
    .number({ invalid_type_error: 'limit must be a number' })
    .int('limit must be an integer')
    .min(1, 'limit must be at least 1')
    .max(MAX_MESSAGES_LIMIT, `limit must be at most ${MAX_MESSAGES_LIMIT}`)
    .default(DEFAULT_MESSAGES_LIMIT),
  before: nonEmptyIdSchema.optional(),
});

export const markReadBodySchema = z.object({
  userId: nonEmptyIdSchema,
});

export const updateLastSeenBodySchema = z.object({
  userId: nonEmptyIdSchema,
  messageId: nonEmptyIdSchema,
});

export type CreateChatBody = z.infer<typeof createChatSchema>;
export type ChatIdParams = z.infer<typeof chatIdParamsSchema>;
export type MessageIdParams = z.infer<typeof messageIdParamsSchema>;
export type SendMessageBody = z.infer<typeof sendMessageBodySchema>;
export type GetMessagesQuery = z.infer<typeof getMessagesQuerySchema>;
export type MarkReadBody = z.infer<typeof markReadBodySchema>;
export type UpdateLastSeenBody = z.infer<typeof updateLastSeenBodySchema>;
