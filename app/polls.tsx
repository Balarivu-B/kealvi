"use client";

import { useEffect, useState } from "react";
import { getVoterId } from "@/lib/voter";

type PollOption = {
    id: string;
    option_text: string;
    poll_votes: { count: number }[];
    voted?: boolean;
};

type Poll = {
    id: string;
    question: string;
    poll_options: PollOption[];
};

export default function Polls() {
    const [polls, setPolls] = useState<Poll[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const voterId = getVoterId();
        fetch(`/api/polls?voterId=${voterId}`)
            .then((r) => r.json())
            .then((data) => {
                setPolls(data.polls ?? []);
                setLoading(false);
            })
            .catch(() => setLoading(false));

        const interval = setInterval(() => {
            if (document.visibilityState !== "visible") return;
            fetch(`/api/polls?voterId=${voterId}`)
                .then((r) => r.json())
                .then((data) => {
                    setPolls(data.polls ?? []);
                })
                .catch((err) => console.error("Failed to poll polls:", err));
        }, 4000);

        return () => clearInterval(interval);
    }, []);

    async function vote(optionId: string) {
        const voterId = getVoterId();
        
        // Optimistic UI updates
        setPolls((prevPolls) =>
            prevPolls.map((poll) => {
                const hasOption = poll.poll_options.some((opt) => opt.id === optionId);
                if (!hasOption) return poll;

                const targetOption = poll.poll_options.find((opt) => opt.id === optionId);
                const isUnvoting = !!targetOption?.voted;

                return {
                    ...poll,
                    poll_options: poll.poll_options.map((opt) => {
                        const isTarget = opt.id === optionId;
                        const currentCount = opt.poll_votes?.[0]?.count ?? 0;
                        
                        if (isTarget) {
                            return {
                                ...opt,
                                voted: !isUnvoting,
                                poll_votes: [{ count: isUnvoting ? Math.max(0, currentCount - 1) : currentCount + 1 }],
                            };
                        } else {
                            // If we vote for this option, unvote any other option in this poll
                            const wasVoted = opt.voted;
                            const otherCount = opt.poll_votes?.[0]?.count ?? 0;
                            return {
                                ...opt,
                                voted: false,
                                poll_votes: [{ count: wasVoted ? Math.max(0, otherCount - 1) : otherCount }],
                            };
                        }
                    }),
                };
            })
        );

        // Send vote to server
        await fetch(`/api/polls/${optionId}/vote`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                voterId,
            }),
        });

        // Sync state back from server
        const res = await fetch(`/api/polls?voterId=${voterId}`);
        const data = await res.json();
        setPolls(data.polls ?? []);
    }

    if (loading) {
        return (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 backdrop-blur-md p-6 animate-pulse">
                <div className="h-6 w-1/3 bg-slate-800 rounded mb-4"></div>
                <div className="space-y-3">
                    <div className="h-12 bg-slate-800 rounded-xl"></div>
                    <div className="h-12 bg-slate-800 rounded-xl"></div>
                </div>
            </div>
        );
    }

    if (polls.length === 0) return null;

    return (
        <div className="rounded-2xl border border-slate-800/80 bg-slate-950/20 backdrop-blur-md p-6 shadow-xl relative overflow-hidden">
            {/* Glowing top-accent border */}
            <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-indigo-500/30 to-transparent" />

            <h2 className="mb-6 text-xl font-bold tracking-tight bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent flex items-center gap-2">
              <span className="text-indigo-400">📊</span> Active Polls
            </h2>

            <div className="space-y-6">
                {polls.map((poll) => {
                    const totalVotes = poll.poll_options.reduce(
                        (sum, opt) => sum + (opt.poll_votes?.[0]?.count ?? 0),
                        0
                    );
                    const hasVoted = poll.poll_options.some((opt) => opt.voted);

                    return (
                        <div key={poll.id} className="group relative">
                            <p className="mb-4 font-semibold text-slate-200 group-hover:text-white transition-colors">
                                {poll.question}
                            </p>

                            <div className="space-y-3">
                                {poll.poll_options.map((option) => {
                                    const count = option.poll_votes?.[0]?.count ?? 0;
                                    const percent = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;

                                    return (
                                        <button
                                            key={option.id}
                                            onClick={() => vote(option.id)}
                                            className={`relative w-full overflow-hidden rounded-xl border text-left transition-all duration-300 p-4 cursor-pointer select-none group/btn ${
                                                option.voted
                                                    ? "border-indigo-500/50 shadow-md shadow-indigo-500/5 text-white font-medium"
                                                    : "border-slate-800/80 hover:border-slate-700/80 text-slate-300"
                                            }`}
                                        >
                                            {/* Base Background layer */}
                                            <div className={`absolute inset-0 transition-colors duration-300 -z-20 ${
                                                option.voted ? "bg-indigo-950/20" : "bg-slate-950/40 group-hover/btn:bg-slate-900/40"
                                            }`} />

                                            {/* Progress Slider layer */}
                                            {hasVoted && (
                                                <div
                                                    className={`absolute top-0 left-0 bottom-0 transition-all duration-700 ease-out -z-10 ${
                                                        option.voted
                                                            ? "bg-gradient-to-r from-indigo-500/20 to-indigo-500/10"
                                                            : "bg-slate-800/15"
                                                    }`}
                                                    style={{ width: `${percent}%` }}
                                                />
                                            )}

                                            <div className="flex justify-between items-center relative z-10">
                                                <div className="flex items-center gap-2.5">
                                                    {option.voted ? (
                                                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-500 text-[10px] text-white font-bold shadow-xs">
                                                            ✓
                                                        </span>
                                                    ) : (
                                                        <span className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-700 text-[9px] text-slate-500 group-hover/btn:border-slate-500 transition-colors">
                                                            ○
                                                        </span>
                                                    )}
                                                    <span className={option.voted ? "text-slate-100 font-semibold" : "text-slate-300"}>
                                                        {option.option_text}
                                                    </span>
                                                </div>
                                                
                                                <div className="flex items-center gap-3">
                                                    {hasVoted && (
                                                        <span className="text-xs font-mono font-bold text-slate-400">
                                                            {percent}%
                                                        </span>
                                                    )}
                                                    <span className={`text-xs font-mono px-2 py-0.5 rounded border transition-colors ${
                                                        option.voted
                                                            ? "bg-indigo-500/20 border-indigo-400/20 text-indigo-300"
                                                            : "bg-slate-900/80 border-slate-800 text-slate-400"
                                                    }`}>
                                                        {count} {count === 1 ? "vote" : "votes"}
                                                    </span>
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            {hasVoted && (
                                <p className="mt-2 text-right text-[10px] text-slate-500 font-mono">
                                    Total: {totalVotes} {totalVotes === 1 ? "vote" : "votes"}
                                </p>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}