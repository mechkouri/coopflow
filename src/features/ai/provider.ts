import "server-only";

// Optional AI layer. Nothing in the core product depends on it and no screen calls it yet.
// Callers must only pass content the user explicitly chose to send (e.g. a product description),
// never buyer or financial records, and must enforce a per-organization quota before calling.
export interface AiProvider {
  complete(input: { system: string; prompt: string; maxTokens: number }): Promise<string>;
}

const openRouter = (apiKey: string, model: string): AiProvider => ({
  async complete({ system, prompt, maxTokens }) {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, max_tokens: Math.min(maxTokens, 800), messages: [{ role: "system", content: system }, { role: "user", content: prompt }] }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`ai_provider_${response.status}`);
    const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    return json.choices?.[0]?.message?.content ?? "";
  },
});

/** Returns null when AI is not configured. */
export function getAiProvider(): AiProvider | null {
  const { AI_PROVIDER, OPENROUTER_API_KEY, OPENROUTER_MODEL } = process.env;
  return AI_PROVIDER === "openrouter" && OPENROUTER_API_KEY && OPENROUTER_MODEL ? openRouter(OPENROUTER_API_KEY, OPENROUTER_MODEL) : null;
}
