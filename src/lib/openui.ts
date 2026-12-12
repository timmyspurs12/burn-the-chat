import { OpenUIClient } from "@openuidev/server";

/**
 * The OpenUI Gateway client for server-side tool routes (e.g. the agent's
 * gateway search tools). Reads THESYS_API_KEY server-side; APP_ID separates this
 * app's resources from other apps on the same key. No conversations are stored or
 * owned anywhere in this app — see src/app/api/chat/route.ts.
 */
export const openui = new OpenUIClient({ appId: process.env.APP_ID || undefined });
