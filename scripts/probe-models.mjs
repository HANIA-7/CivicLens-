#!/usr/bin/env node
/**
 * Lists the Gemini models this key can see and checks the candidates with one
 * tiny text-only call each. Prints model names and status codes only.
 * Usage: node scripts/probe-models.mjs
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, "../.env.local"), quiet: true });

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.log("GEMINI_API_KEY is not set.");
  process.exit(1);
}

const candidates = [
  process.env.GEMINI_MODEL,
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
].filter((name, index, list) => Boolean(name) && list.indexOf(name) === index);

const client = new GoogleGenAI({ apiKey });

try {
  const listed = [];
  const pager = await client.models.list();
  for await (const model of pager) {
    if (model.name) listed.push(model.name.replace(/^models\//, ""));
  }
  console.log(`listed ${listed.length} model(s)`);
  for (const name of candidates) {
    console.log(`  ${name}: ${listed.includes(name) ? "listed" : "not listed"}`);
  }
} catch (error) {
  console.log(`list failed: ${String(error?.message ?? error).slice(0, 160)}`);
}

for (const model of candidates) {
  const started = Date.now();
  try {
    const response = await client.models.generateContent({
      model,
      contents: [{ role: "user", parts: [{ text: "Reply with the single word: ok" }] }],
      config: { maxOutputTokens: 8, temperature: 0 },
    });
    console.log(`call ${model}: ok (${Date.now() - started} ms) "${(response.text ?? "").trim().slice(0, 20)}"`);
  } catch (error) {
    const message = String(error?.message ?? error);
    const status = message.match(/\b(400|401|403|404|429|500|503)\b/)?.[1] ?? "?";
    console.log(`call ${model}: failed [${status}] ${message.slice(0, 120)}`);
  }
}
