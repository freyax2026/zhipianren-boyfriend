"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { getIntimacyLevel, checkMilestone, INTIMACY_LEVELS } from "@/lib/intimacy";

// ============ Types ============

interface CharacterInfo {
  id: string;
  name: string;
  title: string;
  description: string;
  greeting: string;
  avatar: string;
}

interface MessageSegment {
  type: "text" | "image";
  content: string;
  imageUrl?: string;
  imageLoading?: boolean;
  imageFailed?: boolean;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  segments: MessageSegment[];
  audioUrl?: string;
  audioLoading?: boolean;
  audioFailed?: boolean;
  audioDuration?: number;
  isVoice?: boolean; // user voice message
  timestamp: number;
}

// ============ Helpers ============

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function parseSegments(text: string): MessageSegment[] {
  const segments: MessageSegment[] = [];
  const lines = text.split("\n");
  let currentText = "";

  for (const line of lines) {
    if (line.startsWith("IMG. ")) {
      if (currentText.trim()) {
        segments.push({ type: "text", content: currentText.trim() });
        currentText = "";
      }
      segments.push({
        type: "image",
        content: line.slice(5).trim(),
      });
    } else {
      currentText += (currentText ? "\n" : "") + line;
    }
  }

  if (currentText.trim()) {
    segments.push({ type: "text", content: currentText.trim() });
  }

  return segments;
}

function extractTextFromSegments(segments: MessageSegment[]): string {
  return segments
    .filter((s) => s.type === "text")
    .map((s) => s.content)
    .join("\n");
}

function formatDuration(seconds: number): string {
  if (seconds < 1) return "1\"";
  return Math.round(seconds) + "\"";
}

// ============ Component ============

export default function ChatPage() {
  const params = useParams();
  const router = useRouter();
  const characterId = params.id as string;

  const [character, setCharacter] = useState<CharacterInfo | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");

  // Voice input state
  const [isVoiceMode, setIsVoiceMode] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);

  // Audio playback state
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);

  // Intimacy state
  const [chatRounds, setChatRounds] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const roundsSinceLastImage = useRef(0);
  const prevRoundsRef = useRef(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Auto-dismiss toast
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Load character info
  useEffect(() => {
    // Check login state
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }

    fetch("/api/characters")
      .then((res) => res.json())
      .then((data: CharacterInfo[]) => {
        const char = data.find((c) => c.id === characterId);
        if (char) {
          setCharacter(char);
          const greetingMsg: ChatMessage = {
            id: generateId(),
            role: "assistant",
            segments: [{ type: "text", content: char.greeting }],
            timestamp: Date.now(),
          };
          setMessages([greetingMsg]);
          generateTTS(char.id, char.greeting, greetingMsg.id);
        }
      });
  }, [characterId]);

  // Auto scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingText]);

  // TTS
  const generateTTS = useCallback(
    async (charId: string, text: string, messageId: string) => {
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ characterId: charId, text }),
        });
        const data = await res.json();

        if (data.audioUri) {
          // Estimate duration from audio size (rough: 1KB ≈ 0.1s for mp3@24kHz)
          const estimatedDuration = Math.max(1, (data.audioSize || 5000) / 5000);
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === messageId
                ? {
                    ...msg,
                    audioUrl: data.audioUri,
                    audioLoading: false,
                    audioDuration: estimatedDuration,
                  }
                : msg
            )
          );
        } else {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === messageId
                ? { ...msg, audioLoading: false, audioFailed: true }
                : msg
            )
          );
        }
      } catch {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === messageId
              ? { ...msg, audioLoading: false, audioFailed: true }
              : msg
          )
        );
      }
    },
    []
  );

  // Image generation
  const generateImage = useCallback(
    async (charId: string, imagePrompt: string, messageId: string) => {
      try {
        const res = await fetch("/api/generate-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ characterId: charId, imagePrompt }),
        });
        const data = await res.json();

        if (data.imageUrl) {
          setMessages((prev) =>
            prev.map((msg) => {
              if (msg.id !== messageId) return msg;
              return {
                ...msg,
                segments: msg.segments.map((seg) =>
                  seg.type === "image" && seg.content === imagePrompt
                    ? { ...seg, imageUrl: data.imageUrl, imageLoading: false }
                    : seg
                ),
              };
            })
          );
        } else {
          setMessages((prev) =>
            prev.map((msg) => {
              if (msg.id !== messageId) return msg;
              return {
                ...msg,
                segments: msg.segments.map((seg) =>
                  seg.type === "image" && seg.content === imagePrompt
                    ? { ...seg, imageLoading: false, imageFailed: true }
                    : seg
                ),
              };
            })
          );
        }
      } catch {
        setMessages((prev) =>
          prev.map((msg) => {
            if (msg.id !== messageId) return msg;
            return {
              ...msg,
              segments: msg.segments.map((seg) =>
                seg.type === "image" && seg.content === imagePrompt
                  ? { ...seg, imageLoading: false, imageFailed: true }
                  : seg
              ),
            };
          })
        );
      }
    },
    []
  );

  // Send message (text or voice-to-text)
  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isStreaming || !character) return;

      const userText = text.trim();

      const userMsg: ChatMessage = {
        id: generateId(),
        role: "user",
        segments: [{ type: "text", content: userText }],
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userMsg]);

      const historyForLLM = messagesRef.current
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({
          role: m.role,
          content: extractTextFromSegments(m.segments),
        }));
      historyForLLM.push({ role: "user", content: userText });

      roundsSinceLastImage.current += 1;
      const forceSelfie = roundsSinceLastImage.current >= 8;

      // Track intimacy rounds
      prevRoundsRef.current = chatRounds;
      const newRounds = chatRounds + 1;
      setChatRounds(newRounds);

      setIsStreaming(true);
      setStreamingText("");

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            characterId,
            messages: historyForLLM,
            forceSelfie,
          }),
        });

        if (!response.ok || !response.body) {
          throw new Error("Chat request failed");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullText = "";
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") continue;
              try {
                const parsed = JSON.parse(data);
                if (parsed.content) {
                  fullText += parsed.content;
                  setStreamingText(fullText);
                }
              } catch {
                // skip
              }
            }
          }
        }

        setStreamingText("");
        setIsStreaming(false);

        const segments = parseSegments(fullText);
        const assistantMsg: ChatMessage = {
          id: generateId(),
          role: "assistant",
          segments,
          timestamp: Date.now(),
        };
        setMessages((prev) => [...prev, assistantMsg]);

        const hasImage = segments.some((s) => s.type === "image");
        if (hasImage) {
          roundsSinceLastImage.current = 0;
        }

        for (const seg of segments) {
          if (seg.type === "image") {
            generateImage(characterId, seg.content, assistantMsg.id);
          }
        }

        const textContent = extractTextFromSegments(segments);
        if (textContent) {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsg.id
                ? { ...msg, audioLoading: true }
                : msg
            )
          );
          generateTTS(characterId, textContent, assistantMsg.id);
        }

        // Check intimacy milestone
        const milestone = checkMilestone(newRounds, prevRoundsRef.current);
        if (milestone) {
          const userStr = localStorage.getItem('user');
          const user = userStr ? JSON.parse(userStr) : null;
          if (user) {
            try {
              await fetch("/api/game-records", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  userId: user.id,
                  characterId,
                  intimacyLevel: milestone.level,
                  milestoneName: milestone.name,
                  totalRounds: newRounds,
                }),
              });
            } catch {
              // Save failed silently
            }
            setToastMessage(`亲密度升级！与${character.name}达到「${milestone.name}」！您的游戏记录已经保存`);
          } else {
            setToastMessage(`亲密度升级！与${character.name}达到「${milestone.name}」！登录后可保存你的游戏记录`);
          }
        }
      } catch {
        setIsStreaming(false);
        setStreamingText("");
      }
    },
    [isStreaming, character, characterId, generateTTS, generateImage, chatRounds]
  );

  // Handle text input submit
  const handleTextSubmit = useCallback(() => {
    if (!inputText.trim()) return;
    sendMessage(inputText);
    setInputText("");
  }, [inputText, sendMessage]);

  // Play audio
  const playAudio = useCallback(
    (audioUrl: string, messageId: string) => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      setPlayingMessageId(messageId);

      audio.onended = () => {
        setPlayingMessageId(null);
      };
      audio.onerror = () => {
        setPlayingMessageId(null);
      };
      audio.play().catch(() => {
        setPlayingMessageId(null);
      });
    },
    []
  );

  // Stop audio
  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingMessageId(null);
  }, []);

  // Voice recording
  const startRecording = useCallback(async () => {
    // #region debug-point B:recording-entry
    fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "B", location: "src/app/chat/[id]/page.tsx:startRecording", msg: "[DEBUG] startRecording called", data: { isRecording, isProcessingVoice, isStreaming, hasMediaDevices: !!navigator.mediaDevices, hasGetUserMedia: !!navigator.mediaDevices?.getUserMedia, hasMediaRecorder: typeof MediaRecorder !== "undefined", userAgent: navigator.userAgent, protocol: window.location.protocol, host: window.location.host }, ts: Date.now() }) }).catch(() => {});
    // #endregion
    if (isRecording || isProcessingVoice || isStreaming) return;

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      // #region debug-point B:unsupported
      fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "B", location: "src/app/chat/[id]/page.tsx:unsupported", msg: "[DEBUG] recording api unsupported", data: { hasMediaDevices: !!navigator.mediaDevices, hasGetUserMedia: !!navigator.mediaDevices?.getUserMedia, hasMediaRecorder: typeof MediaRecorder !== "undefined" }, ts: Date.now() }) }).catch(() => {});
      // #endregion
      setToastMessage("当前浏览器不支持录音功能");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const options = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? { mimeType: "audio/webm;codecs=opus" }
        : MediaRecorder.isTypeSupported("audio/webm")
          ? { mimeType: "audio/webm" }
          : undefined;
      const mediaRecorder = new MediaRecorder(stream, options);
      // #region debug-point A:gum-success
      fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "A", location: "src/app/chat/[id]/page.tsx:getUserMedia", msg: "[DEBUG] getUserMedia succeeded", data: { trackCount: stream.getTracks().length, options, recorderMimeType: mediaRecorder.mimeType, recorderState: mediaRecorder.state }, ts: Date.now() }) }).catch(() => {});
      // #endregion
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        // #region debug-point D:dataavailable
        fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "D", location: "src/app/chat/[id]/page.tsx:ondataavailable", msg: "[DEBUG] recorder data available", data: { size: e.data.size, type: e.data.type }, ts: Date.now() }) }).catch(() => {});
        // #endregion
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaRecorderRef.current = null;
        setIsRecording(false);
        // #region debug-point C:onstop
        fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "C", location: "src/app/chat/[id]/page.tsx:onstop", msg: "[DEBUG] recorder stopped", data: { chunkCount: audioChunksRef.current.length, recorderMimeType: mediaRecorder.mimeType }, ts: Date.now() }) }).catch(() => {});
        // #endregion

        if (!audioChunksRef.current.length) {
          return;
        }

        const blob = new Blob(audioChunksRef.current, {
          type: mediaRecorder.mimeType || "audio/webm",
        });
        // #region debug-point D:blob
        fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "D", location: "src/app/chat/[id]/page.tsx:blob", msg: "[DEBUG] audio blob created", data: { size: blob.size, type: blob.type }, ts: Date.now() }) }).catch(() => {});
        // #endregion
        setIsProcessingVoice(true);

        try {
          const reader = new FileReader();
          reader.onloadend = async () => {
            const base64Data = (reader.result as string).split(",")[1];
            // #region debug-point E:asr-request
            fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "E", location: "src/app/chat/[id]/page.tsx:asr-request", msg: "[DEBUG] sending audio to ASR", data: { base64Length: base64Data?.length || 0 }, ts: Date.now() }) }).catch(() => {});
            // #endregion
            try {
              const res = await fetch("/api/asr", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ audioBase64: base64Data }),
              });
              const data = await res.json();
              // #region debug-point E:asr-response
              fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "E", location: "src/app/chat/[id]/page.tsx:asr-response", msg: "[DEBUG] ASR response received", data: { ok: res.ok, status: res.status, hasText: !!data.text, textLength: data.text?.length || 0, error: data.error }, ts: Date.now() }) }).catch(() => {});
              // #endregion

              if (data.text && data.text.trim()) {
                sendMessage(data.text.trim());
              } else {
                setToastMessage("没听清，再说一次吧");
              }
            } catch (error) {
              // #region debug-point E:asr-fetch-error
              fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "E", location: "src/app/chat/[id]/page.tsx:asr-fetch-error", msg: "[DEBUG] ASR fetch failed", data: { name: error instanceof Error ? error.name : String(error), message: error instanceof Error ? error.message : String(error) }, ts: Date.now() }) }).catch(() => {});
              // #endregion
              setToastMessage("语音识别失败，请稍后再试");
            } finally {
              setIsProcessingVoice(false);
            }
          };
          reader.readAsDataURL(blob);
        } catch {
          setToastMessage("语音处理失败，请稍后再试");
          setIsProcessingVoice(false);
        }
      };

      mediaRecorder.start();
      // #region debug-point C:started
      fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "C", location: "src/app/chat/[id]/page.tsx:started", msg: "[DEBUG] mediaRecorder started", data: { state: mediaRecorder.state }, ts: Date.now() }) }).catch(() => {});
      // #endregion
      setIsRecording(true);
    } catch (error) {
      // #region debug-point A:gum-error
      fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "A", location: "src/app/chat/[id]/page.tsx:getUserMedia-catch", msg: "[DEBUG] getUserMedia failed", data: { name: error instanceof Error ? error.name : String(error), message: error instanceof Error ? error.message : String(error) }, ts: Date.now() }) }).catch(() => {});
      // #endregion
      setIsRecording(false);
      setToastMessage("无法使用麦克风，请检查浏览器录音权限");
    }
  }, [isRecording, isProcessingVoice, isStreaming, sendMessage]);

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    // #region debug-point C:stop-called
    fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "C", location: "src/app/chat/[id]/page.tsx:stopRecording", msg: "[DEBUG] stopRecording called", data: { hasRecorder: !!recorder, recorderState: recorder?.state }, ts: Date.now() }) }).catch(() => {});
    // #endregion
    if (recorder && recorder.state === "recording") {
      recorder.stop();
    }
  }, []);

  // Image overlay
  const [enlargedImage, setEnlargedImage] = useState<string | null>(null);

  if (!character) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F5]">
        <div className="w-6 h-6 border-2 border-pink-300 border-t-pink-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F5F5] max-w-lg mx-auto relative">
      {/* Top Bar */}
      <div className="sticky top-0 z-20 bg-[#EDEDED] border-b border-gray-200 px-4 py-3 flex items-center gap-3">
        <button
          onClick={() => router.push("/")}
          className="text-gray-600 hover:text-gray-800 transition-colors"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path
              d="M15 19l-7-7 7-7"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <div className="flex items-center gap-2 flex-1">
          <div className="w-9 h-9 rounded-full overflow-hidden">
            <img
              src={character.avatar}
              alt={character.name}
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <div className="font-semibold text-sm text-gray-800">
              {character.name}
            </div>
            <div className="text-xs text-gray-500 flex items-center gap-1">
              <span>{character.title}</span>
              <span className="text-pink-400">·</span>
              <span className="text-pink-500">
                {getIntimacyLevel(chatRounds).name}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {/* Avatar for assistant */}
            {msg.role === "assistant" && (
              <div className="w-10 h-10 rounded-full overflow-hidden flex-shrink-0 mr-2 mt-1">
                <img
                  src={character.avatar}
                  alt={character.name}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className={`max-w-[75%] space-y-1`}>
              {msg.segments.map((seg, segIdx) => {
                // Image segment
                if (seg.type === "image") {
                  if (seg.imageLoading) {
                    return (
                      <div
                        key={segIdx}
                        className="bg-white rounded-xl rounded-tl-sm shadow-sm border border-gray-100 p-3 flex items-center gap-2"
                      >
                        <div className="w-5 h-5 border-2 border-pink-300 border-t-pink-500 rounded-full animate-spin" />
                        <span className="text-xs text-gray-400">
                          正在生成自拍...
                        </span>
                      </div>
                    );
                  }
                  if (seg.imageFailed) {
                    return (
                      <div
                        key={segIdx}
                        className="bg-white rounded-xl rounded-tl-sm shadow-sm border border-gray-100 p-3"
                      >
                        <div className="flex flex-col items-center gap-1 text-gray-400">
                          <svg
                            width="32"
                            height="32"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                          >
                            <rect x="3" y="3" width="18" height="18" rx="2" />
                            <circle cx="8.5" cy="8.5" r="1.5" />
                            <path d="M21 15l-5-5L5 21" />
                          </svg>
                          <span className="text-xs">图片加载失败</span>
                        </div>
                      </div>
                    );
                  }
                  if (seg.imageUrl) {
                    return (
                      <div
                        key={segIdx}
                        className="rounded-xl overflow-hidden shadow-sm cursor-pointer max-w-[200px]"
                        onClick={() => setEnlargedImage(seg.imageUrl!)}
                      >
                        <img
                          src={seg.imageUrl}
                          alt="自拍"
                          className="w-full object-cover"
                        />
                      </div>
                    );
                  }
                  return null;
                }

                // Text segment - for assistant, show as voice bubble + text transcript
                if (msg.role === "assistant") {
                  return (
                    <div key={segIdx} className="space-y-1">
                      {/* WeChat-style voice bubble */}
                      {msg.audioLoading ? (
                        <div className="bg-white rounded-xl rounded-tl-sm shadow-sm border border-gray-100 px-3 py-2.5 flex items-center gap-2">
                          <div className="w-4 h-4 border-2 border-gray-300 border-t-gray-500 rounded-full animate-spin" />
                          <span className="text-xs text-gray-400">
                            语音生成中...
                          </span>
                        </div>
                      ) : msg.audioFailed ? (
                        <div className="bg-white rounded-xl rounded-tl-sm shadow-sm border border-gray-100 px-3 py-2.5 flex items-center gap-2 text-gray-400">
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span className="text-xs">语音加载失败</span>
                        </div>
                      ) : msg.audioUrl ? (
                        <button
                          onClick={() => {
                            if (playingMessageId === msg.id) {
                              stopAudio();
                            } else {
                              playAudio(msg.audioUrl!, msg.id);
                            }
                          }}
                          className="bg-white rounded-xl rounded-tl-sm shadow-sm border border-gray-100 px-3 py-2.5 flex items-center gap-2.5 hover:bg-gray-50 active:bg-gray-100 transition-colors min-w-[120px]"
                        >
                          {/* Play/Pause icon */}
                          <div className="w-7 h-7 rounded-full bg-[#FF6B81]/10 flex items-center justify-center flex-shrink-0">
                            {playingMessageId === msg.id ? (
                              <svg
                                width="12"
                                height="12"
                                viewBox="0 0 24 24"
                                fill="#FF6B81"
                              >
                                <rect x="6" y="4" width="4" height="16" />
                                <rect x="14" y="4" width="4" height="16" />
                              </svg>
                            ) : (
                              <svg
                                width="12"
                                height="12"
                                viewBox="0 0 24 24"
                                fill="#FF6B81"
                              >
                                <path d="M8 5v14l11-7z" />
                              </svg>
                            )}
                          </div>
                          {/* Waveform bars */}
                          <div className="flex items-center gap-[2px] h-5">
                            {[3, 5, 8, 12, 8, 6, 10, 7, 4, 6, 9, 5, 3].map(
                              (h, i) => (
                                <div
                                  key={i}
                                  className="w-[2px] bg-[#FF6B81]/40 rounded-full"
                                  style={{
                                    height: `${h * 1.5}px`,
                                    animationDelay: `${i * 0.05}s`,
                                  }}
                                />
                              )
                            )}
                          </div>
                          {/* Duration */}
                          <span className="text-xs text-gray-400 ml-1">
                            {formatDuration(msg.audioDuration || 3)}
                          </span>
                        </button>
                      ) : null}

                      {/* Text transcript below voice bubble */}
                      <div className="bg-white rounded-xl rounded-tl-sm shadow-sm border border-gray-100 px-3 py-2 text-[15px] leading-relaxed text-gray-800 break-words">
                        {seg.content}
                      </div>
                    </div>
                  );
                }

                // User text message
                return (
                  <div
                    key={segIdx}
                    className="px-3 py-2 rounded-xl text-[15px] leading-relaxed break-words bg-[#95EC69] text-gray-800 rounded-tr-sm"
                  >
                    {seg.content}
                  </div>
                );
              })}

              {/* User voice message */}
              {msg.role === "user" && msg.isVoice && msg.audioUrl && (
                <button
                  onClick={() => {
                    if (playingMessageId === msg.id) {
                      stopAudio();
                    } else {
                      playAudio(msg.audioUrl!, msg.id);
                    }
                  }}
                  className="px-3 py-2.5 rounded-xl bg-[#95EC69] rounded-tr-sm flex items-center gap-2.5 hover:bg-[#8ADE5E] active:bg-[#7BD053] transition-colors min-w-[120px]"
                >
                  {/* Duration */}
                  <span className="text-xs text-gray-600">
                    {formatDuration(msg.audioDuration || 2)}
                  </span>
                  {/* Waveform bars (reversed for user) */}
                  <div className="flex items-center gap-[2px] h-5">
                    {[3, 5, 8, 12, 8, 6, 10, 7, 4, 6, 9, 5, 3].map((h, i) => (
                      <div
                        key={i}
                        className="w-[2px] bg-gray-600/30 rounded-full"
                        style={{ height: `${h * 1.5}px` }}
                      />
                    ))}
                  </div>
                  {/* Play/Pause icon */}
                  <div className="w-7 h-7 rounded-full bg-white/30 flex items-center justify-center flex-shrink-0">
                    {playingMessageId === msg.id ? (
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="gray"
                      >
                        <rect x="6" y="4" width="4" height="16" />
                        <rect x="14" y="4" width="4" height="16" />
                      </svg>
                    ) : (
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="gray"
                      >
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    )}
                  </div>
                </button>
              )}
            </div>

            {/* Avatar for user */}
            {msg.role === "user" && (
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-pink-300 to-pink-500 flex-shrink-0 ml-2 mt-1 flex items-center justify-center text-white text-sm font-medium">
                我
              </div>
            )}
          </div>
        ))}

        {/* Streaming indicator */}
        {isStreaming && streamingText && (
          <div className="flex justify-start">
            <div className="w-10 h-10 rounded-full overflow-hidden flex-shrink-0 mr-2 mt-1">
              <img
                src={character.avatar}
                alt={character.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="max-w-[75%] bg-white rounded-xl rounded-tl-sm shadow-sm border border-gray-100 px-3 py-2 text-[15px] leading-relaxed text-gray-800">
              {streamingText}
              <span className="inline-block w-0.5 h-4 bg-pink-400 animate-pulse ml-0.5 align-middle" />
            </div>
          </div>
        )}

        {isStreaming && !streamingText && (
          <div className="flex justify-start">
            <div className="w-10 h-10 rounded-full overflow-hidden flex-shrink-0 mr-2 mt-1">
              <img
                src={character.avatar}
                alt={character.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="bg-white rounded-xl rounded-tl-sm shadow-sm border border-gray-100 px-4 py-3 flex items-center gap-1.5">
              <div
                className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                style={{ animationDelay: "0ms" }}
              />
              <div
                className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                style={{ animationDelay: "150ms" }}
              />
              <div
                className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                style={{ animationDelay: "300ms" }}
              />
            </div>
          </div>
        )}

        {/* Voice processing indicator */}
        {isProcessingVoice && (
          <div className="flex justify-end">
            <div className="max-w-[75%] bg-[#95EC69] rounded-xl rounded-tr-sm px-3 py-2 flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-green-600 border-t-green-800 rounded-full animate-spin" />
              <span className="text-sm text-gray-700">语音识别中...</span>
            </div>
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-pink-300 to-pink-500 flex-shrink-0 ml-2 mt-1 flex items-center justify-center text-white text-sm font-medium">
              我
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="sticky bottom-0 z-20 bg-[#F7F7F7] border-t border-gray-200 px-3 py-2">
        {!isVoiceMode ? (
          /* Text input mode */
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsVoiceMode(true)}
              className="w-10 h-10 rounded-full flex items-center justify-center text-gray-500 hover:text-pink-400 hover:bg-pink-50 transition-colors flex-shrink-0"
              title="语音输入"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="8" y1="23" x2="16" y2="23" />
              </svg>
            </button>
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleTextSubmit();
                }
              }}
              placeholder="输入消息..."
              disabled={isStreaming}
              className="flex-1 bg-white rounded-full px-4 py-2.5 text-sm outline-none border border-gray-200 focus:border-pink-300 focus:ring-1 focus:ring-pink-200 transition-all disabled:opacity-50"
            />
            <button
              onClick={handleTextSubmit}
              disabled={isStreaming || !inputText.trim()}
              className="w-10 h-10 rounded-full bg-pink-400 hover:bg-pink-500 active:bg-pink-600 flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            </button>
          </div>
        ) : (
          /* Voice input mode - Hold to talk */
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsVoiceMode(false)}
              className="w-10 h-10 rounded-full flex items-center justify-center text-gray-500 hover:text-pink-400 hover:bg-pink-50 transition-colors flex-shrink-0"
              title="键盘输入"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10" />
              </svg>
            </button>
            <button
              onMouseDown={() => startRecording()}
              onMouseUp={() => stopRecording()}
              onTouchStart={(e) => {
                e.preventDefault();
                startRecording();
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                stopRecording();
              }}
              disabled={isStreaming || isProcessingVoice}
              className={`flex-1 py-3 rounded-full text-sm font-medium transition-all select-none ${
                isRecording
                  ? "bg-red-400 text-white scale-95"
                  : isProcessingVoice
                    ? "bg-gray-200 text-gray-400"
                    : "bg-white text-gray-600 border border-gray-200 active:bg-gray-100"
              }`}
            >
              {isRecording
                ? "松开 发送"
                : isProcessingVoice
                  ? "识别中..."
                  : "按住 说话"}
            </button>
            <div className="w-10 h-10 flex-shrink-0" /> {/* Spacer for alignment */}
          </div>
        )}
      </div>

      {/* Recording overlay */}
      {isRecording && (
        <div className="fixed inset-0 z-30 bg-black/30 flex items-center justify-center pointer-events-none">
          <div className="bg-white rounded-2xl px-6 py-4 flex flex-col items-center gap-2 shadow-xl">
            <div className="flex items-center gap-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="w-1.5 bg-pink-400 rounded-full animate-pulse"
                  style={{
                    height: `${12 + Math.random() * 16}px`,
                    animationDelay: `${i * 0.15}s`,
                    animationDuration: "0.6s",
                  }}
                />
              ))}
            </div>
            <span className="text-sm text-gray-500">松开发送</span>
          </div>
        </div>
      )}

      {/* Intimacy Milestone Toast */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 animate-bounce">
          <div className="bg-gradient-to-r from-pink-500 to-rose-400 text-white px-5 py-3 rounded-2xl shadow-lg text-sm font-medium max-w-[80vw] text-center">
            {toastMessage}
          </div>
        </div>
      )}

      {/* Image Enlarged Overlay */}
      {enlargedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setEnlargedImage(null)}
        >
          <img
            src={enlargedImage}
            alt="enlarged"
            className="max-w-full max-h-full object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            onClick={() => setEnlargedImage(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-white"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
