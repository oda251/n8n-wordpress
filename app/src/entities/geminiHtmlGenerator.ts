// geminiHtmlGenerator.ts
// Requires: npm install @google/generative-ai

import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";

/**
 * Generates HTML from normalized Notion data using Google Gemini (PaLM) API.
 * @param notionData - Normalized Notion page/block data (with image URLs)
 * @param promptContext - Additional prompt context string
 * @param apiKey - Google API key for Gemini (PaLM)
 * @returns Generated HTML string
 */
export async function generateHtmlWithGemini(
  notionData: unknown,
  promptContext: string,
  apiKey: string
): Promise<string> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: "gemini-pro" });

  // Compose prompt with context and Notion data
  const prompt = `${promptContext}\n\nNormalized Notion Data:\n${JSON.stringify(notionData, null, 2)}\n\nGenerate HTML for the above content.`;

  const result = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 2048,
    },
    safetySettings: [
      { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
      { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
    ],
  });

  const html = result.response.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  return html.trim();
}