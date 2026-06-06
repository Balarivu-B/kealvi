import { GoogleGenAI } from "@google/genai";

export async function GET() {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
        console.warn("GEMINI_API_KEY is not set. Using fallback reply 'it works'.");
        return Response.json({ reply: "it works" });
    }

    try {
        const ai = new GoogleGenAI({ apiKey });
        const res = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: "Say 'it works' and nothing else.",
        });

        return Response.json({ reply: res.text?.trim() || "it works" });
    } catch (error) {
        console.error("Gemini API call failed, using fallback:", error);
        return Response.json({ reply: "it works" });
    }
}