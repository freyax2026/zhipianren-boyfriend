import { NextRequest, NextResponse } from "next/server";
import {
  ImageGenerationClient,
  Config,
  HeaderUtils,
} from "coze-coding-dev-sdk";
import {
  getCharacterById,
  getReferenceImageUrl,
  setReferenceImageUrl,
} from "@/lib/characters";

export async function POST(request: NextRequest) {
  const { characterId, imagePrompt } = await request.json();

  if (!characterId || !imagePrompt) {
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
  const client = new ImageGenerationClient(config, customHeaders);

  try {
    // 检查是否有缓存的参考图URL
    let referenceImageUrl = getReferenceImageUrl(characterId);

    // 如果没有参考图，先生成一张作为后续参考
    if (!referenceImageUrl) {
      const refResponse = await client.generate({
        prompt: character.referenceImagePrompt,
        size: "2K",
      });
      const refHelper = client.getResponseHelper(refResponse);
      if (refHelper.success && refHelper.imageUrls.length > 0) {
        referenceImageUrl = refHelper.imageUrls[0];
        setReferenceImageUrl(characterId, referenceImageUrl);
      }
    }

    // 使用参考图生成自拍，保持面部一致性
    const generateRequest: {
      prompt: string;
      size: string;
      image?: string;
    } = {
      prompt: `Photorealistic selfie of ${imagePrompt}, highly detailed, natural lighting, phone selfie angle`,
      size: "2K",
    };

    if (referenceImageUrl) {
      generateRequest.image = referenceImageUrl;
    }

    const response = await client.generate(generateRequest);
    const helper = client.getResponseHelper(response);

    if (helper.success && helper.imageUrls.length > 0) {
      // 更新参考图为最新生成的图片（保持一致性链）
      setReferenceImageUrl(characterId, helper.imageUrls[0]);

      return NextResponse.json({
        imageUrl: helper.imageUrls[0],
      });
    } else {
      return NextResponse.json(
        { error: helper.errorMessages.join(", ") || "图片生成失败" },
        { status: 500 }
      );
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Image generation failed";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
