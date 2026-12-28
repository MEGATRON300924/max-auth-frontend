"use client";

import { useEffect, useRef, useState } from "react";
import { connectedAccountsApi } from "@/lib/api/security";

export default function TrelloCallbackPage() {
  const [message, setMessage] = useState("Completing your secure Trello connection…");
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let active = true;
    const state = new URLSearchParams(window.location.search).get("state") || "";
    const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const token = fragment.get("token") || "";
    const providerError = fragment.get("error");
    window.history.replaceState({}, document.title, window.location.pathname);
    if (providerError || !state || !token) {
      setFailed(true);
      setMessage("Trello authorization was not completed. Return to Connected Apps and try again.");
      return;
    }
    connectedAccountsApi.trelloComplete({ state, token }).then(() => {
      if (active) window.location.replace("/connected-apps?trello=connected");
    }).catch(() => {
      if (!active) return;
      setFailed(true);
      setMessage("MAX could not verify the Trello authorization. Return to Connected Apps and try again.");
    });
    return () => { active = false; };
  }, []);

  return <main className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center px-6">
    <div className="w-full rounded-2xl border border-line bg-surface p-8 text-center">
      <div className="mx-auto mb-4 h-10 w-10 rounded-full border-2 border-ink-muted border-t-transparent animate-spin" aria-hidden="true" />
      <h1 className="text-lg font-semibold text-ink">{failed ? "Trello connection needs attention" : "Connecting Trello"}</h1>
      <p className="mt-2 text-sm text-ink-muted" role="status">{message}</p>
      {failed && <a className="mt-5 inline-flex text-sm font-medium text-accent underline" href="/connected-apps">Return to Connected Apps</a>}
    </div>
  </main>;
}
