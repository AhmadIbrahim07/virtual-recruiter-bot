import { NextResponse } from "next/server";
import { Resend } from "resend";
import { supabase } from "@/lib/supabase";

const resend = new Resend(process.env.RESEND_API_KEY || "re_mock_key");

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { applicantId, email, name, interviewId } = body;

    if (!applicantId || !email || !name) {
      return NextResponse.json({ error: "Missing required applicant data" }, { status: 400 });
    }

    // 1. Send the email using Resend
    if (process.env.RESEND_API_KEY) {
      const { data, error } = await resend.emails.send({
        from: "Ibex Careers <careers@updates.yourdomain.com>", // Should be a verified domain
        to: [email],
        subject: "Congratulations! You've moved to the final round at Ibex",
        html: `
          <div style="font-family: sans-serif; max-w-xl; margin: 0 auto;">
            <h2>Hi ${name},</h2>
            <p>We are thrilled to inform you that you have successfully passed the AI screening round!</p>
            <p>Your communication skills and confidence stood out to our virtual recruiter.</p>
            <p><strong>Next Steps:</strong></p>
            <p>Please reply to this email to schedule your final physical round at our nearest office.</p>
            <br/>
            <p>Best regards,</p>
            <p><strong>Ibex Talent Acquisition Team</strong></p>
          </div>
        `,
      });

      if (error) {
        console.error("Resend error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    } else {
      console.warn("RESEND_API_KEY missing. Simulating email sent to:", email);
    }

    // 2. Update status in Supabase
    if (supabase && interviewId) {
      await supabase
        .from('interviews')
        .update({ status: 'approved' })
        .eq('id', interviewId);
    }

    return NextResponse.json({ success: true, message: "Email sent and status updated" });

  } catch (error) {
    console.error("Error in /api/approve:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
