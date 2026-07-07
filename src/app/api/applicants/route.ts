import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { fullName, cnic, email, phone } = body;

    // Basic validation
    if (!fullName || !cnic || !email || !phone) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // If Supabase is configured, use it
    if (supabase) {
      // Check if applicant already exists by CNIC or Email
      const { data: existing } = await supabase
        .from('applicants')
        .select('id')
        .or(`cnic.eq.${cnic},email.eq.${email}`)
        .limit(1)
        .maybeSingle();

      let applicantId = existing?.id;

      if (!applicantId) {
        // Create new applicant
        const { data: newApplicant, error: insertError } = await supabase
          .from('applicants')
          .insert([
            { full_name: fullName, cnic, email, phone }
          ])
          .select('id')
          .single();

        if (insertError) throw insertError;
        applicantId = newApplicant.id;
      }

      // Initialize an interview session for this applicant
      const { data: interview, error: interviewError } = await supabase
        .from('interviews')
        .insert([
          { applicant_id: applicantId, status: 'pending' }
        ])
        .select('id')
        .single();

      if (interviewError) throw interviewError;

      return NextResponse.json({ 
        success: true, 
        applicantId: applicantId,
        interviewId: interview.id
      });
    }

    // Fallback if Supabase isn't configured yet (Mock Mode)
    console.log("No Supabase configuration found. Using mock applicant ID.");
    return NextResponse.json({ 
      success: true, 
      applicantId: "mock-applicant-12345",
      interviewId: "mock-interview-67890"
    });

  } catch (error) {
    console.error("Error in /api/applicants:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
