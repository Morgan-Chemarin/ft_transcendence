import { useState } from "react";
import { FriendSection } from "./friends/FriendSection";
import { ChatSection } from "./chat/ChatSection";

type SocialTab = "friends" | "chats" | "requests";

export function SocialModule(): JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SocialTab>("friends");
  const [chatTargetFriendId, setChatTargetFriendId] = useState<number | null>(null);

  const handleOpenChat = (friendId: number) => {
    setChatTargetFriendId(friendId);
    setActiveTab("chats");
    setIsOpen(true);
  };

  const tabClass = (tab: SocialTab) =>
    "px-3 py-1.5 rounded-lg text-sm font-medium border " +
    (activeTab === tab
      ? "bg-indigo-600 text-white border-indigo-500"
      : "bg-white/5 text-gray-300 border-white/10 hover:bg-white/10");

  return (
    <>
      {/* bouton open/close socialModule */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={
          "fixed z-[600] bg-slate-800 border border-white/20 text-sm font-semibold text-white shadow-lg hover:bg-indigo-600 " +
          "bottom-4 right-4 rounded-xl px-4 py-3 " +
          "md:bottom-auto md:top-1/2 md:right-0 md:-translate-y-1/2 md:rounded-l-xl md:rounded-r-none md:border-r-0 md:px-3 md:py-4 "
        }
      >
        {isOpen ? "✕" : "👥"}
      </button>

      <aside
        className={
          "bg-primary shadow-2xl transition-transform duration-300 " +
          "fixed z-[60] inset-0 h-dvh w-screen border-0 " +
          "md:absolute md:z-[40] md:inset-y-0 md:left-auto md:right-0 md:w-96 md:h-full md:border-l md:border-slate-800 " +
          (isOpen ? "translate-x-0" : "translate-x-full")
        }
      >
        <div className="flex h-full flex-col items-center">

          <h2 className="text-3xl text-center p-4">Social</h2>

          {/* pour changer d'onglet */}
          <div className="mb-4 flex gap-2">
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

          {/* afficher l'onglet actif */}
          <div className="flex-1 overflow-y-auto pr-1">
            {activeTab === "friends" && <FriendSection view="friends" onOpenChat={handleOpenChat} />}
            {activeTab === "chats" && <ChatSection forcedFriendId={chatTargetFriendId} />}
            {activeTab === "requests" && <FriendSection view="requests" />}
          </div>

        </div>
      </aside>
    </>
  );
}