"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Bot, UserRound, Briefcase } from "lucide-react";

const formSchema = z.object({
  fullName: z.string().min(2, {
    message: "Name must be at least 2 characters.",
  }),
  cnic: z.string().regex(/^\d{5}-\d{7}-\d{1}$/, {
    message: "CNIC must be in format 12345-1234567-1",
  }),
  email: z.string().email({
    message: "Please enter a valid email address.",
  }),
  phone: z.string().min(10, {
    message: "Please enter a valid phone number.",
  }),
});

export default function OnboardingPage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      fullName: "",
      cnic: "",
      email: "",
      phone: "",
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsSubmitting(true);
    
    try {
      const response = await fetch("/api/applicants", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(values),
      });
      
      const data = await response.json();
      
      if (response.ok) {
        router.push(`/interview/${data.applicantId}`);
      } else {
        console.error("Failed to register applicant", data.error);
        alert("Failed to register. Please try again.");
      }
    } catch (error) {
      console.error("Error submitting form", error);
      alert("An error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-5xl w-full grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        
        {/* Left Side: Branding / Info */}
        <div className="space-y-6 p-6">
          <div className="inline-flex items-center space-x-2 bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-sm font-medium">
            <Briefcase size={16} />
            <span>Ibex Virtual Careers</span>
          </div>
          <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">
            Next-Generation <br className="hidden md:block"/>
            <span className="text-blue-600">Walk-in Interviews</span>
          </h1>
          <p className="text-lg text-slate-600">
            Skip the physical queue. Speak directly with our AI recruiter, demonstrate your communication skills, and fast-track your BPO career from the comfort of your home.
          </p>
          
          <div className="flex items-center space-x-4 text-sm text-slate-500 pt-4">
            <div className="flex items-center space-x-1">
              <Bot className="w-5 h-5 text-slate-400" />
              <span>Real-time AI interaction</span>
            </div>
            <div className="flex items-center space-x-1">
              <UserRound className="w-5 h-5 text-slate-400" />
              <span>Unbiased scoring</span>
            </div>
          </div>
        </div>

        {/* Right Side: Registration Form */}
        <Card className="w-full shadow-lg border-0 ring-1 ring-slate-200/50">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-2xl font-bold">Start Your Interview</CardTitle>
            <CardDescription>
              Enter your details below to initialize your personalized AI interview session.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              
              <div className="space-y-2">
                <Label htmlFor="fullName" className="text-slate-700">Full Name</Label>
                <Input id="fullName" placeholder="John Doe" className="bg-slate-50/50" {...register("fullName")} />
                {errors.fullName && <p className="text-sm text-red-500 font-medium">{errors.fullName.message}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cnic" className="text-slate-700">CNIC Number</Label>
                  <Input id="cnic" placeholder="12345-1234567-1" className="bg-slate-50/50" {...register("cnic")} />
                  {errors.cnic && <p className="text-sm text-red-500 font-medium">{errors.cnic.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-slate-700">Phone Number</Label>
                  <Input id="phone" placeholder="0300-1234567" className="bg-slate-50/50" {...register("phone")} />
                  {errors.phone && <p className="text-sm text-red-500 font-medium">{errors.phone.message}</p>}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="text-slate-700">Email Address</Label>
                <Input id="email" type="email" placeholder="john@example.com" className="bg-slate-50/50" {...register("email")} />
                {errors.email && <p className="text-sm text-red-500 font-medium">{errors.email.message}</p>}
              </div>

              <Button 
                type="submit" 
                className="w-full mt-6 bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm transition-all"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Initializing AI Session..." : "Begin Interview Now"}
              </Button>
              
            </form>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
