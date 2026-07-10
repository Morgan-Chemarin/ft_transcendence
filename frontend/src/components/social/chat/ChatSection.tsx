export type MessageStatus = "sending" | "sent" | "failed";

export type Conversation = {
  friendId: number;
  friendName: string;
  lastMessage: string;
  lastAt: string | null;
  unreadCount: number;
  online: boolean;
};

export type Message = {
  id: number;
  friendId: number;
  senderId: number;
  content: string;
  createdAt: string;
  status: MessageStatus;
};

export function ChatSection(): JSX.Element {

	return (
		<div className="w-full max-w-md mt-10">
			<h2 className="text-xl font-semibold mb-3">Amis</h2>
	
		</div>
	);
}