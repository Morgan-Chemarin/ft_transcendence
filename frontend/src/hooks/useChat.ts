import { useState, useEffect } from "react";
import {
  getConversation,
  sendMessage,
  blockUser,
  unblockUser,
  getBlockStatus,
  markAsRead,
} from "../api/chat";
import type { ChatMessage, UIChatMessage } from "../components/social/social.types";

export function useChat(selectedFriendId: number | null, accessToken: string | null, socket: any) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // afficher les messages de la discussion
  const [messages, setMessages] = useState<UIChatMessage[]>([]);

  const [isBlockedByMe, setIsBlockedByMe] = useState(false);
  const [amIBlocked, setAmIBlocked] = useState(false);

  const [isFriendTyping, setIsFriendTyping] = useState(false);

  const toUIChatMessage = (dto: ChatMessage): UIChatMessage => ({
    ...dto,
    status: dto.readAt ? "read" : "sent",
  });

  useEffect(() => {
    if (!selectedFriendId || !accessToken) {
      setMessages([]);
      return;
    }

    let cancelled = false;

	// pour afficher les conversations
    async function loadConversation() {
      setLoading(true);
      setError(null);
      try {
        const data = await getConversation(accessToken as string, selectedFriendId as number);
        const blockStatus = await getBlockStatus(accessToken as string, selectedFriendId as number);
        
        if (cancelled) return;

        setIsBlockedByMe(!!blockStatus.blockedByMe);
        setAmIBlocked(!!blockStatus.blockedByThem);

        const conversationMapped = data.messages
          .map((m: any) => toUIChatMessage(m))
          .sort((a: any, b: any) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
          
        setMessages(conversationMapped);

        // dans son propre try/catch pour afficher la discussion meme si markAsRead retourne une erreur
        try {
          await markAsRead(accessToken as string, selectedFriendId as number);
        } catch (readError) {
          console.warn("markAsRead failed", readError);
        }
      } catch (e) {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "Erreur chargement chat");
      } finally {
        if (!cancelled)
          setLoading(false);
      }
    }
    loadConversation();

    return () => {
		cancelled = true;
	};
  }, [selectedFriendId, accessToken]);

  // reset isTyping quand on change de conversation
  useEffect(() => {
    setIsFriendTyping(false);
  }, [selectedFriendId]);

  // useEffect for on ws ( pour recevoir socket)
  useEffect(() => {
    if (!socket || !selectedFriendId || !accessToken) return;

    // quand on recoit un msg
    const msg = async (dto: ChatMessage) => {
      if (dto.senderId !== selectedFriendId && dto.recipientId !== selectedFriendId)
		    return;
      setMessages((prev) => [...prev, toUIChatMessage(dto)]);

      if (dto.senderId === selectedFriendId) {
        try {
          await markAsRead(accessToken, selectedFriendId);
        } catch (e) {
          console.warn("Erreur auto-read", e);
        }
      }
    };

    const onBlocked = (dto: { blockedBy: number }) => {
      if (dto.blockedBy === selectedFriendId) 
		    setAmIBlocked(true);
    };

    const onUnblocked = (dto: { unblockedBy: number }) => {
      if (dto.unblockedBy === selectedFriendId)
		    setAmIBlocked(false);
    };

    const onUserTyping = (dto: { userId: number }) => {
      if (dto.userId === selectedFriendId)
		    setIsFriendTyping(true);
    };

    const onUserStopTyping = (dto: { userId: number }) => {
      if (dto.userId === selectedFriendId)
		    setIsFriendTyping(false);
    };
	
    const onMessageRead = (dto: { readerId: number; readAt: string }) => {
      if (dto.readerId === selectedFriendId)
        setMessages((prev) => 
          prev.map((m) => 
            m.senderId !== selectedFriendId && !m.readAt
                ? { ...m, readAt: dto.readAt, status: "read" }
                : m
          )
      );
    };

    // new_message
    // user_blocked
    // user_unblocked
    // user_typing
    // user_stop_typing
    // message_read

    socket.on("new_message", msg);
    socket.on("user_blocked", onBlocked);
    socket.on("user_unblocked", onUnblocked);
    socket.on("user_typing", onUserTyping);
    socket.on("user_stop_typing", onUserStopTyping);
    socket.on("messages_read", onMessageRead);

    return () => {
      socket.off("new_message", msg);
      socket.off("user_blocked", onBlocked);
      socket.off("user_unblocked", onUnblocked);
      socket.off("user_typing", onUserTyping);
      socket.off("user_stop_typing", onUserStopTyping);
      socket.off("messages_read", onMessageRead);
    };
  }, [socket, selectedFriendId, accessToken]); //! selectefFriendId ?

  // handle chat
  const onSendMessage = async (content: string) => {
    if (!selectedFriendId || !accessToken) return;
    const dto = await sendMessage(accessToken, selectedFriendId, content);
    setMessages((prev) => [...prev, toUIChatMessage(dto)]);
  };

  const onBlockClick = async () => {
    if (!selectedFriendId || !accessToken)
		return;
    await blockUser(accessToken, selectedFriendId);
    setIsBlockedByMe(true);
  };

  const onUnblockClick = async () => {
    if (!selectedFriendId || !accessToken)
		return;
    await unblockUser(accessToken, selectedFriendId);
    setIsBlockedByMe(false);
  };

  return {
    loading,
    error,
    setError,
    messages,
    isBlockedByMe,
    amIBlocked,
    isFriendTyping,
    onSendMessage,
    onBlockClick,
    onUnblockClick
  };
}