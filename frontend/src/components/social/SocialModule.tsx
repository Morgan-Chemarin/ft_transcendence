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
        className="fixed top-1/2 right-0 z-40 -translate-y-1/2 rounded-l-xl bg-slate-800 border border-r-0 border-white/20 px-3 py-4 text-sm font-semibold text-white shadow-lg hover:bg-indigo-600"
      >
        {isOpen ? "✕" : "👥 Social"}
      </button>

      <aside
        className={
          "fixed top-24 right-0 z-40 h-[calc(100vh-6rem)] w-80 sm:w-96 border-l border-t border-white/10 bg-slate-900 p-4 shadow-2xl transition-transform duration-200 " +
          (isOpen ? "translate-x-0" : "translate-x-full")
        }
      >
        <div className="flex h-full flex-col">

          {/* bouton pour fermer */}
          <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-3">
            <h2 className="text-lg font-bold text-white">Social</h2>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-gray-400 hover:text-white text-sm"
            >
              Fermer ✕
            </button>
          </div>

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