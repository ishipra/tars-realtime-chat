"use client";

import { useUser, UserButton } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { Id } from "../convex/_generated/dataModel";
import { useEffect, useState, useRef } from "react";

export default function Home() {
  const { user, isLoaded } = useUser();

  const [selectedConversation, setSelectedConversation] =
    useState<Id<"conversations"> | null>(null);
  const [selectedUserId, setSelectedUserId] =
    useState<Id<"users"> | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const createUser = useMutation(api.users.createUser);
  const getOrCreateConversation =
    useMutation(api.conversations.getOrCreateConversation);
  const sendMessage = useMutation(api.messages.sendMessage);

  const currentUser = useQuery(
    api.users.getCurrentUser,
    user ? { clerkId: user.id } : "skip"
  );

  const users = useQuery(
    api.users.getUsers,
    user ? { clerkId: user.id } : "skip"
  );

  const messages = useQuery(
    api.messages.getMessages,
    selectedConversation
      ? { conversationId: selectedConversation }
      : "skip"
  );

  useEffect(() => {
    if (!isLoaded || !user) return;

    createUser({
      clerkId: user.id,
      name: user.fullName ?? "No Name",
      email:
        user.primaryEmailAddress?.emailAddress ?? "",
      imageUrl: user.imageUrl,
    });
  }, [user, isLoaded, createUser]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  function formatTimestamp(timestamp: number) {
    const date = new Date(timestamp);
    const now = new Date();

    const isToday =
      date.toDateString() === now.toDateString();
    const isSameYear =
      date.getFullYear() === now.getFullYear();

    if (isToday) {
      return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    }

    if (isSameYear) {
      return (
        date.toLocaleDateString([], {
          month: "short",
          day: "numeric",
        }) +
        ", " +
        date.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    }

    return (
      date.toLocaleDateString([], {
        year: "numeric",
        month: "short",
        day: "numeric",
      }) +
      ", " +
      date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    );
  }

  if (!isLoaded) return <div>Loading...</div>;

  if (!user) {
    window.location.href = "/sign-in";
    return null;
  }

  const filteredUsers =
    users?.filter((u) =>
      u.name.toLowerCase().includes(searchTerm.toLowerCase())
    ) ?? [];

  const lastMessage =
    messages && messages.length > 0
      ? messages[messages.length - 1]
      : null;

  return (
    <div className="h-screen flex flex-col md:flex-row bg-gray-100">

      {/* SIDEBAR */}
      <div
        className={`
          w-full md:w-1/3 bg-white border-r p-6 overflow-y-auto shadow-sm
          ${selectedConversation ? "hidden md:block" : "block"}
        `}
      >
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-gray-800">
            Chats
          </h2>
          <UserButton afterSignOutUrl="/sign-in" />
        </div>

        <input
          type="text"
          placeholder="Search users..."
          value={searchTerm}
          onChange={(e) =>
            setSearchTerm(e.target.value)
          }
          className="w-full border p-2 rounded mb-4 focus:outline-none focus:ring-2 focus:ring-blue-400"
        />

        <div className="space-y-2">
          {filteredUsers.map((u) => {
            const isSelected =
              selectedUserId === u._id;

            return (
              <div
                key={u._id}
                onClick={async () => {
                  if (!currentUser) return;

                  const conversationId =
                    await getOrCreateConversation({
                      user1: currentUser._id,
                      user2: u._id,
                    });

                  setSelectedConversation(conversationId);
                  setSelectedUserId(u._id);
                }}
                className={`p-3 rounded-lg cursor-pointer transition-all
                  ${
                    isSelected
                      ? "bg-blue-100 border border-blue-400"
                      : "hover:bg-gray-100"
                  }
                `}
              >
                <div className="flex justify-between items-center">
                  <p className="font-medium text-gray-800">
                    {u.name}
                  </p>

                  {/* UNREAD BADGE (visual only) */}
                  {isSelected === false && lastMessage && (
                    <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                      New
                    </span>
                  )}
                </div>

                <p className="text-xs text-gray-500 truncate">
                  {isSelected && lastMessage
                    ? lastMessage.body
                    : u.email}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* CHAT AREA */}
      <div
        className={`
          flex-1 flex flex-col p-6
          ${selectedConversation ? "block" : "hidden md:flex"}
        `}
      >
        {!selectedConversation && (
          <div className="flex items-center justify-center h-full text-gray-400">
            Select a conversation
          </div>
        )}

        {selectedConversation && currentUser && (
          <>
            <button
              onClick={() =>
                setSelectedConversation(null)
              }
              className="md:hidden mb-4 text-blue-500"
            >
              ← Back
            </button>

            <div className="flex-1 overflow-y-auto rounded-lg p-4 bg-white shadow space-y-4">
              {messages?.map((msg) => {
                const isMe =
                  msg.senderId === currentUser._id;

                return (
                  <div
                    key={msg._id}
                    className={`flex flex-col ${
                      isMe
                        ? "items-end"
                        : "items-start"
                    }`}
                  >
                    <div
                      className={`px-4 py-2 rounded-2xl max-w-xs shadow-sm ${
                        isMe
                          ? "bg-blue-500 text-white"
                          : "bg-gray-200"
                      }`}
                    >
                      {msg.body}
                    </div>

                    <span className="text-xs text-gray-400 mt-1">
                      {formatTimestamp(
                        msg.createdAt
                      )}
                    </span>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <div className="flex gap-2 mt-4">
              <input
                type="text"
                value={newMessage}
                onChange={(e) =>
                  setNewMessage(e.target.value)
                }
                className="flex-1 border p-2 rounded focus:outline-none focus:ring-2 focus:ring-blue-400"
                placeholder="Type a message..."
              />

              <button
                onClick={async () => {
                  if (!newMessage.trim())
                    return;

                  await sendMessage({
                    conversationId:
                      selectedConversation,
                    senderId:
                      currentUser._id,
                    body: newMessage,
                  });

                  setNewMessage("");
                }}
                className="bg-blue-500 hover:bg-blue-600 text-white px-4 rounded transition"
              >
                Send
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}