'use client';

// Starts a one-to-one chat or creates a named group chat, then opens it.
// source: knowledge/curated/js/products/uikit.md ("Start a 1:1 chat from a button (no channel list)": getCreateGroupChannel + isDistinct)
// source: https://sendbird.com/docs/chat/sdk/v4/javascript/channel/creating-a-channel/create-a-channel ("Group channel": name, invitedUserIds, operatorUserIds, isDistinct)
// source: node_modules/@sendbird/uikit-react/types/lib/selectors.d.ts (getCreateGroupChannel: (state) => (params: GroupChannelCreateParams) => Promise<GroupChannel>)
// source: .sendbird-client/cache/chat/api-surface.md (@sendbird/chat 4.22.17 GroupChannelCreateParams: invitedUserIds, isDistinct, name, operatorUserIds)
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { GroupChannelCreateParams } from '@sendbird/chat/groupChannel';
import useSendbirdStateContext from '@sendbird/uikit-react/useSendbirdStateContext';
import sendbirdSelectors from '@sendbird/uikit-react/sendbirdSelectors';
import { NICKNAME_MAX_LENGTH, USER_ID_RULE_TEXT, normalizeUserId } from '@/lib/auth/rules';

type Mode = 'direct' | 'group';

export type NewChatDialogProps = {
  currentUserId: string;
  onClose: () => void;
  /** Called with the URL of the new (or existing one-to-one) chat. */
  onCreated: (channelUrl: string) => void;
};

/** The user IDs typed into the members field, split on commas, spaces, or new lines. */
function parseMemberIds(text: string, currentUserId: string): { ids: string[]; invalid: string[] } {
  const ids: string[] = [];
  const invalid: string[] = [];
  for (const raw of text.split(/[\s,]+/)) {
    if (!raw) continue;
    const id = normalizeUserId(raw);
    if (id === null) invalid.push(raw);
    else if (id !== currentUserId && !ids.includes(id)) ids.push(id);
  }
  return { ids, invalid };
}

function messageOf(error: unknown): string {
  const code = typeof (error as { code?: unknown })?.code === 'number' ? ` (Sendbird error ${(error as { code: number }).code})` : '';
  const text = error instanceof Error && error.message ? error.message : 'The chat could not be created.';
  return `${text}${code}`;
}

export function NewChatDialog({ currentUserId, onClose, onCreated }: NewChatDialogProps) {
  const createChannel = sendbirdSelectors.getCreateGroupChannel(useSendbirdStateContext());
  const [mode, setMode] = useState<Mode>('direct');
  const [otherUserId, setOtherUserId] = useState('');
  const [groupName, setGroupName] = useState('');
  const [members, setMembers] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const titleId = useId();
  const firstField = useRef<HTMLInputElement>(null);

  // The first field gets focus when the dialog opens and when the tab changes.
  useEffect(() => {
    firstField.current?.focus();
  }, [mode]);

  // Escape closes the dialog.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setError('');

    let params: GroupChannelCreateParams;
    if (mode === 'direct') {
      const otherId = normalizeUserId(otherUserId);
      if (otherId === null) return setError(`${USER_ID_RULE_TEXT}.`);
      if (otherId === currentUserId) return setError('Enter the user ID of someone else.');
      // isDistinct: the existing one-to-one chat with this person comes back instead of a new one.
      params = { invitedUserIds: [otherId], isDistinct: true };
    } else {
      const name = groupName.trim();
      if (!name) return setError('Give the group a name.');
      const { ids, invalid } = parseMemberIds(members, currentUserId);
      if (invalid.length > 0) return setError(`Not a valid user ID: ${invalid.join(', ')}`);
      if (ids.length === 0) return setError('Add at least one member by user ID.');
      // A named group is never distinct; its creator becomes an operator (can manage members and messages).
      params = { name, invitedUserIds: ids, isDistinct: false, operatorUserIds: [currentUserId] };
    }

    setBusy(true);
    try {
      const channel = await createChannel(params);
      onCreated(channel.url);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };

  const tabClass = (active: boolean) =>
    `flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${
      active ? 'bg-panel text-ink shadow-sm' : 'text-muted hover:text-ink'
    }`;
  const inputClass =
    'h-12 w-full rounded-xl border border-line bg-surface px-4 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/30';

  return (
    <div
      className="fixed inset-0 z-[200] flex items-end justify-center bg-black/40 sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-t-3xl bg-panel p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-ink shadow-2xl sm:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id={titleId} className="text-lg font-semibold">
            New chat
          </h2>
          <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-sm text-muted hover:bg-surface">
            Close
          </button>
        </div>

        <div className="mb-5 flex gap-1 rounded-xl bg-surface p-1" role="tablist" aria-label="Chat type">
          <button type="button" role="tab" aria-selected={mode === 'direct'} className={tabClass(mode === 'direct')} onClick={() => { setMode('direct'); setError(''); }}>
            One-to-one
          </button>
          <button type="button" role="tab" aria-selected={mode === 'group'} className={tabClass(mode === 'group')} onClick={() => { setMode('group'); setError(''); }}>
            Group
          </button>
        </div>

        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          {mode === 'direct' ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="new-chat-user" className="text-sm font-medium">
                Their user ID
              </label>
              <input
                ref={firstField}
                id="new-chat-user"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={otherUserId}
                onChange={(e) => setOtherUserId(e.target.value)}
                className={inputClass}
              />
              <p className="text-xs text-muted">They need to have signed in to Chatterly once.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="new-chat-group-name" className="text-sm font-medium">
                  Group name
                </label>
                <input
                  ref={firstField}
                  id="new-chat-group-name"
                  maxLength={NICKNAME_MAX_LENGTH}
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="new-chat-members" className="text-sm font-medium">
                  Members&apos; user IDs
                </label>
                <textarea
                  id="new-chat-members"
                  rows={3}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={members}
                  onChange={(e) => setMembers(e.target.value)}
                  className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/30"
                />
                <p className="text-xs text-muted">Separate IDs with commas or spaces. You are added as the group&apos;s admin.</p>
              </div>
            </>
          )}

          {error && (
            <p className="rounded-xl bg-accent/10 px-3 py-2 text-sm text-accent" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="h-12 rounded-xl bg-brand text-base font-semibold text-on-brand transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Creating…' : mode === 'direct' ? 'Start chat' : 'Create group'}
          </button>
        </form>
      </div>
    </div>
  );
}
