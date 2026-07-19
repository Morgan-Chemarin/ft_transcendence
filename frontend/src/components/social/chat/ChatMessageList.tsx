import type { UIChatMessage } from "../social.types";

type ChatMessageListProps = {
  messages: UIChatMessage[];
  loading: boolean;
  userId?: number;
};

export function ChatMessageList({ messages, loading, userId }: ChatMessageListProps) {
  myAvatarUrl?: string | null;
  friendAvatarUrl?: string | null;
  myUsername?: string | null;
  friendUsername?: string | null;
};

export function ChatMessageList({ messages, loading, userId, myAvatarUrl, friendAvatarUrl, myUsername, friendUsername }: ChatMessageListProps) {
  if (loading)
    return <p className="text-gray-400">Chargement des messages...</p>;
  if (messages.length === 0)
    return <p className="text-gray-400">Pas encore de messages.</p>;

  return (
    <div className="rounded-lg p-4 mt-4 h-full overflow-y-auto">
      <div className="flex flex-col gap-4">
        {messages.map((message) => {
          
          const isMyMessage = message.senderId === userId;

          const avatarUrl = isMyMessage ? myAvatarUrl : friendAvatarUrl;
          const imgSrc = `/users/${message.senderId}/avatar?v=${avatarUrl ?? 'default'}`;
          const senderUsername = (isMyMessage ? myUsername : friendUsername) ?? message.sender.username;

          const sendTime = new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const readTime = message.readAt ? new Date(message.readAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;

          return (
            <div 
              key={message.id} 
              className={`flex w-full ${isMyMessage ? "justify-end" : "justify-start"}`}
            >
              <div className={`flex max-w-[85%] gap-2 ${isMyMessage ? "flex-row-reverse" : "flex-row"}`}>
                
                <div className="flex-shrink-0 mt-auto">
                  {message.sender.avatarUrl ? (
                    <img 
                      src={`/users/${message.senderId}/avatar`} 
                      alt={message.sender.username} 
                      className="h-8 w-8 rounded-full object-cover border border-white/10" 
                    />
                  ) : (
                    <div className="h-8 w-8 rounded-full bg-gray-600 flex items-center justify-center text-xs text-white font-bold">
                      {message.sender.username}
                    <img
                      src={imgSrc}
                      alt={senderUsername}
                      className="h-8 w-8 rounded-full object-cover border border-white/10"
                    />
                  ) : (
                    <div className="h-8 w-8 rounded-full bg-gray-600 flex items-center justify-center text-xs text-white font-bold">
                      {senderUsername}
                    </div>
                  )}
                </div>

                <div className={`flex flex-col ${isMyMessage ? "items-end" : "items-start"}`}>
                  <span className="text-xs text-gray-400 mb-1 ml-1 mr-1">
                    {message.sender.username}
                    {senderUsername}
                  </span>
                  
                  <div className={`rounded-2xl px-4 py-2 text-sm text-white shadow-sm ${
                    isMyMessage 
                      ? "bg-indigo-600 rounded-br-none" 
                      : "bg-white/10 rounded-bl-none"
                  }`}>
                    <p>{message.content}</p>
                  </div>
                  
                  <div className="mt-1 flex items-center gap-1 text-[10px] text-gray-400">
                    <span>{sendTime}</span>
                    {isMyMessage && (
                      <span className="ml-1">
                        {message.status === "sending" && "🕒"}
                        {message.status === "sent" && "✓"}
                        {message.status === "read" && (
                          <span className="text-blue-400 flex items-center gap-1">
                            ✓✓ 
                            {readTime && <span className="text-gray-500 text-[9px] font-medium">(lu à {readTime})</span>}
                          </span>
                        )}
                        {message.status === "failed" && <span className="text-red-400">❌</span>}
                      </span>
                    )}
                  </div>
                </div>

              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}