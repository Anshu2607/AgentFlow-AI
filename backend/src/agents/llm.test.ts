import assert from "node:assert/strict";

import {
  llmService,
} from "../services/llm.service.js";

const runTest = async (): Promise<void> => {

  console.log(
    "Testing Gemini AI connection..."
  );

  const result =
    await llmService.generateText({

      systemPrompt:
        "You are AgentFlow AI, an intelligent workflow automation assistant. Provide concise answers.",

      userPrompt:
        "Explain workflow automation in exactly one sentence.",

    });

  assert.ok(
    result.text.length > 0,
    "AI response must not be empty"
  );

  console.log(
    "\n========== AI RESPONSE =========="
  );

  console.log(result.text);

  console.log(
    "\n========== MODEL DETAILS =========="
  );

  console.log("Model:", result.model);

  console.log(
    "Input tokens:",
    result.usage.inputTokens
  );

  console.log(
    "Output tokens:",
    result.usage.outputTokens
  );

  console.log(
    "Total tokens:",
    result.usage.totalTokens
  );

  console.log(
    "Response time:",
    `${result.durationMs} ms`
  );

  console.log(
    "\nPASS: Gemini AI connectivity"
  );

  console.log(
    "All LLM tests passed."
  );
};

runTest().catch(() => {

  console.error(
    "Gemini connectivity test failed."
  );

  console.error(
    "Check API key, model availability, quota and internet connection."
  );

  process.exitCode = 1;
});