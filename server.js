
const express = require("express");
const dotenv = require("dotenv");
const { GoogleGenAI } = require("@google/genai");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");

dotenv.config();

const app = express();

app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());
app.use(express.static("public"));

const PORT = process.env.PORT || 3000;
const MODEL = "gemini-3.5-flash-lite";
const TOKEN_COOKIE = "studymate_token";
const TOKEN_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

// ==========================================
// DATABASE
// ==========================================

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  studyData: {
    chats: { type: Array, default: [] },
    stats: { type: mongoose.Schema.Types.Mixed, default: {} },
    flashcards: { type: Array, default: [] }
  }
}, {
  timestamps: true
});

const User = mongoose.model("User", userSchema);

function databaseReady(res) {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      error: "Database abhi connect nahi hai. Please thodi der baad try karo."
    });
    return false;
  }

  return true;
}

if (process.env.MONGODB_URI) {
  mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log("MongoDB connected successfully"))
    .catch(error => console.error("MongoDB connection error:", error));
} else {
  console.warn("MONGODB_URI missing. Guest mode will work; login needs MongoDB.");
}

// ==========================================
// AUTHENTICATION HELPERS
// ==========================================

function createToken(user) {
  return jwt.sign(
    { userId: user._id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

function setLoginCookie(res, token) {
  res.cookie(TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: TOKEN_MAX_AGE
  });
}

function authRequired(req, res, next) {
  const token = req.cookies[TOKEN_COOKIE];

  if (!token) {
    return res.status(401).json({
      error: "Please login first."
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (error) {
    return res.status(401).json({
      error: "Session expired. Please login again."
    });
  }
}

// ==========================================
// SIGN UP
// ==========================================

app.post("/api/auth/register", async (req, res) => {
  if (!databaseReady(res)) return;

  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        error: "Please enter a valid email address."
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        error: "Password kam se kam 8 characters ka hona chahiye."
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        error: "Is email se account pehle se bana hua hai. Login karo."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      email,
      password: hashedPassword
    });

    const token = createToken(user);
    setLoginCookie(res, token);

    return res.status(201).json({
      message: "Account successfully created.",
      user: { email: user.email }
    });

  } catch (error) {
    console.error("Register error:", error);

    return res.status(500).json({
      error: "Account create nahi ho paaya. Dobara try karo."
    });
  }
});

// ==========================================
// LOGIN
// ==========================================

app.post("/api/auth/login", async (req, res) => {
  if (!databaseReady(res)) return;

  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(401).json({
        error: "Email ya password galat hai."
      });
    }

    const passwordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordCorrect) {
      return res.status(401).json({
        error: "Email ya password galat hai."
      });
    }

    const token = createToken(user);
    setLoginCookie(res, token);

    return res.json({
      message: "Login successful.",
      user: { email: user.email }
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      error: "Login nahi ho paaya. Dobara try karo."
    });
  }
});

// ==========================================
// CURRENT USER
// ==========================================

app.get("/api/auth/me", authRequired, async (req, res) => {
  if (!databaseReady(res)) return;

  try {
    const user = await User.findById(req.userId).select("email");

    if (!user) {
      return res.status(401).json({
        error: "Account nahi mila. Dobara login karo."
      });
    }

    res.json({
      user: { email: user.email }
    });

  } catch (error) {
    res.status(500).json({
      error: "User details load nahi ho paaye."
    });
  }
});

// ==========================================
// LOGOUT
// ==========================================

app.post("/api/auth/logout", (req, res) => {
  res.clearCookie(TOKEN_COOKIE, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax"
  });

  res.json({
    message: "Logout successful."
  });
});

// ==========================================
// ACCOUNT STUDY DATA SYNC
// ==========================================

app.get("/api/account/data", authRequired, async (req, res) => {
  if (!databaseReady(res)) return;

  try {
    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({
        error: "User not found."
      });
    }

    res.json({
      chats: user.studyData?.chats || [],
      stats: user.studyData?.stats || {},
      flashcards: user.studyData?.flashcards || []
    });

  } catch (error) {
    console.error("Load account data error:", error);

    res.status(500).json({
      error: "Study data load nahi ho paaya."
    });
  }
});

app.put("/api/account/data", authRequired, async (req, res) => {
  if (!databaseReady(res)) return;

  try {
    const { chats, stats, flashcards } = req.body;

    if (
      !Array.isArray(chats) ||
      !Array.isArray(flashcards) ||
      typeof stats !== "object" ||
      stats === null ||
      Array.isArray(stats)
    ) {
      return res.status(400).json({
        error: "Invalid study data."
      });
    }

    const user = await User.findByIdAndUpdate(
      req.userId,
      {
        $set: {
          "studyData.chats": chats,
          "studyData.stats": stats,
          "studyData.flashcards": flashcards
        }
      },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({
        error: "User not found."
      });
    }

    res.json({
      message: "Study data saved successfully."
    });

  } catch (error) {
    console.error("Save account data error:", error);

    res.status(500).json({
      error: "Study data save nahi ho paaya."
    });
  }
});

// ==========================================
// LANGUAGE SETTINGS
// ==========================================

function getLanguageInstruction(language) {
  const languages = {
    english: "Reply in simple English.",
    hindi: "Reply in simple Hindi using Devanagari script.",
    hinglish: "Reply in natural Hinglish using Roman Hindi and English."
  };

  return languages[language] || languages.hinglish;
}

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

// ==========================================
// AI CHAT API - GUEST + LOGGED IN
// ==========================================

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

// ==========================================
// AI STUDY TOOLS API - GUEST + LOGGED IN
// ==========================================

app.post("/api/study-tool", async (req, res) => {
  const { type, topic, notes, language } = req.body;

  const selectedLanguage = getLanguageInstruction(language);

  if (!["quiz", "flashcards", "summary"].includes(type)) {
    return res.status(400).json({
      error: "Invalid study tool."
    });
  }

  const input = type === "summary" ? notes : topic;

  if (!input || typeof input !== "string" || !input.trim()) {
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

// ==========================================
// START SERVER
// ==========================================

app.listen(PORT, () => {
  console.log(`StudyMate AI running at http://localhost:${PORT}`);
});
