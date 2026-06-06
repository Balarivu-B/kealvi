import { supabase } from "@/lib/supabase";

export async function getQuestionsPage(offset: number, limit: number, voterId?: string) {
  const { data, error } = await supabase
    .from("questions")
    .select("id, body, author, created_at, votes(count)")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit); // inclusive → asks for limit + 1 rows

  if (error) throw new Error(error.message);

  let votedIds = new Set<string>();
  if (voterId) {
    const { data: userVotes } = await supabase
      .from("votes")
      .select("question_id")
      .eq("voter_id", voterId);
    if (userVotes) {
      votedIds = new Set(userVotes.map((v) => v.question_id));
    }
  }

  const rows = (data ?? []).map((q) => ({
    id: q.id,
    body: q.body,
    author: q.author,
    votes: q.votes?.[0]?.count ?? 0,
    voted: votedIds.has(q.id),
  }));

  const hasMore = rows.length > limit; // got the extra row? there's a next page
  return { questions: rows.slice(0, limit), hasMore };
}

export async function searchQuestions(offset: number, limit: number, q: string, voterId?: string) {
  const { data, error } = await supabase
    .from("questions")
    .select("id, body, author, created_at, votes(count)")
    .ilike("body", `%${q}%`)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit);

  if (error) throw new Error(error.message);

  let votedIds = new Set<string>();
  if (voterId) {
    const { data: userVotes } = await supabase
      .from("votes")
      .select("question_id")
      .eq("voter_id", voterId);
    if (userVotes) {
      votedIds = new Set(userVotes.map((v) => v.question_id));
    }
  }

  const rows = (data ?? []).map((row) => ({
    id: row.id,
    body: row.body,
    author: row.author,
    votes: row.votes?.[0]?.count ?? 0,
    voted: votedIds.has(row.id),
  }));

  const hasMore = rows.length > limit;
  return { questions: rows.slice(0, limit), hasMore };
}
