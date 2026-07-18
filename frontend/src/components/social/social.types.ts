export type GameInvitation = {
  gameId: number;
  fromUserId: number;
  fromUsername: string;
};

export type SocialTab = "friends" | "chats";

//! CHAT

// fromat brut envoyé par le back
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

export type MessageStatus = "sending" | "sent" | "failed" | "read";

export type UIChatMessage = ChatMessage & { 
  status: MessageStatus;
};


//! FRIEND
