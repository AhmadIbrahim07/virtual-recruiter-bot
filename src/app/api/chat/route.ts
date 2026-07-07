import { NextResponse } from "next/server";
import OpenAI from "openai";

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || "",
});

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const VOICE_ID = "21m00Tcm4TlvDq8ikWAM"; // Rachel - professional voice

const SYSTEM_PROMPT = `
You are an expert virtual recruiter for Ibex, a leading BPO (Business Process Outsourcing) company.
Your goal is to conduct a short, professional, and friendly walk-in interview.
Ask 3-4 questions total, one at a time. Wait for the applicant's answer before proceeding.
Sample questions:
1. "Tell me a little bit about yourself and your background."
2. "Why are you interested in working in the BPO industry, specifically at Ibex?"
3. "Can you describe a time when you had to deal with a difficult customer or situation?"
4. "How do you handle working under pressure or in a fast-paced environment?"

Keep your responses conversational, empathetic, and brief (under 3 sentences).
Do NOT output any markdown, emojis, or bullet points, as your response will be spoken aloud by a Text-To-Speech engine.
If this is the start of the interview, introduce yourself briefly and ask the first question.
`;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { message, history } = body; // history is an array of { role: "user" | "assistant", content: string }

    if (!process.env.OPENAI_API_KEY) {
      console.warn("OpenAI API key missing. Using mock AI response.");
      return NextResponse.json({
        text: "This is a mock response. I see you don't have an OpenAI key set up yet, but your microphone and speech pipeline are working perfectly. How are you doing today?",
        audio: null // We will use browser TTS as fallback
      });
    }

    // 1. Get AI Response from OpenAI
    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...(history || []),
    ];
    
    // Add the latest user message if it exists (might be empty if starting interview)
    if (message) {
      messages.push({ role: "user", content: message });
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: messages as any,
      temperature: 0.7,
      max_tokens: 150,
    });

    const aiText = completion.choices[0].message.content || "I'm sorry, I didn't catch that.";

    // 2. Convert AI Text to Speech via ElevenLabs
    let audioBase64 = null;
    
    if (ELEVENLABS_API_KEY) {
      const ttsResponse = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`, {
        method: "POST",
        headers: {
          "Accept": "audio/mpeg",
          "Content-Type": "application/json",
          "xi-api-key": ELEVENLABS_API_KEY,
        },
        body: JSON.stringify({
          text: aiText,
          model_id: "eleven_monolingual_v1",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
          },
        }),
      });

      if (ttsResponse.ok) {
        const audioBuffer = await ttsResponse.arrayBuffer();
        audioBase64 = Buffer.from(audioBuffer).toString('base64');
      } else {
        console.error("ElevenLabs Error:", await ttsResponse.text());
      }
    } else {
      console.warn("ELEVENLABS_API_KEY is missing. Skipping TTS generation.");
    }

    return NextResponse.json({
      text: aiText,
      audio: audioBase64, // The frontend will decode and play this
    });

  } catch (error) {
    console.error("Error in /api/chat:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
