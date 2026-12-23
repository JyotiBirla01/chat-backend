export type ChatType = 'DIRECT' | 'GROUP';

export interface UserSummary {
  id: string;
  name: string;
  createdAt: Date;
}

export interface ChatRecord {
  id: string;
  type: ChatType;
  name: string | null;
  directKey: string | null;
  createdAt: Date;
  memberIds: string[];
}

export interface CreateDirectChatResult {
  chatId: string;
  created: boolean;
}

export interface MessageDTO {
  id: string;
  senderId: string;
  text: string;
  createdAt: string;
  readBy: Record<string, string>;
}

export interface PaginatedMessagesResponse {
  messages: MessageDTO[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface MarkReadResponse {
  chatId: string;
  messageId: string;
  userId: string;
  readAt: string;
  alreadyRead: boolean;
}

export interface UpdateLastSeenResponse {
  chatId: string;
  userId: string;
  lastSeenMessageId: string;
  lastSeenMessageAt: string;
  updated: boolean;
}

export interface UserChatItemDTO {
  id: string;
  type: ChatType;
  name: string | null;
  createdAt: string;
  memberIds: string[];
}

export interface UserChatsResponse {
  userId: string;
  chats: UserChatItemDTO[];
}

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
