"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Briefcase, CheckCircle, XCircle, Search, Mail } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type Applicant = {
  id: string;
  full_name: string;
  cnic: string;
  email: string;
  phone: string;
};

type Interview = {
  id: string;
  status: string;
  overall_score: number | null;
  english_proficiency: number | null;
  confidence_rating: number | null;
  ai_summary: string | null;
  transcript: string | null;
  applicants: Applicant;
};

const MOCK_DATA: Interview[] = [
  {
    id: "mock-1",
    status: "scored",
    overall_score: 88,
    english_proficiency: 85,
    confidence_rating: 90,
    ai_summary: "Strong communication skills. Handled pressure well. Excellent vocabulary.",
    transcript: "AI: Tell me about yourself.\nApplicant: Hi, I'm John and I have 3 years of BPO experience.",
    applicants: {
      id: "app-1",
      full_name: "John Doe",
      cnic: "12345-6789012-3",
      email: "john@example.com",
      phone: "0300-1234567"
    }
  },
  {
    id: "mock-2",
    status: "approved",
    overall_score: 95,
    english_proficiency: 98,
    confidence_rating: 92,
    ai_summary: "Exceptional candidate. Fluent english and very confident demeanor.",
    transcript: "AI: Why Ibex?\nApplicant: Because it's the industry leader in customer experience.",
    applicants: {
      id: "app-2",
      full_name: "Sarah Ahmed",
      cnic: "54321-7654321-9",
      email: "sarah.ahmed@example.com",
      phone: "0333-9876543"
    }
  }
];

export default function AdminDashboard() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    if (supabase) {
      const { data, error } = await supabase
        .from("interviews")
        .select("*, applicants(*)")
        .order("overall_score", { ascending: false });
        
      if (error) {
        console.error("Error fetching data:", error);
        setInterviews(MOCK_DATA);
      } else {
        // If empty DB, show mock data for demonstration
        setInterviews(data.length > 0 ? data : MOCK_DATA);
      }
    } else {
      setInterviews(MOCK_DATA);
    }
    setLoading(false);
  };

  const handleApprove = async (interview: Interview) => {
    if (confirm(`Send approval email to ${interview.applicants.full_name}?`)) {
      try {
        await fetch("/api/email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            applicantId: interview.applicants.id,
            interviewId: interview.id,
            name: interview.applicants.full_name,
            email: interview.applicants.email,
          }),
        });
        alert("Email sent successfully!");
        fetchData();
      } catch (e) {
        console.error(e);
        alert("Failed to send email");
      }
    }
  };

  const filteredInterviews = interviews.filter((i) => 
    i.applicants?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    i.applicants?.cnic?.includes(searchTerm)
  );

  return (
    <div className="min-h-screen bg-slate-50 p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        
        <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-slate-200">
          <div className="flex items-center space-x-3">
            <div className="bg-blue-600 p-2 rounded-lg">
              <Briefcase className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">HR Dashboard</h1>
              <p className="text-sm text-slate-500">Manage walk-in interviews and AI evaluations</p>
            </div>
          </div>
          <div className="flex items-center space-x-2 w-72">
            <Search className="w-5 h-5 text-slate-400 absolute ml-3" />
            <Input 
              placeholder="Search by name or CNIC..." 
              className="pl-10"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <Card className="shadow-sm border-0 ring-1 ring-slate-200">
          <CardHeader>
            <CardTitle>Applicant Queue</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="py-8 text-center text-slate-500">Loading records...</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Applicant</TableHead>
                    <TableHead>CNIC</TableHead>
                    <TableHead>Overall Score</TableHead>
                    <TableHead>English</TableHead>
                    <TableHead>Confidence</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInterviews.map((interview) => (
                    <TableRow key={interview.id}>
                      <TableCell className="font-medium">
                        {interview.applicants?.full_name}
                        <div className="text-xs text-slate-500">{interview.applicants?.email}</div>
                      </TableCell>
                      <TableCell>{interview.applicants?.cnic}</TableCell>
                      <TableCell>
                        <span className="font-bold text-blue-600">{interview.overall_score || "N/A"}</span>
                      </TableCell>
                      <TableCell>{interview.english_proficiency || "N/A"}</TableCell>
                      <TableCell>{interview.confidence_rating || "N/A"}</TableCell>
                      <TableCell>
                        <Badge variant={interview.status === 'approved' ? 'default' : 'secondary'} className={interview.status === 'approved' ? 'bg-green-500' : ''}>
                          {interview.status.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-2">
                        
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="sm">View Details</Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                            <DialogHeader>
                              <DialogTitle>AI Evaluation: {interview.applicants?.full_name}</DialogTitle>
                              <DialogDescription>Interview transcript and AI metrics.</DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4">
                              <div className="p-4 bg-slate-50 rounded-lg border">
                                <h3 className="font-semibold mb-2">AI Summary</h3>
                                <p className="text-sm text-slate-700">{interview.ai_summary || "No summary available."}</p>
                              </div>
                              <div>
                                <h3 className="font-semibold mb-2">Full Transcript</h3>
                                <div className="p-4 bg-slate-100 rounded-lg text-sm font-mono whitespace-pre-wrap max-h-64 overflow-y-auto">
                                  {interview.transcript || "No transcript available."}
                                </div>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>

                        <Button 
                          size="sm" 
                          className="bg-green-600 hover:bg-green-700"
                          disabled={interview.status === 'approved'}
                          onClick={() => handleApprove(interview)}
                        >
                          <Mail className="w-4 h-4 mr-1" /> Approve
                        </Button>

                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
