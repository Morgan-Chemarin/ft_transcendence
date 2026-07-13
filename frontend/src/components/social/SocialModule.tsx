import { useState } from "react";
import { SocialSection } from "./SocialSection";
import { ChatSection } from "./chat/ChatSection";

type SocialTab = "friends" | "chats" | "requests";

export function SocialModule(): JSX.Element {
  const [activeTab, setActiveTab] = useState<SocialTab>("friends");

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

      {activeTab === "friends" && <SocialSection />}
      {activeTab === "chats" && <ChatSection />}
      {activeTab === "requests" && <h1>Test</h1>}

    </section>
  );
}