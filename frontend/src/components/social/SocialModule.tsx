import { useState } from "react";
import { SocialSection } from "./SocialSection";
import { ChatSection } from "./chat/ChatSection";

type SocialTab = "friends" | "chats" | "requests";

export function SocialModule(): JSX.Element {
  const [activeTab, setActiveTab] = useState<SocialTab>("friends");
  const [chatTargetFriendId, setChatTargetFriendId] = useState<number | null>(null);

  const handleOpenChat = (friendId: number) => {
    setChatTargetFriendId(friendId);
    setActiveTab("chats");
  };

  return (
    <section>
      <h2>Social</h2>

      <div>
        <button
          type="button"
          onClick={() => setActiveTab("friends")}
        >
          Amis
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("chats")}
        >
          Chats
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("requests")}
        >
          Demandes
        </button>
      </div>

      {activeTab === "friends" && 
	  	<SocialSection view="friends" onOpenChat={handleOpenChat}/>
	  }

      {activeTab === "chats" &&
	    <ChatSection forcedFriendId={chatTargetFriendId}/>
	  }

      {activeTab === "requests" &&
	    <SocialSection view="requests" />
	  }

    </section>
  );
}