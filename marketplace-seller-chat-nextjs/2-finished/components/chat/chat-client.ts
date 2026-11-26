// The browser's single Sendbird Chat connection and the chat UI state shared by the widget and
// the "Chat with seller" button. Import it from client components only.
//
// source: https://sendbird.com/docs/chat/sdk/v4/javascript/getting-started/send-first-message
//   (SendbirdChat.init({ appId, modules }), GroupChannelModule)
// source: https://sendbird.com/docs/chat/sdk/v4/javascript/application/authenticating-a-user/authentication
//   (sb.connect(userId, token), SessionHandler / onSessionTokenRequired / onSessionClosed /
//   onSessionError, sb.setSessionHandler before connect, sb.disconnect on logout)
// source: @sendbird/chat 4.22.17 lib/__definition.d.ts — SendbirdChatParams.localCacheEnabled (:4838),
//   SendbirdChat.connect (:4395), disconnect (:4411), setSessionHandler (:4431),
//   SessionHandler (:4970), GroupChannelModule.getChannel (:6249)
import { useSyncExternalStore } from "react";

import SendbirdChat, { SessionHandler } from "@sendbird/chat";
import { type GroupChannel, GroupChannelModule, type SendbirdGroupChat } from "@sendbird/chat/groupChannel";

import { SENDBIRD_APP_ID } from "@/lib/chat/config";

export type ChatStatus = "idle" | "connecting" | "connected" | "error";

export type ChatState = {
  status: ChatStatus;
  userId: string | null;
  error: string | null;
  // Whether the widget panel is open.
  open: boolean;
  // The conversation shown in the widget, if any.
  activeChannel: GroupChannel | null;
};

const INITIAL_STATE: ChatState = { status: "idle", userId: null, error: null, open: false, activeChannel: null };

let state: ChatState = INITIAL_STATE;
const listeners = new Set<() => void>();

function setState(patch: Partial<ChatState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useChatState(): ChatState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => INITIAL_STATE,
  );
}

// One SDK instance for the whole tab, created on first use in the browser (never during
// server rendering). Local caching stays off.
let sbInstance: SendbirdGroupChat | null = null;

export function getSendbird(): SendbirdGroupChat {
  if (!sbInstance) {
    if (!SENDBIRD_APP_ID) throw new Error("NEXT_PUBLIC_SENDBIRD_APP_ID is not set.");
    sbInstance = SendbirdChat.init({
      appId: SENDBIRD_APP_ID,
      modules: [new GroupChannelModule()],
      localCacheEnabled: false,
    }) as SendbirdGroupChat;
  }
  return sbInstance;
}

// Every start and stop bumps the generation. Work that finishes for an older generation
// (a token request, a connect) is dropped, so a logout during "connecting" wins.
let generation = 0;
let tokenAbort: AbortController | null = null;
let connecting: Promise<void> | null = null;
let disconnecting: Promise<void> = Promise.resolve();

class NotSignedInError extends Error {}

// Asks our server for a session token for the signed-in user. Resolves null when the
// session cookie is gone (logged out).
async function fetchSessionToken(signal: AbortSignal): Promise<{ userId: string; token: string } | null> {
  const response = await fetch("/api/chat/token", { method: "POST", signal, cache: "no-store" });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`Chat token request failed (${response.status}).`);
  const body = (await response.json()) as { userId: string; token: string };
  return { userId: body.userId, token: body.token };
}

function isAbort(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

// Connects the signed-in user. Call it only for a signed-in user: logged-out pages never
// call the token endpoint.
export function startChat(userId: string): void {
  if (state.userId === userId && (state.status === "connecting" || state.status === "connected")) return;
  // Another user's connection (or a failed one) is closed first.
  if (state.status !== "idle") void stopChat();

  const myGeneration = ++generation;
  tokenAbort?.abort();
  const abort = new AbortController();
  tokenAbort = abort;
  setState({ ...INITIAL_STATE, status: "connecting", userId });

  connecting = (async () => {
    try {
      const issued = await fetchSessionToken(abort.signal);
      if (myGeneration !== generation) return;
      if (!issued || issued.userId !== userId) throw new NotSignedInError("You are signed out.");

      // A logout that is still disconnecting finishes before the next connect starts.
      await disconnecting;
      if (myGeneration !== generation) return;

      const sb = getSendbird();
      // The session handler is registered before connect.
      sb.setSessionHandler(createSessionHandler(myGeneration, userId));
      await sb.connect(userId, issued.token);

      if (myGeneration !== generation) {
        // Logged out (or switched user) while connecting: do not stay connected.
        await sb.disconnect().catch(() => undefined);
        return;
      }
      setState({ status: "connected", error: null });
    } catch (error) {
      if (myGeneration !== generation || isAbort(error)) return;
      setState({
        status: "error",
        error: error instanceof NotSignedInError ? error.message : "Chat could not connect. Try reloading the page.",
      });
    }
  })();
}

function createSessionHandler(myGeneration: number, userId: string): SessionHandler {
  return new SessionHandler({
    // Called only when the session token expired or was revoked.
    onSessionTokenRequired: (resolve, reject) => {
      if (myGeneration !== generation || !tokenAbort) {
        resolve(null);
        return;
      }
      fetchSessionToken(tokenAbort.signal)
        .then((issued) => resolve(myGeneration === generation && issued?.userId === userId ? issued.token : null))
        .catch((error: unknown) => (isAbort(error) ? resolve(null) : reject(error as Error)));
    },
    onSessionClosed: () => {
      if (myGeneration !== generation) return;
      void stopChat().then(() => setState({ status: "error", error: "Your chat session ended. Reload the page." }));
    },
    onSessionError: (error) => {
      console.warn("Sendbird session refresh failed:", error.message);
    },
  });
}

// Closes the connection: on logout, and when the widget unmounts. Safe to call at any time,
// including while the token request or connect is still pending.
export function stopChat(): Promise<void> {
  generation++;
  tokenAbort?.abort();
  tokenAbort = null;
  connecting = null;
  setState(INITIAL_STATE);

  const sb = sbInstance;
  if (!sb) return disconnecting;
  disconnecting = disconnecting.then(() => sb.disconnect().catch(() => undefined));
  return disconnecting;
}

export function setChatOpen(open: boolean): void {
  setState({ open });
}

export function showConversation(channel: GroupChannel | null): void {
  setState({ activeChannel: channel, open: true });
}

// Opens (or creates) the signed-in buyer's conversation about a product. The server decides
// who the buyer is; only the product ID is sent.
export async function openProductConversation(productId: string): Promise<void> {
  const myGeneration = generation;
  if (state.status === "connecting" && connecting) await connecting;
  if (myGeneration !== generation || state.status !== "connected") {
    throw new Error(state.error ?? "Chat is not connected yet.");
  }

  const response = await fetch("/api/chat/conversations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId }),
    cache: "no-store",
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      body.error === "own_product"
        ? "This is your own listing."
        : `Could not open the conversation (${body.error ?? response.status}).`,
    );
  }
  const { channelUrl } = (await response.json()) as { channelUrl: string };
  const channel = await getSendbird().groupChannel.getChannel(channelUrl);
  if (myGeneration !== generation) return;
  showConversation(channel);
}
