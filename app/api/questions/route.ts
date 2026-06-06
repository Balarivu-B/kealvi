import { supabase } from "@/lib/supabase";
import { getQuestionsPage, searchQuestions } from "@/lib/questions";

const PAGE_SIZE = 10;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();
  const voterId = searchParams.get("voterId")?.trim();
  const offset = Number(searchParams.get("offset") ?? 0);
  const limit = Number(searchParams.get("limit") ?? PAGE_SIZE);

  if (q) {
    const { questions, hasMore } = await searchQuestions(offset, limit, q, voterId);
    return Response.json({ questions, hasMore });
  }

  const { questions, hasMore } = await getQuestionsPage(offset, limit, voterId);
  return Response.json({ questions, hasMore });
}

export async function POST(req: Request) {
  const { body, author } = await req.json();

  const { data, error } = await supabase
    .from("questions")
    .insert({ body, author })
    .select()
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}
