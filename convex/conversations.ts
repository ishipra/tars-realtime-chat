import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

/*
  Create or get existing conversation
*/
export const getOrCreateConversation = mutation({
  args: {
    user1: v.id("users"),
    user2: v.id("users"),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("conversations")
      .collect();

    const found = existing.find(
      (c) =>
        c.members.includes(args.user1) &&
        c.members.includes(args.user2)
    );

    if (found) return found._id;

    return await ctx.db.insert("conversations", {
      members: [args.user1, args.user2],
      updatedAt: Date.now(),
    });
  },
});