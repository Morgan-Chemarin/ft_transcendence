import type { Message } from "./ChatSection";

type ChatMessageListProps = {
  messages: Message[];
  loading: boolean;
};

export function ChatMessageList({ messages, loading }: ChatMessageListProps) {
  if (loading)
    return <p className="text-gray-400">Chargement des messages...</p>;
  if (messages.length === 0)
    return <p className="text-gray-400">Pas encore de messages.</p>;

  return (
    <div className="rounded-lg bg-black/20 p-4 mt-4">
      <div className="flex flex-col gap-2">
        {messages.map((message) => (
          <div key={message.id} className="rounded-lg bg-white/10 px-3 py-2 text-sm text-white">
            <p>{message.content}</p>
            <p className="mt-1 text-xs text-gray-400">
              {new Date(message.createdAt).toLocaleTimeString()}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}