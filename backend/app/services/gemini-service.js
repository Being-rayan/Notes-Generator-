import { appConfig } from "../config.js";

function buildPrompt({ rawText, profile, fallbackTitle, customInstructions }) {
  return `
You are preparing study notes for a compact A4 double-column PDF.

Target layout:
- Font family: Times New Roman
- Body font size: ${profile.typography.bodySize}
- Compact headings, short paragraphs, crisp bullets
- Use **bold** only for important short phrases or terms
- Preserve the original facts exactly. Do not invent content.
- Keep the output suitable for exam notes, not essay prose.

Return strict JSON with this shape:
{
  "title": "string",
  "blocks": [
    { "type": "heading|subheading|paragraph|bullet", "text": "string" }
  ]
}

Rules:
- Use "heading" for major section titles.
- Use "subheading" for smaller labelled sections.
- Use "bullet" for concise point-wise content.
- Use "paragraph" for normal prose.
- Prefer more short blocks over fewer long blocks.
- Never merge a heading or subheading into a paragraph or bullet.
- Treat labels like "Case-1", "Case-2", "Problem-1", "Example", "Sample Problem", "Calculation" as headings or subheadings.
- Keep equations, timing expressions, and line-by-line calculations as separate bullet blocks when possible.
- If one logical point spans multiple sentences, split it into multiple bullets or short paragraphs instead of one long block.
- Keep paragraphs reasonably short for narrow columns.
- If a line is a definition, formula, rule, or keyword, it can use **bold** around the key phrase.
- Do not wrap the JSON in markdown fences.

Preferred title: ${fallbackTitle}
Additional instructions: ${customInstructions || "none"}

Raw extracted notes text:
${rawText}
`.trim();
}

function extractJsonText(responseBody) {
  const text = responseBody?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();

  if (!text) {
    throw new Error("Gemini response did not include text");
  }

  return text;
}

export async function structureWithGemini({
  rawText,
  profile,
  fallbackTitle,
  apiKey,
  customInstructions,
}) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${appConfig.geminiModel}:generateContent`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
      contents: [
        {
          parts: [
            {
              text: buildPrompt({
                rawText,
                profile,
                fallbackTitle,
                customInstructions,
              }),
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini request failed: ${response.status} ${errorText}`);
  }

  const responseBody = await response.json();
  const jsonText = extractJsonText(responseBody)
    .replace(/^```json\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  return JSON.parse(jsonText);
}
