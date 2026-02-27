"use client";

import { useUser, UserButton } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { useEffect, useState, useRef } from "react";
import { Id } from "../convex/_generated/dataModel";

export default function Home() {
  const { user, isLoaded } = useUser();

  const [selectedConversation, setSelectedConversation] =
    useState<Id<"conversations"> | null>(null);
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

  // 🔎 Filter users by search
  const filteredUsers =
    users?.filter((u) =>
      u.name
        .toLowerCase()
        .includes(searchTerm.toLowerCase())
    ) ?? [];

  return (
    <div className="h-screen flex flex-col md:flex-row">

      {/* SIDEBAR */}
      <div
        className={`
          w-full md:w-1/3 border-r p-6 overflow-y-auto
          ${selectedConversation ? "hidden md:block" : "block"}
        `}
      >
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">
            Chats
          </h2>
          <UserButton afterSignOutUrl="/sign-in" />
        </div>

        {/* 🔎 SEARCH BAR */}
        <input
          type="text"
          placeholder="Search users..."
          value={searchTerm}
          onChange={(e) =>
            setSearchTerm(e.target.value)
          }
          className="w-full border p-2 rounded mb-4"
        />

        {users === undefined && <p>Loading...</p>}

        {filteredUsers.length === 0 && (
          <p className="text-gray-400">
            No users found
          </p>
        )}

        <div className="space-y-3">
          {filteredUsers.map((u) => (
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
              }}
              className={`p-3 border rounded-lg cursor-pointer hover:bg-gray-100 ${
                selectedConversation
                  ? ""
                  : ""
              }`}
            >
              <p className="font-medium">
                {u.name}
              </p>
              <p className="text-sm text-gray-500">
                {u.email}
              </p>
            </div>
          ))}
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

            <div className="flex-1 overflow-y-auto border rounded p-4 bg-gray-50 space-y-4">
              {messages === undefined && <p>Loading...</p>}

              {messages && messages.length === 0 && (
                <p className="text-center text-gray-400">
                  Start the conversation 👋
                </p>
              )}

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
                      className={`p-3 rounded-lg max-w-xs ${
                        isMe
                          ? "bg-blue-500 text-white"
                          : "bg-gray-200"
                      }`}
                    >
                      {msg.body}
                    </div>

                    <span className="text-xs text-gray-500 mt-1">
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
                className="flex-1 border p-2 rounded"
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
                className="bg-blue-500 text-white px-4 rounded"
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