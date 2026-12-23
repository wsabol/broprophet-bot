// Tiny OpenAI Chat Completions client. We don't need streaming, function calls,
// or anything fancy — just "send messages, get a single string back".

export const DEFAULT_MODEL = "gpt-6-luna";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

/**
 * @param {any} env
 * @param {object} args
 * @param {{role:"system"|"user"|"assistant",content:string}[]} args.messages
 * @param {number} [args.temperature]
 * @param {number} [args.maxTokens]
 * @param {number} [args.frequencyPenalty]
 * @param {number} [args.presencePenalty]
 * @returns {Promise<string>}
 */
export async function chat(
  env,
  {
    messages,
    // Lower than vanilla 1.0 on purpose: when the model is stuck in a guru
    // attractor basin, more entropy doesn't escape it — sharper sampling helps. The prompt itself
    // controls creativity, not the temperature.
    temperature = 0.9,
    maxTokens = 220,
    frequencyPenalty = 0.7,
    presencePenalty = 0.6,
  },
) {
  if (!env.OPENAI_API_KEY) throw new Error("Missing OPENAI_API_KEY");
  const model = env.OPENAI_MODEL || DEFAULT_MODEL;

  const res = await fetch(OPENAI_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      max_completion_tokens: maxTokens,
      // Luna and Terra support non-reasoning chat completions. Explicitly
      // disable reasoning so short creative outputs retain temperature
      // sampling; avoid legacy penalties for these newer model families.
      ...(/^(gpt-6-luna|gpt-6\.1-terra)(-|$)/.test(model)
        ? { reasoning_effort: "none", temperature }
        : {
            temperature,
            top_p: 0.95,
            presence_penalty: presencePenalty,
            frequency_penalty: frequencyPenalty,
          }),
    }),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`OpenAI ${res.status}: ${text}`);
  }
  const data = JSON.parse(text);
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error(`OpenAI returned no content: ${text}`);
  return content.trim();
}
