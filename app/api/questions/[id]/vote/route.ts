import { supabase } from "@/lib/supabase";

// We don't check-then-insert (that has a time-of-check-to-time-of-use race).
// We just try to insert and let the unique(question_id, voter_id) constraint
// be the referee — it's enforced atomically as part of the insert.
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: questionId } = await params;
  const { voterId } = await req.json();

  let action: "voted" | "unvoted" = "voted";

  const { error } = await supabase
    .from("votes")
    .insert({ question_id: questionId, voter_id: voterId });

  if (error) {
    if (error.code === "23505") {
      // Postgres unique violation → this voter already voted. Reset (unvote) it.
      const { error: deleteError } = await supabase
        .from("votes")
        .delete()
        .eq("question_id", questionId)
        .eq("voter_id", voterId);

      if (deleteError) {
        return Response.json({ error: deleteError.message }, { status: 500 });
      }
      action = "unvoted";
    } else {
      return Response.json({ error: error.message }, { status: 500 });
    }
  }

  // Get the updated count of votes for this question
  const { count, error: countError } = await supabase
    .from("votes")
    .select("*", { count: "exact", head: true })
    .eq("question_id", questionId);

  if (countError) {
    return Response.json({ error: countError.message }, { status: 500 });
  }

  return Response.json({ ok: true, action, count: count ?? 0 });
}
