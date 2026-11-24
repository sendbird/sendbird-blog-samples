// Chatterly's sign-in rules, shared by the sign-in form (browser) and the sign-in Route Handler (server).
//
// Sendbird accepts a user ID and a nickname of up to 80 characters each.
// source: https://sendbird.com/docs/chat/platform-api/v3/user/creating-users/create-a-user ("user_id", "nickname")
// Chatterly also limits user IDs to letters, digits, and . _ @ - so they are easy to type and safe in a URL path.
export const USER_ID_MAX_LENGTH = 80;
export const NICKNAME_MAX_LENGTH = 80;

const USER_ID_PATTERN = /^[A-Za-z0-9._@-]+$/;

// Control characters (U+0000 to U+001F, U+007F) are never part of a name.
function hasControlCharacter(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

export const USER_ID_RULE_TEXT = `Use up to ${USER_ID_MAX_LENGTH} letters, digits, or . _ @ -`;

/** The trimmed user ID, or null when it breaks the rules above. */
export function normalizeUserId(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const userId = input.trim();
  if (userId.length === 0 || userId.length > USER_ID_MAX_LENGTH) return null;
  return USER_ID_PATTERN.test(userId) ? userId : null;
}

/**
 * The trimmed nickname; null when none was given (the nickname is optional);
 * false when it is too long or holds control characters.
 */
export function normalizeNickname(input: unknown): string | null | false {
  if (input === undefined || input === null) return null;
  if (typeof input !== 'string') return false;
  const nickname = input.trim().replace(/\s+/g, ' ');
  if (nickname.length === 0) return null;
  if (nickname.length > NICKNAME_MAX_LENGTH || hasControlCharacter(nickname)) return false;
  return nickname;
}
