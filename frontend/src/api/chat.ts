import type { Conversation, Message } from "../components/social/chat/ChatSection";

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let mockConversations: Conversation[] = [
  {
    friendId: 2,
    friendName: "mchemari",
    lastMessage: "Tu veux jouer ce soir ?",
    lastAt: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    unreadCount: 1,
    online: true,
  },
  {
    friendId: 3,
    friendName: "jmagand",
    lastMessage: "OK pour demain",
    lastAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    unreadCount: 0,
    online: false,
  },
];

let mockMessagesByFriendId: Record<number, Message[]> = {
  2: [
    {
      id: 1,
      friendId: 2,
      senderId: 2,
      content: "Salut, dispo pour une game ?",
      createdAt: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
      status: "sent",
    },
    {
      id: 2,
      friendId: 2,
      senderId: 1,
      content: "Oui, dans 10 min",
      createdAt: new Date(Date.now() - 1000 * 60 * 7).toISOString(),
      status: "sent",
    },
  ],
  3: [
    {
      id: 3,
      friendId: 3,
      senderId: 3,
      content: "On joue demain ?",
      createdAt: new Date(Date.now() - 1000 * 60 * 50).toISOString(),
      status: "sent",
    },
  ],
};


async function extractError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) return body.message.join(", ");
    if (body.message) return body.message;
  } catch {
    // non-JSON
  }
  return `Erreur ${res.status}`;
}

function getAuthHeaders(token: string): HeadersInit {
  return {
    Authorization: "Bearer " + token,
    "Content-Type": "application/json",
  };
}


export type ChatMessage = {
  id: number;
  content: string;
  createdAt: string;
  readAt: string | null;
  senderId: number;
  recipientId: number;
  sender: {
    id: number;
    username: string;
    avatarUrl: string | null;
  };
};

export type ConversationPage = {
  messages: ChatMessage[];
  total: number;
  limit: number;
  offset: number;
};

// historique de discussion avec REST
export async function getConversation(
  token: string,
  friendId: number,
  limit: number = 50,
  offset: number = 0,
): Promise<ConversationPage> {
  const res = await fetch(
    `/chat/conversation/${friendId}?limit=${limit}&offset=${offset}`,
    { headers: getAuthHeaders(token) },
  );

  if (!res.ok) throw new Error(await extractError(res));
  return (await res.json()) as ConversationPage;
}

export async function listMessages(friendId: number): Promise<Message[]> {
  await wait(200);
  return [...(mockMessagesByFriendId[friendId] ?? [])].sort(
	(a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );
}

// sendMessage et reception en WS
export async function sendMessage(
  friendId: number,
  content: string,
  senderId: number,
): Promise<Message> {
  await wait(180);

  const msg: Message = {
    id: Date.now(),
    friendId,
    senderId,
    content,
    createdAt: new Date().toISOString(),
    status: "sent",
  };

  const existing = mockMessagesByFriendId[friendId] ?? [];
  mockMessagesByFriendId[friendId] = [...existing, msg];

  const conversation = mockConversations.find((c) => c.friendId === friendId);
  if (conversation) {
    conversation.lastMessage = content;
    conversation.lastAt = msg.createdAt;
  }

  return msg;
}