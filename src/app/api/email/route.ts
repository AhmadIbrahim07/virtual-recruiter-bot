import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

export async function POST(req: Request) {
  try {
    const { email, name, role, interviewId } = await req.json();

    if (!email || !name || !interviewId) {
      return NextResponse.json({ error: "Email, name, and interviewId are required." }, { status: 400 });
    }

    if (!process.env.RESEND_API_KEY) {
      console.warn("RESEND_API_KEY is not set. Mocking email delivery.");
      if (supabase) {
        await supabase.from("interviews").update({ status: "approved" }).eq("id", interviewId);
      }
      return NextResponse.json({ 
        success: true, 
        message: "Mock email sent successfully (no API key configured)",
        mock: true 
      });
    }

    const resend = new Resend(process.env.RESEND_API_KEY);

    const { data, error } = await resend.emails.send({
      from: "HR Team <onboarding@resend.dev>", // Replace with verified domain in production
      to: email,
      subject: `Congratulations! You have been selected for the ${role || 'Customer Support'} role`,
      html: `
        <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #2563eb;">Interview Results: Approved</h2>
          <p>Dear <strong>${name}</strong>,</p>
          <p>Congratulations! We are thrilled to inform you that you have successfully passed your virtual walk-in interview.</p>
          <p>Our team was very impressed with your English speaking skills and your confidence during the session.</p>
          <p>The next step is to visit our office for document verification and final onboarding. Please bring your original CNIC and educational documents.</p>
          <br/>
          <p>Best regards,</p>
          <p><strong>The Recruitment Team</strong></p>
        </div>
      `,
    });

    if (error) {
      console.error("Resend error:", error);
      return NextResponse.json({ error }, { status: 400 });
    }

    if (supabase) {
      await supabase.from("interviews").update({ status: "approved" }).eq("id", interviewId);
    }

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error("Email route error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
