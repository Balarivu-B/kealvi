import { supabase } from "@/lib/supabase";

interface PollOptionRow {
    id: string;
    option_text: string;
    poll_votes: { count: number }[];
}

export async function getPolls(voterId?: string) {
    const { data: polls, error } = await supabase
        .from("polls")
        .select(`
      id,
      question,
      poll_options (
        id,
        option_text,
        poll_votes(count)
      )
    `);

    if (error) throw new Error(error.message);

    let votedOptionIds = new Set<string>();
    if (voterId) {
        const { data: userPollVotes } = await supabase
            .from("poll_votes")
            .select("option_id")
            .eq("voter_id", voterId);
        if (userPollVotes) {
            votedOptionIds = new Set(userPollVotes.map((v) => v.option_id));
        }
    }

    return (polls ?? []).map((p) => ({
        ...p,
        poll_options: (p.poll_options ?? []).map((opt: PollOptionRow) => ({
            ...opt,
            voted: votedOptionIds.has(opt.id),
        })),
    }));
}