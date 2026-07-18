import type { UIChatMessage } from "../social.types";

type ChatMessageListProps = {
  messages: UIChatMessage[];
  loading: boolean;
  userId?: number;
};

export function ChatMessageList({ messages, loading, userId }: ChatMessageListProps) {
  if (loading)
    return <p className="text-gray-400">Chargement des messages...</p>;
  if (messages.length === 0)
    return <p className="text-gray-400">Pas encore de messages.</p>;
  return (
    <div className="rounded-lg bg-black/20 p-4 mt-4">
      <div className="flex flex-col gap-2">
        {messages.map((message) => {
          
          const isMyMessage = message.senderId === userId;

          return (
            <div key={message.id} className="rounded-lg bg-white/10 px-3 py-2 text-sm text-white">
              <p>{message.content}</p>
              
              <div className="mt-1 flex items-center gap-2 text-xs text-gray-400">
                <p>{new Date(message.createdAt).toLocaleTimeString()}</p>
                
                {isMyMessage && (
                  <span>
                    {message.status === "sending" && "🕒"}
                    {message.status === "sent" && "✓"}
                    {message.status === "read" && <span className="text-blue-400">✓✓</span>}
                    {message.status === "failed" && <span className="text-red-400">❌</span>}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}