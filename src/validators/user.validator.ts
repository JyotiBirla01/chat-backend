import { z } from 'zod';

export const userIdParamsSchema = z.object({
  userId: z
    .string({ required_error: 'userId is required', invalid_type_error: 'userId must be a string' })
    .trim()
    .min(1, 'userId must not be empty')
    .max(128, 'userId must be at most 128 characters'),
});

export type UserIdParams = z.infer<typeof userIdParamsSchema>;
