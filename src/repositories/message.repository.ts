import {
  FieldPath,
  FieldValue,
  Timestamp,
  type Firestore,
  type DocumentData,
} from 'firebase-admin/firestore';
import type {
  MarkReadResponse,
  MessageDTO,
  PaginatedMessagesResponse,
  UpdateLastSeenResponse,
} from '../types/api';
import { BadRequestError, NotFoundError } from '../types/errors';

export interface IMessageRepository {
  createMessage(chatId: string, senderId: string, text: string): Promise<MessageDTO>;
  getMessages(
    chatId: string,
    limit: number,
    beforeMessageId?: string,
  ): Promise<PaginatedMessagesResponse>;
  markMessageRead(
    chatId: string,
    messageId: string,
    userId: string,
  ): Promise<MarkReadResponse>;
  updateLastSeen(
    chatId: string,
    userId: string,
    messageId: string,
  ): Promise<UpdateLastSeenResponse>;
}

interface StoredMessage {
  senderId?: unknown;
  text?: unknown;
  createdAt?: unknown;
  readBy?: unknown;
}

interface StoredMemberState {
  lastSeenMessageId?: unknown;
  lastSeenMessageAt?: unknown;
}

function toTimestamp(value: unknown): Timestamp | null {
  return value instanceof Timestamp ? value : null;
}

function compareTimestampAndId(
  timeA: Timestamp,
  idA: string,
  timeB: Timestamp,
  idB: string,
): number {
  if (timeA.seconds !== timeB.seconds) {
    return timeA.seconds - timeB.seconds;
  }
  if (timeA.nanoseconds !== timeB.nanoseconds) {
    return timeA.nanoseconds - timeB.nanoseconds;
  }
  if (idA === idB) {
    return 0;
  }
  return idA > idB ? 1 : -1;
}

function serializeReadBy(rawReadBy: unknown): Record<string, string> {
  if (typeof rawReadBy !== 'object' || rawReadBy === null) {
    return {};
  }

  const result: Record<string, string> = {};
  for (const [uid, value] of Object.entries(rawReadBy as Record<string, unknown>)) {
    const ts = toTimestamp(value);
    if (ts) {
      result[uid] = ts.toDate().toISOString();
    }
  }
  return result;
}

function toMessageDTO(id: string, data: DocumentData): MessageDTO {
  const raw = data as StoredMessage;
  const createdAt = toTimestamp(raw.createdAt);

  return {
    id,
    senderId: typeof raw.senderId === 'string' ? raw.senderId : '',
    text: typeof raw.text === 'string' ? raw.text : '',
    createdAt: createdAt ? createdAt.toDate().toISOString() : new Date(0).toISOString(),
    readBy: serializeReadBy(raw.readBy),
  };
}

export class FirestoreMessageRepository implements IMessageRepository {
  constructor(private readonly db: Firestore) {}

  private messagesCollection(chatId: string) {
    return this.db.collection('chats').doc(chatId).collection('messages');
  }

  private memberDoc(chatId: string, userId: string) {
    return this.db.collection('chats').doc(chatId).collection('members').doc(userId);
  }

  async createMessage(chatId: string, senderId: string, text: string): Promise<MessageDTO> {
    const docRef = this.messagesCollection(chatId).doc();

    await docRef.set({
      senderId,
      text,
      createdAt: FieldValue.serverTimestamp(),
      readBy: {},
    });

    const snapshot = await docRef.get();
    const data = snapshot.data();
    if (!data) {
      throw new Error('Failed to load newly created message');
    }

    return toMessageDTO(snapshot.id, data);
  }

  async getMessages(
    chatId: string,
    limit: number,
    beforeMessageId?: string,
  ): Promise<PaginatedMessagesResponse> {
    const collectionRef = this.messagesCollection(chatId);

    // Fetch newest first with document ID as deterministic tiebreaker.
    // Query limit + 1 to determine hasMore without an extra round trip.
    let query = collectionRef
      .orderBy('createdAt', 'desc')
      .orderBy(FieldPath.documentId(), 'desc');

    if (beforeMessageId) {
      const cursorSnap = await collectionRef.doc(beforeMessageId).get();
      if (!cursorSnap.exists) {
        throw new BadRequestError(`Cursor message '${beforeMessageId}' not found in this chat`);
      }
      query = query.startAfter(cursorSnap);
    }

    const snapshot = await query.limit(limit + 1).get();
    const hasMore = snapshot.docs.length > limit;
    const pageDocs = hasMore ? snapshot.docs.slice(0, limit) : snapshot.docs;

    // Reverse to return messages in chronological order (oldest -> newest).
    const messages = pageDocs
      .map((doc) => toMessageDTO(doc.id, doc.data()))
      .reverse();

    const nextCursor = hasMore && messages.length > 0 ? messages[0].id : null;

    return {
      messages,
      nextCursor,
      hasMore,
    };
  }

  async markMessageRead(
    chatId: string,
    messageId: string,
    userId: string,
  ): Promise<MarkReadResponse> {
    const messageRef = this.messagesCollection(chatId).doc(messageId);

    const outcome = await this.db.runTransaction(async (transaction) => {
      const snap = await transaction.get(messageRef);
      if (!snap.exists) {
        throw new NotFoundError(`Message '${messageId}' not found in chat '${chatId}'`);
      }

      const data = snap.data() as StoredMessage | undefined;
      const readBy =
        data && typeof data.readBy === 'object' && data.readBy !== null
          ? (data.readBy as Record<string, unknown>)
          : {};
      const existingReadAt = toTimestamp(readBy[userId]);

      if (existingReadAt) {
        return {
          alreadyRead: true,
          readAt: existingReadAt.toDate().toISOString(),
        };
      }

      // Use FieldPath so userIds containing '.' are treated as literal map keys.
      transaction.update(messageRef, new FieldPath('readBy', userId), FieldValue.serverTimestamp());

      return {
        alreadyRead: false,
        readAt: null as string | null,
      };
    });

    if (outcome.alreadyRead && outcome.readAt) {
      return {
        chatId,
        messageId,
        userId,
        readAt: outcome.readAt,
        alreadyRead: true,
      };
    }

    // Read back the server-generated timestamp set by the transaction.
    const updatedSnap = await messageRef.get();
    const updatedData = updatedSnap.data() as StoredMessage | undefined;
    const readBy =
      updatedData && typeof updatedData.readBy === 'object' && updatedData.readBy !== null
        ? (updatedData.readBy as Record<string, unknown>)
        : {};
    const serverReadAt = toTimestamp(readBy[userId]);

    return {
      chatId,
      messageId,
      userId,
      readAt: serverReadAt ? serverReadAt.toDate().toISOString() : new Date().toISOString(),
      alreadyRead: false,
    };
  }

  async updateLastSeen(
    chatId: string,
    userId: string,
    messageId: string,
  ): Promise<UpdateLastSeenResponse> {
    const messageRef = this.messagesCollection(chatId).doc(messageId);
    const memberRef = this.memberDoc(chatId, userId);

    return this.db.runTransaction(async (transaction) => {
      const [messageSnap, memberSnap] = await Promise.all([
        transaction.get(messageRef),
        transaction.get(memberRef),
      ]);

      if (!messageSnap.exists) {
        throw new NotFoundError(`Message '${messageId}' not found in chat '${chatId}'`);
      }

      const messageData = messageSnap.data() as StoredMessage | undefined;
      const candidateTime = toTimestamp(messageData?.createdAt);
      if (!candidateTime) {
        throw new Error(`Message '${messageId}' is missing a valid createdAt timestamp`);
      }

      const memberData = memberSnap.exists
        ? (memberSnap.data() as StoredMemberState | undefined)
        : undefined;
      const currentTime = toTimestamp(memberData?.lastSeenMessageAt);
      const currentMessageId =
        typeof memberData?.lastSeenMessageId === 'string'
          ? memberData.lastSeenMessageId
          : null;

      // Never allow last seen to move backwards.
      if (currentTime && currentMessageId) {
        const order = compareTimestampAndId(
          candidateTime,
          messageId,
          currentTime,
          currentMessageId,
        );
        if (order <= 0) {
          return {
            chatId,
            userId,
            lastSeenMessageId: currentMessageId,
            lastSeenMessageAt: currentTime.toDate().toISOString(),
            updated: false,
          };
        }
      }

      transaction.set(
        memberRef,
        {
          lastSeenMessageId: messageId,
          lastSeenMessageAt: candidateTime,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );

      return {
        chatId,
        userId,
        lastSeenMessageId: messageId,
        lastSeenMessageAt: candidateTime.toDate().toISOString(),
        updated: true,
      };
    });
  }
}
