import test from "node:test";
import assert from "node:assert/strict";
import { chat, DEFAULT_MODEL } from "../src/broprophet/openai.js";

test("GPT-6 migration preserves saying/reply messages and uses compatible request fields", async (t) => {
  const messages = [{ role: "system", content: "Stay in character." }, { role: "user", content: "Write a saying." }];
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, payload: JSON.parse(options.body) });
    return new Response(JSON.stringify({ choices: [{ message: { content: "  The rug abides.  " } }] }));
  });
  for (const [override, expected] of [[undefined, DEFAULT_MODEL], ["gpt-6.1-terra", "gpt-6.1-terra"]]) {
    assert.equal(await chat({ OPENAI_API_KEY: "fake", OPENAI_MODEL: override }, { messages, temperature: 0.95, maxTokens: 220 }), "The rug abides.");
    const { url, payload } = calls.at(-1);
    assert.equal(url, "https://api.openai.com/v1/chat/completions");
    assert.deepEqual(payload, { model: expected, messages, max_completion_tokens: 220, reasoning_effort: "none", temperature: 0.95 });
  }
});

test("non-successful API request remains an error", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("bad request", { status: 400 }));
  await assert.rejects(() => chat({ OPENAI_API_KEY: "fake" }, { messages: [] }), /OpenAI 400/);
});
