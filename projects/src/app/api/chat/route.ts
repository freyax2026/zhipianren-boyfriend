import { NextRequest } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";
import { getCharacterById } from "@/lib/characters";

export async function POST(request: NextRequest) {
  const { characterId, messages, forceSelfie } = await request.json();

  const character = getCharacterById(characterId);
  if (!character) {
    return new Response(JSON.stringify({ error: "角色不存在" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
  const config = new Config();
  const client = new LLMClient(config, customHeaders);

  // 构建消息列表
  const llmMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [];

  // 系统提示词
  llmMessages.push({ role: "system", content: character.systemPrompt });

  // 如果需要强制发自拍，在系统消息中追加提示
  if (forceSelfie) {
    llmMessages.push({
      role: "system",
      content:
        "【系统提醒】你已经很久没有发自拍了，请在这次回复中包含IMG.标记发一张自拍。",
    });
  }

  // 添加对话历史（限制上下文窗口，丢弃最早的记忆）
  const maxContextMessages = 40; // 保留最近40条消息（约20轮对话）
  const contextMessages = messages.slice(-maxContextMessages);
  for (const msg of contextMessages) {
    if (msg.role === "user" || msg.role === "assistant") {
      llmMessages.push({
        role: msg.role as "user" | "assistant",
        content: msg.content,
      });
    }
  }

  // SSE 流式响应
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const llmStream = client.stream(llmMessages, {
          model: "doubao-seed-1-8-251228",
          temperature: 0.8,
        });

        for await (const chunk of llmStream) {
          if (chunk.content) {
            const data = JSON.stringify({ content: chunk.content.toString() });
            controller.enqueue(encoder.encode(`data: ${data}\n\n`));
          }
        }

        controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
        controller.close();
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Unknown error";
        const data = JSON.stringify({ error: errorMessage });
        controller.enqueue(encoder.encode(`data: ${data}\n\n`));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
