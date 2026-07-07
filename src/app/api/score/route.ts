import { NextResponse } from "next/server";
import OpenAI from "openai";
import { supabase } from "@/lib/supabase";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || "",
});

const SCORING_PROMPT = `
You are an expert HR evaluator for a BPO company.
You will be provided with a full transcript of an interview between an AI Recruiter and an Applicant.
Your task is to evaluate the applicant's english speaking skills, confidence, and overall fit.
You must output ONLY a valid JSON object matching this exact structure, with no markdown formatting:
{
  "english_proficiency": <integer 0-100>,
  "vocabulary_score": <integer 0-100>,
  "confidence_rating": <integer 0-100>,
  "summary_of_applicant": "<string: brief 2-3 sentence summary>"
}
`;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { interviewId, transcript } = body;

    if (!transcript) {
      return NextResponse.json({ error: "Transcript is required" }, { status: 400 });
    }

    if (!process.env.OPENAI_API_KEY) {
      console.warn("OpenAI API key missing. Returning mock score.");
      return NextResponse.json({
        english_proficiency: 85,
        vocabulary_score: 80,
        confidence_rating: 90,
        summary_of_applicant: "Mock Evaluation: Strong speaker, highly confident, minor grammatical slips."
      });
    }

    // 1. Send to OpenAI for scoring
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: SCORING_PROMPT },
        { role: "user", content: `Here is the interview transcript:\n\n${transcript}` }
      ],
      temperature: 0.2,
      response_format: { type: "json_object" },
    });

    const resultText = completion.choices[0].message.content || "{}";
    const scoreData = JSON.parse(resultText);

    // Calculate an overall average score
    const overallScore = Math.round(
      (scoreData.english_proficiency + scoreData.vocabulary_score + scoreData.confidence_rating) / 3
    );

    // 2. Save the score and transcript to Supabase
    if (supabase && interviewId) {
      const { error } = await supabase
        .from('interviews')
        .update({
          status: 'scored',
          transcript: transcript,
          overall_score: overallScore,
          english_proficiency: scoreData.english_proficiency,
          vocabulary_score: scoreData.vocabulary_score,
          confidence_rating: scoreData.confidence_rating,
          ai_summary: scoreData.summary_of_applicant
        })
        .eq('id', interviewId);

      if (error) {
        console.error("Failed to save score to Supabase:", error);
      }
    }

    return NextResponse.json({ ...scoreData, overallScore, success: true });

  } catch (error) {
    console.error("Error in /api/score:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
