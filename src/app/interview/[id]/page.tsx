"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Mic, MicOff, Loader2, PlayCircle, StopCircle, User, Bot } from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };

export default function InterviewPage() {
  const { id } = useParams();
  const router = useRouter();

  const [isStarted, setIsStarted] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const [transcript, setTranscript] = useState("");
  const [history, setHistory] = useState<Message[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);

  // Initialize the interview by sending an empty message to trigger the AI's greeting
  const startInterview = async () => {
    setIsStarted(true);
    await sendToAI("", []);
  };

  const startMicrophone = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Get Deepgram temporary key
      let key = null;
      try {
        const response = await fetch("/api/speech/token");
        const resJson = await response.json();
        key = resJson.key;
      } catch (e) {
        console.warn("Failed to fetch token", e);
      }
      
      if (!key || key.startsWith("mock")) {
        console.warn("Speech-to-Text API key missing. Using browser SpeechRecognition as fallback.");
        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (!SpeechRecognition) {
          alert("Your browser does not support SpeechRecognition. Please use Chrome or Edge.");
          return;
        }
        
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        
        let finalStr = "";
        recognition.onstart = () => setIsListening(true);
        recognition.onresult = (event: any) => {
          let interimTranscript = "";
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              finalStr += event.results[i][0].transcript + " ";
            } else {
              interimTranscript += event.results[i][0].transcript;
            }
          }
          setTranscript(finalStr + interimTranscript);
        };
        recognition.onerror = (event: any) => console.error("Speech recognition error", event.error);
        recognition.onend = () => setIsListening(false);
        
        (window as any).currentRecognition = recognition;
        recognition.start();
        return;
      }

      // Connect to Deepgram WebSocket
      const socket = new WebSocket("wss://api.deepgram.com/v1/listen?encoding=linear16&sample_rate=16000&channels=1", ["token", key]);
      socketRef.current = socket;

      socket.onopen = () => {
        setIsListening(true);
        mediaRecorderRef.current = new MediaRecorder(stream);
        
        mediaRecorderRef.current.addEventListener("dataavailable", async (event) => {
          if (event.data.size > 0 && socket.readyState === 1) {
            socket.send(event.data);
          }
        });

        // Start slicing audio into small chunks (250ms)
        mediaRecorderRef.current.start(250);
      };

      socket.onmessage = (message) => {
        const received = JSON.parse(message.data);
        const newTranscript = received.channel?.alternatives[0]?.transcript;
        if (newTranscript && received.is_final) {
          setTranscript((prev) => prev + " " + newTranscript);
        }
      };

      socket.onclose = () => {
        setIsListening(false);
      };

    } catch (err) {
      console.error("Error accessing microphone:", err);
      alert("Microphone access is required for the interview.");
    }
  };

  const stopMicrophoneAndSubmit = async () => {
    if (mediaRecorderRef.current && isListening) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
    if (socketRef.current) {
      socketRef.current.close();
    }
    if ((window as any).currentRecognition) {
      (window as any).currentRecognition.stop();
      (window as any).currentRecognition = null;
    }
    setIsListening(false);

    if (transcript.trim().length > 0) {
      const userMessage = transcript.trim();
      setTranscript("");
      
      const updatedHistory: Message[] = [...history, { role: "user", content: userMessage }];
      setHistory(updatedHistory);
      
      await sendToAI(userMessage, history);
    }
  };

  const sendToAI = async (message: string, currentHistory: Message[]) => {
    setIsThinking(true);
    
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history: currentHistory }),
      });

      const data = await res.json();
      setIsThinking(false);

      if (data.text) {
        setHistory(prev => [...prev, { role: "assistant", content: data.text }]);
        
        if (data.audio) {
          playAudioBase64(data.audio);
        } else {
          playBrowserTTS(data.text);
        }
      }
    } catch (err) {
      console.error("Error communicating with AI", err);
      setIsThinking(false);
    }
  };

  const playAudioBase64 = (base64Data: string) => {
    setIsSpeaking(true);
    const audioSrc = `data:audio/mpeg;base64,${base64Data}`;
    const audio = new Audio(audioSrc);
    currentAudioRef.current = audio;
    
    audio.onended = () => {
      setIsSpeaking(false);
      // Auto-start microphone for the user to reply
      startMicrophone();
    };

    audio.play().catch(e => {
      console.error("Failed to play audio automatically. Browser policy?", e);
      setIsSpeaking(false);
    });
  };

  const playBrowserTTS = (text: string) => {
    setIsSpeaking(true);
    const utterance = new SpeechSynthesisUtterance(text);
    
    // Attempt to pick a natural English voice
    const voices = window.speechSynthesis.getVoices();
    const engVoice = voices.find(v => (v.lang.includes('en') || v.lang.includes('EN')) && (v.name.includes('Google') || v.name.includes('Female') || v.name.includes('Zira')));
    if (engVoice) utterance.voice = engVoice;

    utterance.onend = () => {
      setIsSpeaking(false);
      startMicrophone();
    };
    utterance.onerror = (e) => {
      console.error("Browser TTS error:", e);
      setIsSpeaking(false);
    };
    window.speechSynthesis.speak(utterance);
  };

  // Clean up
  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      }
      if (socketRef.current) socketRef.current.close();
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center py-12 px-4">
      <div className="max-w-4xl w-full space-y-6">
        
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Live Interview Session</h1>
            <p className="text-slate-500">Applicant ID: <span className="font-mono text-xs bg-slate-200 px-1 py-0.5 rounded">{id}</span></p>
          </div>
          <div className="flex space-x-2">
            {!isStarted ? (
              <Button onClick={startInterview} className="bg-blue-600 hover:bg-blue-700">
                <PlayCircle className="w-4 h-4 mr-2" /> Start Session
              </Button>
            ) : (
              <Button 
                variant="outline" 
                className="text-red-600 border-red-200 hover:bg-red-50" 
                onClick={async () => {
                  setIsThinking(true);
                  // Compile full transcript
                  const fullTranscript = history.map(h => `${h.role}: ${h.content}`).join('\n');
                  try {
                    await fetch('/api/score', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ interviewId: id, transcript: fullTranscript })
                    });
                  } catch (e) {
                    console.error("Failed to score interview", e);
                  }
                  alert("Interview Complete! Your results have been saved for HR review.");
                  router.push('/');
                }}
              >
                <StopCircle className="w-4 h-4 mr-2" /> End Interview
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* AI Status Panel */}
          <Card className="col-span-1 shadow-sm border-0 ring-1 ring-slate-200">
            <CardHeader>
              <CardTitle className="text-lg flex items-center">
                <Bot className="w-5 h-5 mr-2 text-blue-600" /> Virtual Recruiter
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center justify-center py-8 space-y-4">
              
              <div className="relative">
                <div className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-500 ${isSpeaking ? 'bg-blue-100 scale-110 shadow-lg shadow-blue-200' : isThinking ? 'bg-amber-100 animate-pulse' : 'bg-slate-100'}`}>
                  <Bot className={`w-16 h-16 ${isSpeaking ? 'text-blue-600' : isThinking ? 'text-amber-500' : 'text-slate-400'}`} />
                </div>
                {/* Micro-animations rings */}
                {isSpeaking && (
                  <div className="absolute inset-0 rounded-full border-4 border-blue-400 animate-ping opacity-20"></div>
                )}
              </div>

              <div className="text-center font-medium text-slate-700 h-6">
                {isThinking ? "Thinking..." : isSpeaking ? "Speaking..." : "Listening..."}
              </div>

            </CardContent>
          </Card>

          {/* Transcript & Controls Panel */}
          <Card className="col-span-1 md:col-span-2 shadow-sm border-0 ring-1 ring-slate-200 flex flex-col h-[500px]">
            <CardHeader className="border-b bg-slate-50/50 pb-4">
              <CardTitle className="text-lg">Conversation</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto p-6 space-y-4">
              
              {history.length === 0 && !isStarted && (
                <div className="h-full flex items-center justify-center text-slate-400">
                  Click "Start Session" to begin the interview.
                </div>
              )}

              {history.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-3 ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-slate-100 text-slate-800 rounded-bl-none'}`}>
                    <p className="text-sm">{msg.content}</p>
                  </div>
                </div>
              ))}

              {/* Live Transcript Preview */}
              {transcript && (
                <div className="flex justify-end opacity-70">
                  <div className="max-w-[80%] rounded-2xl px-4 py-3 bg-blue-100 text-blue-900 rounded-br-none border border-blue-200">
                    <p className="text-sm italic">{transcript} <span className="animate-pulse">...</span></p>
                  </div>
                </div>
              )}

              {isThinking && (
                <div className="flex justify-start">
                  <div className="bg-slate-100 rounded-2xl px-4 py-3 rounded-bl-none flex space-x-1 items-center h-10">
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce delay-100"></div>
                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce delay-200"></div>
                  </div>
                </div>
              )}

            </CardContent>
            
            {/* Action Bar */}
            <div className="p-4 border-t bg-white flex justify-center space-x-4">
              {!isListening ? (
                <Button 
                  onClick={startMicrophone} 
                  disabled={isThinking || isSpeaking || !isStarted}
                  className="bg-blue-600 hover:bg-blue-700 w-48"
                >
                  <Mic className="w-4 h-4 mr-2" /> Start Speaking
                </Button>
              ) : (
                <Button 
                  onClick={stopMicrophoneAndSubmit}
                  variant="destructive"
                  className="w-48"
                >
                  <MicOff className="w-4 h-4 mr-2" /> Done Speaking
                </Button>
              )}
            </div>
          </Card>
        </div>

      </div>
    </div>
  );
}
