import { getPolls } from "@/lib/polls";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const voterId = searchParams.get("voterId")?.trim();
        const polls = await getPolls(voterId);
        return Response.json({ polls });
    } catch (error) {
        return Response.json(
            {
                error:
                    error instanceof Error ? error.message : "Unknown error",
            },
            { status: 500 }
        );
    }
}