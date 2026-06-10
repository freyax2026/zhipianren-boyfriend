import { NextRequest, NextResponse } from "next/server";
import { ASRClient, Config, HeaderUtils } from "coze-coding-dev-sdk";

export async function POST(request: NextRequest) {
  try {
    const { audioBase64 } = await request.json();
    // #region debug-point E:api-entry
    fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "E", location: "src/app/api/asr/route.ts:entry", msg: "[DEBUG] ASR API called", data: { hasAudio: !!audioBase64, base64Length: audioBase64?.length || 0 }, ts: Date.now() }) }).catch(() => {});
    // #endregion

    if (!audioBase64) {
      return NextResponse.json(
        { error: "No audio data provided" },
        { status: 400 }
      );
    }

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new ASRClient(config, customHeaders);

    const result = await client.recognize({
      uid: "user",
      base64Data: audioBase64,
    });
    // #region debug-point E:api-success
    fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "E", location: "src/app/api/asr/route.ts:success", msg: "[DEBUG] ASR SDK succeeded", data: { hasText: !!result.text, textLength: result.text?.length || 0 }, ts: Date.now() }) }).catch(() => {});
    // #endregion

    return NextResponse.json({ text: result.text });
  } catch (error) {
    // #region debug-point E:api-error
    fetch("http://127.0.0.1:7777/event", { method: "POST", body: JSON.stringify({ sessionId: "voice-recording-fails", runId: "pre-fix", hypothesisId: "E", location: "src/app/api/asr/route.ts:error", msg: "[DEBUG] ASR API failed", data: { name: error instanceof Error ? error.name : String(error), message: error instanceof Error ? error.message : String(error) }, ts: Date.now() }) }).catch(() => {});
    // #endregion
    console.error("ASR error:", error);
    return NextResponse.json(
      { error: "Speech recognition failed" },
      { status: 500 }
    );
  }
}
