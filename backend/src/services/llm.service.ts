import { ChatGoogle } from "@langchain/google/node";

import {
  HumanMessage,
  SystemMessage,
} from "@langchain/core/messages";

import {
  getAIConfig,
} from "../config/ai.config.js";

interface GenerateTextOptions {
  systemPrompt: string;
  userPrompt: string;
  signal?: AbortSignal;
}

interface LLMResponse {
  text: string;

  model: string;

  usage: {
    inputTokens: number | null;
    outputTokens: number | null;
    totalTokens: number | null;
  };

  durationMs: number;
}

class LLMService {

  private model: ChatGoogle | undefined;

  // Initialize the Gemini client only when required.

  getModel(): ChatGoogle {

    if (!this.model) {

      const config = getAIConfig();

      this.model = new ChatGoogle({
        apiKey: config.GOOGLE_API_KEY,

        model: config.GEMINI_MODEL,

        maxOutputTokens:
          config.AI_MAX_OUTPUT_TOKENS,

        maxRetries:
          config.AI_MAX_RETRIES,
      });

    }

    return this.model;
  }

  // Generate a text response.

  async generateText(
    options: GenerateTextOptions
  ): Promise<LLMResponse> {

    const config = getAIConfig();

    const startedAt = Date.now();

    const timeoutSignal =
      AbortSignal.timeout(
        config.AI_TIMEOUT_MS
      );

    const signal = options.signal
      ? AbortSignal.any([
          options.signal,
          timeoutSignal,
        ])
      : timeoutSignal;

    const messages = [

      new SystemMessage(
        options.systemPrompt
      ),

      new HumanMessage(
        options.userPrompt
      ),

    ];

    const response =
      await this.getModel().invoke(
        messages,
        {
          signal,
        }
      );

    signal.throwIfAborted();

    const text = response.text.trim();

    if (!text) {
      throw new Error(
        "AI model returned an empty response"
      );
    }

    return {
      text,

      model: config.GEMINI_MODEL,

      usage: {
        inputTokens:
          response.usage_metadata
            ?.input_tokens ?? null,

        outputTokens:
          response.usage_metadata
            ?.output_tokens ?? null,

        totalTokens:
          response.usage_metadata
            ?.total_tokens ?? null,
      },

      durationMs:
        Date.now() - startedAt,
    };
  }
}

export const llmService =
  new LLMService();