"use client";
import { useState, useEffect } from "react";
import { getVoterId } from "@/lib/voter";

type Question = {
  id: string;
  body: string;
  author: string | null;
  votes: number;
  voted?: boolean;
};

export default function QuestionsList({
  initialQuestions,
  initialHasMore,
}: {
  initialQuestions: Question[];
  initialHasMore: boolean;
}) {
  const [questions, setQuestions] = useState<Question[]>(initialQuestions);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);

  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setHydrated(true), 0);
    return () => clearTimeout(timer);
  }, []);

  // Debounced search: wait 300ms after typing stops
  useEffect(() => {
    const id = setTimeout(async () => {
      try {
        const voterId = getVoterId();
        const url = query
          ? `/api/questions?q=${encodeURIComponent(query)}&voterId=${voterId}`
          : `/api/questions?voterId=${voterId}`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.questions)) {
            setQuestions(data.questions);
            setHasMore(data.hasMore);
          }
        }
      } catch (err) {
        console.error("Error fetching search results:", err);
      }
    }, 300);

    return () => clearTimeout(id); // cancel the pending timer on each keystroke
  }, [query]);

  // Poll for updates every 4 seconds when the window is visible
  useEffect(() => {
    const interval = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const voterId = getVoterId();
      const currentLimit = questions.length > 0 ? questions.length : 10;
      const url = query
        ? `/api/questions?q=${encodeURIComponent(query)}&limit=${currentLimit}&voterId=${voterId}`
        : `/api/questions?limit=${currentLimit}&voterId=${voterId}`;
      try {
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          if (data && Array.isArray(data.questions)) {
            setQuestions(data.questions);
            setHasMore(data.hasMore);
          }
        }
      } catch (err) {
        console.error("Failed to poll questions:", err);
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [query, questions.length]);

  async function submit() {
    if (!draft.trim()) return;

    try {
      const res = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: draft }),
      });
      if (res.ok) {
        const created = await res.json();
        if (created && created.id) {
          // Reset search query on ask to show the new question
          setQuery("");
          setQuestions((qs) => [{ ...created, votes: 0, voted: false }, ...qs]);
          setDraft("");
        }
      } else {
        console.error("Failed to create question: server returned error status", res.status);
      }
    } catch (err) {
      console.error("Error submitting question:", err);
    }
  }

  async function upvote(id: string) {
    const question = questions.find((q) => q.id === id);
    if (!question) return;

    const currentlyVoted = !!question.voted;

    // Optimistic UI update: toggle voted state and increment/decrement count
    setQuestions((qs) =>
      qs.map((q) =>
        q.id === id
          ? {
              ...q,
              voted: !currentlyVoted,
              votes: currentlyVoted ? Math.max(0, q.votes - 1) : q.votes + 1,
            }
          : q
      )
    );

    try {
      const res = await fetch(`/api/questions/${id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voterId: getVoterId() }),
      });

      if (!res.ok) {
        // Rollback on server error
        setQuestions((qs) =>
          qs.map((q) =>
            q.id === id
              ? {
                  ...q,
                  voted: currentlyVoted,
                  votes: question.votes,
                }
              : q
          )
        );
      } else {
        const data = await res.json();
        if (data && typeof data.count === "number") {
          // Sync with the precise count returned from server
          setQuestions((qs) =>
            qs.map((q) =>
              q.id === id
                ? {
                    ...q,
                    votes: data.count,
                    voted: data.action === "voted",
                  }
                : q
            )
          );
        }
      }
    } catch {
      // Rollback on network error
      setQuestions((qs) =>
        qs.map((q) =>
          q.id === id
            ? {
                ...q,
                voted: currentlyVoted,
                votes: question.votes,
              }
            : q
        )
      );
    }
  }

  async function loadMore() {
    setLoading(true);
    try {
      const voterId = getVoterId();
      const url = query
        ? `/api/questions?q=${encodeURIComponent(query)}&offset=${questions.length}&voterId=${voterId}`
        : `/api/questions?offset=${questions.length}&voterId=${voterId}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.questions)) {
          setQuestions((qs) => [...qs, ...data.questions]);
          setHasMore(data.hasMore);
        }
      } else {
        console.error("Failed to load more questions: server returned error status", res.status);
      }
    } catch (err) {
      console.error("Error loading more questions:", err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold tracking-tight text-slate-100 flex items-center gap-2">
          <span>💬</span> Questions
        </h2>
        <div className="flex items-center select-none">
          {hydrated ? (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 text-xs font-semibold text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-500 live-pulse" />
              Live updates
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-slate-800 bg-slate-900/40 text-xs font-semibold text-slate-500">
              <span className="h-2 w-2 rounded-full bg-slate-600" />
              Offline
            </div>
          )}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex gap-3"
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask a question..."
          className="flex-1 rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="rounded-xl bg-indigo-600 text-white px-6 py-3 text-sm font-semibold hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-indigo-600/10 active:scale-95 cursor-pointer"
        >
          Ask
        </button>
      </form>

      <div className="relative">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search questions..."
          className="w-full rounded-xl border border-slate-800 bg-slate-950/40 pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all"
        />
        <span className="absolute left-3.5 top-3.5 text-slate-500 text-sm select-none">
          🔍
        </span>
      </div>

      <ul className="space-y-4">
        {questions.length === 0 ? (
          <li className="text-center py-10 text-slate-500 border border-dashed border-slate-800 rounded-2xl bg-slate-950/10">
            No questions found.
          </li>
        ) : (
          questions.map((q) => (
            <li
              key={q.id}
              className={`flex items-center gap-4 rounded-2xl border p-4 transition-all duration-300 relative overflow-hidden group/item ${
                q.voted
                  ? "border-indigo-500/40 bg-indigo-950/10 shadow-md shadow-indigo-500/5"
                  : "border-slate-800/80 bg-slate-950/20 hover:border-slate-700/80 hover:bg-slate-900/10"
              }`}
            >
              <button
                onClick={() => upvote(q.id)}
                className={`flex flex-col items-center justify-center rounded-xl border px-3 py-2 font-mono text-sm transition-all select-none min-w-[3.5rem] cursor-pointer active:scale-90 ${
                  q.voted
                    ? "bg-indigo-600 border-indigo-500 text-white font-bold shadow-md shadow-indigo-600/25 hover:bg-indigo-500 hover:border-indigo-400"
                    : "bg-slate-900/60 border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
                }`}
              >
                <span className="text-xs leading-none">▲</span>
                <span className="mt-1 leading-none font-bold">{q.votes}</span>
              </button>
              
              <div className="flex flex-col gap-1.5">
                <span className="text-slate-100 font-medium leading-snug group-hover/item:text-white transition-colors">
                  {q.body}
                </span>
                {q.author && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-full w-max select-none font-medium">
                    👤 Asked by {q.author}
                  </span>
                )}
              </div>
            </li>
          ))
        )}
      </ul>

      {hasMore && (
        <button
          onClick={loadMore}
          disabled={loading}
          className="w-full rounded-xl border border-slate-800 bg-slate-950/30 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-900/40 hover:border-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          {loading ? "Loading..." : "Load more"}
        </button>
      )}
    </div>
  );
}
