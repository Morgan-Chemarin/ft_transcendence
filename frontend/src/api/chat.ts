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

// laffichage initial des amis, conversation et historique de discussion avec REST
export async function listConversations(): Promise<Conversation[]> {
  await wait(250);
  return [...mockConversations].sort((a, b) => {
	const aTime = a.lastAt ? Date.parse(a.lastAt) : 0;
	const bTime = b.lastAt ? Date.parse(b.lastAt) : 0;
	return bTime - aTime;
  });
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