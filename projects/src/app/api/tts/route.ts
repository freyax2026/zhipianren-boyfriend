import { NextRequest, NextResponse } from "next/server";
import { TTSClient, Config, HeaderUtils } from "coze-coding-dev-sdk";
import { getCharacterById } from "@/lib/characters";

export async function POST(request: NextRequest) {
  const { characterId, text } = await request.json();

  if (!text || !characterId) {
    return NextResponse.json(
      { error: "缺少必要参数" },
      { status: 400 }
    );
  }

  const character = getCharacterById(characterId);
  if (!character) {
    return NextResponse.json({ error: "角色不存在" }, { status: 400 });
  }

  const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
  const config = new Config();
  const client = new TTSClient(config, customHeaders);

  // 霸道总裁语速放慢+音量提升，营造低沉低音炮感
  const speechRate = characterId === "guyanzhou" ? -20 : 0;
  const loudnessRate = characterId === "guyanzhou" ? 15 : 0;

  try {
    const response = await client.synthesize({
      uid: `user_${characterId}`,
      text,
      speaker: character.voiceId,
      audioFormat: "mp3",
      sampleRate: 24000,
      speechRate,
      loudnessRate,
    });

    return NextResponse.json({
      audioUri: response.audioUri,
      audioSize: response.audioSize,
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "TTS generation failed";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
