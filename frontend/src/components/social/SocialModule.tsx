import { useState } from "react";
import { FriendSection } from "./friends/FriendSection";
import { ChatSection } from "./chat/ChatSection";

type SocialTab = "friends" | "chats" | "requests";

export function SocialModule(): JSX.Element {
  const [activeTab, setActiveTab] = useState<SocialTab>("friends");
  const [chatTargetFriendId, setChatTargetFriendId] = useState<number | null>(null);

  const handleOpenChat = (friendId: number) => {
    setChatTargetFriendId(friendId);
    setActiveTab("chats");
  };

  const tabClass = (tab: SocialTab) =>
    "px-4 py-2 rounded-lg text-sm font-medium transition-colors border " +
    (activeTab === tab
      ? "bg-primary-foreground text-primary border-primary-foreground"
      : "bg-secondary text-secondary-foreground border-white/10 hover:border-primary-foreground/40 hover:bg-white/5");

  return (
    <section className="w-full max-w-4xl mt-10 rounded-2xl border border-white/10 bg-secondary/80 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-xl font-semibold text-secondary-foreground">Social</h2>
        <div className="h-px flex-1 bg-white/10" />
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        <button type="button" className={tabClass("friends")} onClick={() => setActiveTab("friends")}>
          Amis
        </button>
        <button type="button" className={tabClass("chats")} onClick={() => setActiveTab("chats")}>
          Chats
        </button>
        <button type="button" className={tabClass("requests")} onClick={() => setActiveTab("requests")}>
          Demandes
        </button>
      </div>

      {activeTab === "friends" && <FriendSection view="friends" onOpenChat={handleOpenChat} />}
      {activeTab === "chats" && <ChatSection forcedFriendId={chatTargetFriendId} />}
      {activeTab === "requests" && <FriendSection view="requests" />}
    </section>
  );
}