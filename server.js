
const express = require("express");
const dotenv = require("dotenv");
const { GoogleGenAI } = require("@google/genai");

dotenv.config();

const app = express();

app.use(express.json({ limit: "10mb" }));
app.use(express.static("public"));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

const MODEL = "gemini-3.5-flash-lite";

// LANGUAGE SETTINGS
function getLanguageInstruction(language) {
  const languages = {
    english: "Reply in simple English.",
    hindi: "Reply in simple Hindi using Devanagari script.",
    hinglish: "Reply in natural Hinglish using Roman Hindi and English."
  };

  return languages[language] || languages.hinglish;
}

// AI CONTENT GENERATOR
async function generateAI(prompt, maxOutputTokens = 1800) {
  const result = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      maxOutputTokens
    }
  });

  return result.text || "";
}

// HOME PAGE
app.get("/", (req, res) => {
  res.sendFile("index.html", {
    root: "public"
  });
});

// AI CHAT API
app.post("/api/chat", async (req, res) => {
  const question = (req.body.question || "").trim();
  const imageData = req.body.image || null;
  const language = req.body.language || "hinglish";

  if (!question && !imageData) {
    return res.status(400).send(
      "Please enter a question or upload an image."
    );
  }

  const parts = [
    {
      text: `You are StudyMate AI, a helpful study tutor.

${getLanguageInstruction(language)}

Understand Hindi, English and Hinglish.
Do not greet or introduce yourself.
Start directly with the answer.
Explain concepts simply with examples when useful.

If an image is attached:
- Read printed or handwritten questions carefully.
- Understand Hindi and English text.
- Solve and explain the answer.
- If unclear, tell the student.

Student's question: ${
  question || "Read the question in the attached image and answer it."
}`
    }
  ];

  if (imageData) {
    const match = imageData.match(
      /^data:(image\/(?:jpeg|png|webp|gif));base64,([\s\S]+)$/i
    );

    if (!match) {
      return res.status(400).send(
        "Please select a JPG, PNG, WEBP or GIF image."
      );
    }

    parts.push({
      inlineData: {
        mimeType: match[1].toLowerCase(),
        data: match[2]
      }
    });
  }

  try {
    const stream = await ai.models.generateContentStream({
      model: MODEL,
      contents: [
        {
          role: "user",
          parts
        }
      ],
      config: {
        maxOutputTokens: 1200
      }
    });

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");

    for await (const chunk of stream) {
      if (chunk.text) {
        res.write(chunk.text);
      }
    }

    res.end();

  } catch (error) {
    console.error("Gemini chat error:", error);

    if (!res.headersSent) {
      res.status(500).send(
        "AI response nahi mil paaya. API key, model ya internet connection check karo."
      );
    } else {
      res.end();
    }
  }
});

// AI STUDY TOOLS API
app.post("/api/study-tool", async (req, res) => {
  const { type, topic, notes, language } = req.body;

  const selectedLanguage = getLanguageInstruction(language);

  if (!["quiz", "flashcards", "summary"].includes(type)) {
    return res.status(400).json({
      error: "Invalid study tool."
    });
  }

  const input = type === "summary" ? notes : topic;

  if (!input || !input.trim()) {
    return res.status(400).json({
      error: type === "summary"
        ? "Please enter your notes."
        : "Please enter a topic."
    });
  }

  if (input.length > 20000) {
    return res.status(400).json({
      error: "Input bahut lamba hai. Please shorten it."
    });
  }

  let prompt = "";

  if (type === "quiz") {
    prompt = `You are an expert study quiz creator.

Create 5 multiple-choice questions about this topic:
${input}

${selectedLanguage}

Return ONLY valid JSON in this exact format:
{
  "questions": [
    {
      "question": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": 0,
      "explanation": "Short explanation"
    }
  ]
}

Rules:
- Exactly 5 questions.
- Exactly 4 options per question.
- answer must be the correct option index (0 to 3).
- Include a short explanation.
- No Markdown or extra text.`;

  } else if (type === "flashcards") {
    prompt = `You are an expert study tutor.

Create 8 useful revision flashcards about:
${input}

${selectedLanguage}

Return ONLY valid JSON in this exact format:
{
  "cards": [
    {
      "question": "Question or term",
      "answer": "Clear and simple answer"
    }
  ]
}

Rules:
- Exactly 8 flashcards.
- Keep answers short and useful.
- No Markdown or extra text.`;

  } else {
    prompt = `You are an expert academic notes summarizer.

Summarize these student notes:
${input}

${selectedLanguage}

Provide:
1. A clear short summary.
2. Important key points.
3. Important definitions or formulas, if present.
4. A short conclusion.

Use headings and simple language.
Do not add facts that are not supported by the notes.`;
  }

  try {
    const output = await generateAI(prompt, 2200);

    if (type === "summary") {
      return res.json({
        summary: output
      });
    }

    const cleaned = output
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    const data = JSON.parse(cleaned);

    if (type === "quiz") {
      if (!Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error("Invalid quiz response.");
      }

      return res.json(data);
    }

    if (!Array.isArray(data.cards) || data.cards.length === 0) {
      throw new Error("Invalid flashcard response.");
    }

    return res.json(data);

  } catch (error) {
    console.error("Study tool error:", error);

    return res.status(500).json({
      error: "AI content generate nahi ho paaya. Dobara try karo."
    });
  }
});

// SERVER
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`StudyMate AI running at http://localhost:${PORT}`);
});
