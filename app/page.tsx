import QuestionsList from "./questions-list";
import { getQuestionsPage } from "@/lib/questions";
import Polls from "./polls";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 10;

export default async function Page() {
  const { questions, hasMore } = await getQuestionsPage(0, PAGE_SIZE);

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 md:px-8">
      {/* Premium Header */}
      <header className="mb-12 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 text-xs font-semibold tracking-wider text-indigo-300 uppercase select-none mb-6">
          ✨ Real-time Collaboration
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent mb-4">
          Kealvi Live Q&A
        </h1>
        <p className="text-base text-slate-400 max-w-md mx-auto">
          Ask questions, participate in active polls, and vote on the topics that matter in real-time.
        </p>
      </header>

      <div className="space-y-10">
        <Polls />

        <QuestionsList
          initialQuestions={questions}
          initialHasMore={hasMore}
        />
      </div>
    </main>
  );
}