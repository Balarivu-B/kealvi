import { supabase } from "@/lib/supabase";

export async function POST(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: optionId } = await params;
    const { voterId } = await req.json();

    let action: "voted" | "unvoted" = "voted";

    // 1. Get the poll_id for this optionId
    const { data: optionData, error: optionError } = await supabase
        .from("poll_options")
        .select("poll_id")
        .eq("id", optionId)
        .single();

    if (optionError || !optionData) {
        return Response.json(
            { error: optionError?.message || "Option not found" },
            { status: 404 }
        );
    }

    const pollId = optionData.poll_id;

    // 2. Fetch all option IDs belonging to this poll
    const { data: optionsData, error: optionsError } = await supabase
        .from("poll_options")
        .select("id")
        .eq("poll_id", pollId);

    if (optionsError || !optionsData) {
        return Response.json(
            { error: optionsError?.message || "Failed to fetch poll options" },
            { status: 500 }
        );
    }

    const optionIds = optionsData.map((o) => o.id);

    // 3. Fetch existing votes for this user on any of these options
    const { data: existingVotes, error: votesError } = await supabase
        .from("poll_votes")
        .select("option_id")
        .eq("voter_id", voterId)
        .in("option_id", optionIds);

    if (votesError) {
        return Response.json(
            { error: votesError.message },
            { status: 500 }
        );
    }

    const alreadyVotedThisOption = existingVotes?.some((v) => v.option_id === optionId);

    if (alreadyVotedThisOption) {
        // Unvote: delete the vote on this specific option
        const { error: deleteError } = await supabase
            .from("poll_votes")
            .delete()
            .eq("option_id", optionId)
            .eq("voter_id", voterId);

        if (deleteError) {
            return Response.json(
                { error: deleteError.message },
                { status: 500 }
            );
        }
        action = "unvoted";
    } else {
        // Vote: delete any existing votes for this poll and insert the new one
        if (existingVotes && existingVotes.length > 0) {
            const { error: deleteError } = await supabase
                .from("poll_votes")
                .delete()
                .eq("voter_id", voterId)
                .in("option_id", optionIds);

            if (deleteError) {
                return Response.json(
                    { error: deleteError.message },
                    { status: 500 }
                );
            }
        }

        const { error: insertError } = await supabase
            .from("poll_votes")
            .insert({
                option_id: optionId,
                voter_id: voterId,
            });

        if (insertError) {
            return Response.json(
                { error: insertError.message },
                { status: 500 }
            );
        }
        action = "voted";
    }

    return Response.json({ ok: true, action });
}