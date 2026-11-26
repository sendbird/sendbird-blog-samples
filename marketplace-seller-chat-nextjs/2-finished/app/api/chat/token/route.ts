import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth/session";
import { ensureSendbirdUser, issueSessionToken } from "@/lib/chat/platform";

const NO_STORE = { "Cache-Control": "no-store" };

// Issues a Sendbird session token for the signed-in user. The user comes from the session
// cookie only; the request body is ignored. The Platform API token stays on the server.
export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "not_signed_in" }, { status: 401, headers: NO_STORE });
  }

  try {
    await ensureSendbirdUser(user);
    const { token, expiresAt } = await issueSessionToken(user.id);
    return NextResponse.json({ userId: user.id, token, expiresAt }, { headers: NO_STORE });
  } catch (error) {
    console.error("chat token: Platform API call failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "chat_unavailable" }, { status: 502, headers: NO_STORE });
  }
}
