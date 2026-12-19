import "dotenv/config";
import express from "express";
import cors from "cors";
import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// ───────── MIDDLEWARE ─────────
app.use(cors());
app.use(express.json());

// ───────── API KEYS ─────────
const deepseekKeys = [
  process.env.DEEPSEEK_API_KEY_1,
  process.env.DEEPSEEK_API_KEY_2,
  process.env.DEEPSEEK_API_KEY_3,
].filter(Boolean);

const geminiKeys = [
  process.env.GEMINI_API_KEY_1,
  process.env.GEMINI_API_KEY_2,
  process.env.GEMINI_API_KEY_3,
].filter(Boolean);
const ollamaBaseUrl = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
const ollamaModel = process.env.OLLAMA_MODEL || "qwen2.5-coder:7b";

// ───────── DEBUG: keys load hui ya nahi ─────────
console.log("─────────────────────────────");
console.log("Ollama model        :", ollamaModel);
console.log("Ollama endpoint     :", ollamaBaseUrl);
console.log("DeepSeek keys loaded:", deepseekKeys.length);
console.log("Gemini keys loaded  :", geminiKeys.length);
console.log("─────────────────────────────");

// ───────── DeepSeek ─────────
async function askDeepSeek(prompt) {
  let lastError;
  for (const key of deepseekKeys) {
    try {
      console.log("Trying DeepSeek...");
      const client = new OpenAI({
        apiKey: key,
        baseURL: "https://api.deepseek.com",
      });
      const response = await client.chat.completions.create({
        model: "deepseek-chat",
        messages: [{ role: "user", content: prompt }],
      });
      return response.choices[0].message.content;
    } catch (err) {
      console.log("DeepSeek key failed:", err.message);
      lastError = err;
    }
  }
  throw lastError || new Error("No DeepSeek keys available");
}

// ───────── Gemini ─────────
async function askGemini(prompt) {
  let lastError;
  for (const key of geminiKeys) {
    try {
      console.log("Trying Gemini...");
      const genAI = new GoogleGenerativeAI(key);
      const model = genAI.getGenerativeModel({ model: "gemini-3.8-flash" });
      const result = await model.generateContent(prompt);
      return result.response.text();
    } catch (err) {
      console.log("Gemini key failed:", err.message);
      lastError = err;
    }
  }
  throw lastError || new Error("No Gemini keys available");
}

function sendEvent(res, event) {
  if (!res.writableEnded) {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  }
}

async function streamOllama(prompt, res, signal) {
  const response = await fetch(`${ollamaBaseUrl}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: ollamaModel, prompt, stream: true }),
    signal,
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Ollama request failed (${response.status}): ${details}`);
  }
  if (!response.body) throw new Error("Ollama returned an empty stream");

  sendEvent(res, { type: "provider", provider: "Ollama" });
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let generatedText = "";

  const processLine = (line) => {
    if (!line.trim()) return;
    const item = JSON.parse(line);
    if (item.error) throw new Error(item.error);
    if (item.response) {
      generatedText += item.response;
      sendEvent(res, { type: "token", text: item.response });
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) processLine(line);
      if (done) break;
    }
    processLine(buffer);
  } catch (err) {
    err.partialOutput = generatedText.length > 0;
    throw err;
  }
  if (!generatedText.trim()) throw new Error("Ollama returned an empty script");
  return generatedText;
}

function buildInsightsPrompt(requestPrompt, script) {
  return `Review the user's request and the exact generated trading script below. Write a concise, specific explanation of what the script actually implements, then a practical backtest plan tailored to its symbols, timeframe, data inputs, and order logic.

Do not claim the strategy has been tested. Do not invent win rates, returns, profit factors, drawdowns, signal counts, or other measured results. State clearly that those results require running a real backtest with historical data, fees, and slippage. Mention concrete limitations or missing pieces visible in the script.

Return only a JSON object with two string properties: "explanation" and "backtestNotes".

USER REQUEST:
${requestPrompt}

GENERATED SCRIPT:
${script}`;
}

function parseInsights(text) {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const insights = JSON.parse(cleaned);
  if (typeof insights.explanation !== "string" || typeof insights.backtestNotes !== "string") {
    throw new Error("AI notes did not contain explanation and backtestNotes text.");
  }
  return insights;
}

async function generateInsights(provider, requestPrompt, script, signal) {
  const prompt = buildInsightsPrompt(requestPrompt, script);
  let responseText;

  if (provider === "Ollama") {
    const response = await fetch(`${ollamaBaseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: ollamaModel, prompt, format: "json", stream: false }),
      signal,
    });
    if (!response.ok) {
      throw new Error(`Ollama notes request failed (${response.status}): ${await response.text()}`);
    }
    const result = await response.json();
    if (result.error) throw new Error(result.error);
    responseText = result.response;
  } else if (provider === "DeepSeek") {
    responseText = await askDeepSeek(prompt);
  } else {
    responseText = await askGemini(prompt);
  }

  return parseInsights(responseText || "");
}

async function getCloudFallback(prompt) {
  let lastError;
  if (deepseekKeys.length > 0) {
    try {
      return { provider: "DeepSeek", text: await askDeepSeek(prompt) };
    } catch (err) {
      lastError = err;
    }
  }
  if (geminiKeys.length > 0) {
    try {
      return { provider: "Gemini", text: await askGemini(prompt) };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("Ollama is unavailable and no cloud fallback keys are configured.");
}

// ───────── API ROUTE ─────────
app.post("/api/generate", async (req, res) => {
  const { prompt } = req.body || {};

  if (typeof prompt !== "string" || !prompt.trim()) {
    return res.status(400).json({ error: "Prompt is required" });
  }

  const controller = new AbortController();
  let clientDisconnected = false;
  req.on("aborted", () => {
    clientDisconnected = true;
    controller.abort();
  });
  res.on("close", () => {
    if (!res.writableEnded) {
      clientDisconnected = true;
      controller.abort();
    }
  });

  try {
    res.status(200);
    res.set({
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.flushHeaders();

    let provider = "Ollama";
    let generatedScript = "";
    try {
      generatedScript = await streamOllama(prompt, res, controller.signal);
    } catch (ollamaError) {
      if (clientDisconnected) return;
      if (ollamaError.partialOutput) {
        sendEvent(res, { type: "error", message: ollamaError.message });
        res.end();
        return;
      }
      console.warn("Ollama failed; trying configured cloud fallback:", ollamaError.message);
      try {
        const fallback = await getCloudFallback(prompt);
        provider = fallback.provider;
        generatedScript = fallback.text || "";
        sendEvent(res, { type: "provider", provider });
        const characters = Array.from(generatedScript);
        for (let index = 0; index < characters.length; index += 80) {
          if (clientDisconnected) return;
          sendEvent(res, { type: "token", text: characters.slice(index, index + 80).join("") });
        }
      } catch (fallbackError) {
        sendEvent(res, { type: "error", message: fallbackError.message });
        res.end();
        return;
      }
    }

    if (clientDisconnected) return;
    sendEvent(res, { type: "analysis_start" });
    try {
      const insights = await generateInsights(provider, prompt, generatedScript, controller.signal);
      sendEvent(res, { type: "analysis", ...insights });
    } catch (analysisError) {
      sendEvent(res, { type: "analysis_error", message: analysisError.message });
    }

    sendEvent(res, { type: "done" });
    res.end();
  } catch (err) {
    if (!clientDisconnected) {
      sendEvent(res, { type: "error", message: err.message });
      res.end();
    }
  }
});

// ───────── STATIC FILES + HTML (API ke baad) ─────────
app.use(express.static(__dirname));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// ───────── LISTEN ─────────
const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on 127.0.0.1:${PORT}`);
});
