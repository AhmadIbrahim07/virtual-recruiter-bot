import { NextResponse } from "next/server";

export async function GET() {
  const deepgramApiKey = process.env.DEEPGRAM_API_KEY;
  const projectId = process.env.DEEPGRAM_PROJECT_ID;

  if (!deepgramApiKey) {
    console.warn("DEEPGRAM_API_KEY is not set. Returning mock key to trigger browser fallback.");
    return NextResponse.json({ key: "mock" });
  }

  try {
    if (!projectId) {
      console.warn("DEEPGRAM_PROJECT_ID is missing. Sending main API key to client for prototyping.");
      return NextResponse.json({ key: deepgramApiKey });
    }

    // Generate a temporary API key for the browser to use.
    const response = await fetch(`https://api.deepgram.com/v1/projects/${projectId}/keys`, {
      method: "POST",
      headers: {
        "Authorization": `Token ${deepgramApiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        comment: "Temporary key for browser WebSocket",
        scopes: ["usage:write"],
        time_to_live_in_seconds: 3600, // 1 hour
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Deepgram API Error:", errText);
      throw new Error(`Failed to generate token: ${response.statusText}`);
    }

    const result = await response.json();
    // The created key is usually in result.api_key or result.key depending on Deepgram version
    return NextResponse.json({ key: result.api_key || result.key || deepgramApiKey });
  } catch (err: any) {
    console.error("Failed to generate Deepgram token:", err);
    return NextResponse.json(
      { error: "Failed to generate token" },
      { status: 500 }
    );
  }
}
