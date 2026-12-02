"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "./api-client";
import { DiscordMark } from "./icons";

/** Shown to someone signed in who isn't in the Discord server (or hasn't got the Member role it gives on joining). */
export function JoinPrompt({ inviteUrl }: { inviteUrl: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function check() {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    const result = await api<{ isMember: boolean }>("POST", "/api/me/refresh");
    setBusy(false);
    if (!result.ok) setMessage(result.message);
    else if (!result.data?.isMember) setMessage("We can't see you in the server yet. Give it a few seconds, then try again.");
    else router.refresh();
  }

  return (
    <div className="join-prompt" role="status">
      <h2>Join our Discord to continue</h2>
      <p>You need to be in the server to suggest, vote and comment.</p>
      <div className="row">
        {inviteUrl && (
          <a className="btn btn-discord" href={inviteUrl} target="_blank" rel="noopener noreferrer">
            <DiscordMark />
            Join the Discord
          </a>
        )}
        <button type="button" className="btn btn-ghost" onClick={check} disabled={busy}>
          I&apos;ve joined
        </button>
      </div>
      {message && (
        <p role="alert" className="small">
          {message}
        </p>
      )}
    </div>
  );
}
