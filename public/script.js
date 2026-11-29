
// ==========================================
// StudyMate AI - Main JavaScript
// ==========================================

// DOM Elements
const userInput = document.getElementById("userInput");
const sendButton = document.getElementById("sendButton");
const chatMessages = document.getElementById("chatMessages");
const clearChatButton = document.getElementById("clearChatButton");
const newChatButton = document.getElementById("newChatButton");

const imageInput = document.getElementById("imageInput");
const imagePreview = document.getElementById("imagePreview");
const previewImage = document.getElementById("previewImage");
const removeImageButton = document.getElementById("removeImageButton");

const micButton = document.getElementById("micButton");
const voiceLanguage = document.getElementById("voiceLanguage");
const voiceStatus = document.getElementById("voiceStatus");
const responseLanguage = document.getElementById("responseLanguage");

const notes = document.getElementById("notes");
const summarizeButton = document.getElementById("summarizeButton");
const summary = document.getElementById("summary");

const quizTopic = document.getElementById("quizTopic");
const generateQuizButton = document.getElementById("generateQuizButton");
const quizResult = document.getElementById("quizResult");

const flashcardTopic = document.getElementById("flashcardTopic");
const generateFlashcardsButton = document.getElementById("generateFlashcardsButton");
const flashcardResult = document.getElementById("flashcardResult");

const chatHistory = document.getElementById("chatHistory");

// ==========================================
// Application State and Local Storage
// ==========================================

const STORAGE_KEYS = {
  chats: "studymate_chats",
  stats: "studymate_stats",
  flashcards: "studymate_flashcards"
};

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.error("Storage error:", error);
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    alert("Browser storage is full. Please clear some old chat history.");
  }
}

let chats = readStorage(STORAGE_KEYS.chats, []);
let stats = readStorage(STORAGE_KEYS.stats, {
  questions: 0,
  quizzes: [],
  flashcards: 0
});

let currentChatId = null;
let currentImage = null;
let currentQuiz = [];
let currentFlashcards = [];
let flashcardIndex = 0;
let flashcardFlipped = false;

// ==========================================
// Utility Functions
// ==========================================

function getLanguage() {
  return responseLanguage.value || "hinglish";
}

function createId() {
  return Date.now().toString() + Math.random().toString(36).slice(2, 8);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function formatDate(date) {
  return new Date(date).toLocaleString();
}

function saveStats() {
  writeStorage(STORAGE_KEYS.stats, stats);
  updateDashboard();
}

function showLoading(element, message) {
  element.innerHTML = "";
  const paragraph = document.createElement("p");
  paragraph.className = "empty-message";
  paragraph.textContent = message;
  element.appendChild(paragraph);
}

// ==========================================
// Chat History
// ==========================================

function createNewChat() {
  currentChatId = createId();

  const chat = {
    id: currentChatId,
    title: "New Conversation",
    messages: [],
    date: new Date().toISOString()
  };

  chats.unshift(chat);
  saveChats();
  renderChatHistory();
  renderMessages();
}

function getCurrentChat() {
  return chats.find(chat => chat.id === currentChatId);
}

function saveChats() {
  writeStorage(STORAGE_KEYS.chats, chats);
}

function saveMessage(role, text, image = false) {
  let chat = getCurrentChat();

  if (!chat) {
    createNewChat();
    chat = getCurrentChat();
  }

  chat.messages.push({
    role,
    text,
    image,
    date: new Date().toISOString()
  });

  if (role === "user" && chat.title === "New Conversation") {
    chat.title = text.slice(0, 45) || "Image Question";
    if (text.length > 45) {
      chat.title += "...";
    }
  }

  chat.date = new Date().toISOString();

  saveChats();
  renderChatHistory();
}

function renderChatHistory() {
  chatHistory.innerHTML = "";

  if (chats.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-message";
    empty.textContent = "No previous chats yet.";
    chatHistory.appendChild(empty);
    return;
  }

  chats.slice(0, 20).forEach(chat => {
    const button = document.createElement("button");
    button.className = "history-item";

    const title = document.createElement("span");
    title.textContent = "💬 " + chat.title;

    const date = document.createElement("small");
    date.textContent = formatDate(chat.date);

    button.append(title, date);

    button.addEventListener("click", () => {
      currentChatId = chat.id;
      renderMessages();
      document.getElementById("chatSection").scrollIntoView({
        behavior: "smooth"
      });
    });

    chatHistory.appendChild(button);
  });
}

function renderMessages() {
  chatMessages.innerHTML = "";

  const chat = getCurrentChat();

  if (!chat || chat.messages.length === 0) {
    const welcome = document.createElement("div");
    welcome.className = "welcome-message";
    welcome.innerHTML = `
      <div class="welcome-icon">🎓</div>
      <h3>Welcome to StudyMate AI!</h3>
      <p>What would you like to learn today?</p>
      <div class="suggestions">
        <button class="suggestion-btn">Explain Cloud Computing</button>
        <button class="suggestion-btn">What is Artificial Intelligence?</button>
        <button class="suggestion-btn">Explain Database Management System</button>
        <button class="suggestion-btn">Give me study tips</button>
      </div>
    `;

    chatMessages.appendChild(welcome);
    return;
  }

  chat.messages.forEach(message => {
    addMessageToScreen(message.role, message.text);
  });

  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function addMessageToScreen(role, text) {
  const messageDiv = document.createElement("div");
  messageDiv.className = role === "user"
    ? "chat-message user-message"
    : "chat-message ai-message";

  const label = document.createElement("span");
  label.className = "message-label";
  label.textContent = role === "user" ? "You" : "StudyMate AI";

  const content = document.createElement("div");
  content.textContent = text;

  messageDiv.append(label, content);

  if (role === "assistant") {
    const actions = document.createElement("div");
    actions.className = "message-actions";

    const speakButton = document.createElement("button");
    speakButton.className = "message-action-button";
    speakButton.textContent = "🔊 Listen";

    speakButton.addEventListener("click", () => {
      speakText(text);
    });

    actions.appendChild(speakButton);
    messageDiv.appendChild(actions);
  }

  chatMessages.appendChild(messageDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  return content;
}

// ==========================================
// Send Chat Message
// ==========================================

async function sendMessage() {
  const question = userInput.value.trim();

  if (!question && !currentImage) {
    alert("Please enter a question or upload an image.");
    return;
  }

  const imageToSend = currentImage;

  if (!currentChatId) {
    createNewChat();
  }

  saveMessage("user", question || "Please explain this image.", Boolean(imageToSend));
  addMessageToScreen("user", question || "Please explain this image.");

  stats.questions++;
  saveStats();

  userInput.value = "";
  userInput.style.height = "auto";

  currentImage = null;
  imagePreview.classList.add("hidden");
  imageInput.value = "";

  sendButton.disabled = true;
  sendButton.textContent = "Thinking...";

  const assistantContent = addMessageToScreen("assistant", "Thinking...");

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        question,
        image: imageToSend,
        language: getLanguage()
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || "Unable to get AI response.");
    }

    if (!response.body) {
      throw new Error("Streaming is not supported by this browser.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let fullResponse = "";
    let firstChunk = true;

    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      const chunk = decoder.decode(value, { stream: true });

      if (firstChunk) {
        assistantContent.textContent = "";
        firstChunk = false;
      }

      fullResponse += chunk;
      assistantContent.textContent = fullResponse;
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    fullResponse += decoder.decode();

    if (!fullResponse.trim()) {
      throw new Error("AI returned an empty response.");
    }

    saveMessage("assistant", fullResponse);
    renderMessages();

  } catch (error) {
    console.error("Chat error:", error);
    assistantContent.textContent =
      "Sorry, something went wrong. Please check your server and try again.\n\nError: " +
      error.message;
  } finally {
    sendButton.disabled = false;
    sendButton.textContent = "Send ➤";
  }
}

sendButton.addEventListener("click", sendMessage);

userInput.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

// ==========================================
// New Chat and Clear Chat
// ==========================================

newChatButton.addEventListener("click", () => {
  createNewChat();
  userInput.focus();
});

clearChatButton.addEventListener("click", () => {
  if (!currentChatId) return;

  const confirmed = confirm("Are you sure you want to clear this conversation?");

  if (!confirmed) return;

  chats = chats.filter(chat => chat.id !== currentChatId);
  currentChatId = null;

  saveChats();
  createNewChat();
});

// ==========================================
// Suggestion Buttons
// ==========================================

chatMessages.addEventListener("click", event => {
  const button = event.target.closest(".suggestion-btn");

  if (button) {
    userInput.value = button.textContent;
    sendMessage();
  }
});

// ==========================================
// Image Upload
// ==========================================

imageInput.addEventListener("change", event => {
  const file = event.target.files[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("Please select a valid image.");
    imageInput.value = "";
    return;
  }

  if (file.size > 6 * 1024 * 1024) {
    alert("Image size should be less than 6 MB.");
    imageInput.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    currentImage = reader.result;
    previewImage.src = currentImage;
    imagePreview.classList.remove("hidden");
  };

  reader.onerror = () => {
    alert("Unable to read the selected image.");
  };

  reader.readAsDataURL(file);
});

removeImageButton.addEventListener("click", () => {
  currentImage = null;
  imageInput.value = "";
  imagePreview.classList.add("hidden");
  previewImage.src = "";
});

// ==========================================
// Voice Input - Speech Recognition
// ==========================================

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition = null;
let isListening = false;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    isListening = true;
    micButton.textContent = "🔴";
    voiceStatus.textContent = "Listening... Speak now.";
  };

  recognition.onresult = event => {
    const transcript = event.results[0][0].transcript;
    userInput.value = (userInput.value + " " + transcript).trim();
  };

  recognition.onerror = event => {
    voiceStatus.textContent = "Voice error: " + event.error;
  };

  recognition.onend = () => {
    isListening = false;
    micButton.textContent = "🎤";

    if (voiceStatus.textContent === "Listening... Speak now.") {
      voiceStatus.textContent = "Voice input stopped.";
    }
  };

  micButton.addEventListener("click", () => {
    if (isListening) {
      recognition.stop();
      return;
    }

    recognition.lang = voiceLanguage.value;
    recognition.start();
  });

} else {
  micButton.disabled = true;
  voiceStatus.textContent = "Voice input is not supported. Please use Chrome.";
}

// ==========================================
// AI Voice Answer - Text to Speech
// ==========================================

function speakText(text) {
  if (!("speechSynthesis" in window)) {
    alert("Text-to-speech is not supported in this browser.");
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);

  const language = getLanguage();

  if (language === "hindi") {
    utterance.lang = "hi-IN";
  } else if (language === "english") {
    utterance.lang = "en-IN";
  } else {
    utterance.lang = "hi-IN";
  }

  utterance.rate = 0.95;
  window.speechSynthesis.speak(utterance);
}

// ==========================================
// AI Study Tools API
// ==========================================

async function generateStudyTool(type, topic, notesText = "") {
  const response = await fetch("/api/study-tool", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      type,
      topic,
      notes: notesText,
      language: getLanguage()
    })
  });

  const responseText = await response.text();

  if (!response.ok) {
    throw new Error(responseText || "Study tool request failed.");
  }

  let data;

  try {
    data = JSON.parse(responseText);
  } catch (error) {
    throw new Error("AI returned an invalid response. Please try again.");
  }

  return data;
}

function parseGeneratedData(data) {
  if (typeof data === "string") {
    try {
      return JSON.parse(data);
    } catch (error) {
      return data;
    }
  }

  if (data && typeof data.output === "string") {
    try {
      return JSON.parse(data.output);
    } catch (error) {
      return data.output;
    }
  }

  if (data && typeof data.result === "string") {
    try {
      return JSON.parse(data.result);
    } catch (error) {
      return data.result;
    }
  }

  return data;
}

// ==========================================
// AI Notes Summarizer
// ==========================================

summarizeButton.addEventListener("click", async () => {
  const notesText = notes.value.trim();

  if (!notesText) {
    alert("Please paste your notes first.");
    return;
  }

  summarizeButton.disabled = true;
  summarizeButton.textContent = "Generating...";
  showLoading(summary, "AI is summarizing your notes...");

  try {
    const data = await generateStudyTool(
      "summary",
      "Summarize these study notes",
      notesText
    );

    const result = parseGeneratedData(data);
    const summaryText =
      typeof result === "string"
        ? result
        : result.summary || result.output || JSON.stringify(result, null, 2);

    summary.innerHTML = "";

    const heading = document.createElement("h3");
    heading.textContent = "📖 Your AI Summary";

    const content = document.createElement("div");
    content.className = "summary-content";
    content.textContent = summaryText;

    summary.append(heading, content);

  } catch (error) {
    console.error("Summary error:", error);
    showLoading(summary, "Error: " + error.message);
  } finally {
    summarizeButton.disabled = false;
    summarizeButton.textContent = "Generate AI Summary";
  }
});

// ==========================================
// AI Quiz Generator
// ==========================================

generateQuizButton.addEventListener("click", async () => {
  const topic = quizTopic.value.trim();

  if (!topic) {
    alert("Please enter a quiz topic.");
    return;
  }

  generateQuizButton.disabled = true;
  generateQuizButton.textContent = "Generating...";
  showLoading(quizResult, "AI is preparing your quiz...");

  try {
    const data = await generateStudyTool("quiz", topic);
    const result = parseGeneratedData(data);

    const questions = Array.isArray(result)
      ? result
      : result.questions;

    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error("No quiz questions were received.");
    }

    currentQuiz = questions.map(question => ({
      question: question.question,
      options: question.options || [],
      answer: Number(question.answer),
      explanation: question.explanation || ""
    }));

    renderQuiz();

  } catch (error) {
    console.error("Quiz error:", error);
    showLoading(quizResult, "Unable to generate quiz: " + error.message);
  } finally {
    generateQuizButton.disabled = false;
    generateQuizButton.textContent = "Generate Quiz";
  }
});

function renderQuiz() {
  quizResult.innerHTML = "";

  const heading = document.createElement("h3");
  heading.textContent = "📝 Your Quiz";
  quizResult.appendChild(heading);

  const form = document.createElement("form");
  form.id = "quizForm";

  currentQuiz.forEach((question, index) => {
    const questionDiv = document.createElement("div");
    questionDiv.className = "quiz-question";

    const title = document.createElement("h4");
    title.textContent = `${index + 1}. ${question.question}`;
    questionDiv.appendChild(title);

    question.options.forEach((option, optionIndex) => {
      const label = document.createElement("label");
      label.className = "quiz-option";

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = `question-${index}`;
      radio.value = optionIndex;
      radio.required = true;

      const text = document.createElement("span");
      text.textContent = option;

      label.append(radio, text);
      questionDiv.appendChild(label);
    });

    const explanation = document.createElement("div");
    explanation.className = "quiz-explanation hidden";
    explanation.dataset.explanation = index;

    questionDiv.appendChild(explanation);
    form.appendChild(questionDiv);
  });

  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "primary-button";
  submit.textContent = "Submit Quiz";

  form.appendChild(submit);
  quizResult.appendChild(form);

  form.addEventListener("submit", event => {
    event.preventDefault();
    evaluateQuiz(form);
  });
}

function evaluateQuiz(form) {
  let score = 0;

  currentQuiz.forEach((question, index) => {
    const selected = form.querySelector(
      `input[name="question-${index}"]:checked`
    );

    const options = form.querySelectorAll(
      `input[name="question-${index}"]`
    );

    const explanation = form.querySelector(
      `[data-explanation="${index}"]`
    );

    options.forEach((radio, optionIndex) => {
      radio.disabled = true;

      const label = radio.closest(".quiz-option");

      if (optionIndex === question.answer) {
        label.classList.add("correct");
      } else if (selected && Number(selected.value) === optionIndex) {
        label.classList.add("incorrect");
      }
    });

    if (selected && Number(selected.value) === question.answer) {
      score++;
    }

    explanation.classList.remove("hidden");
    explanation.textContent =
      "Correct answer: " +
      (question.options[question.answer] || "Not available") +
      (question.explanation ? " | " + question.explanation : "");
  });

  const percentage = Math.round((score / currentQuiz.length) * 100);

  stats.quizzes.push({
    score,
    total: currentQuiz.length,
    percentage,
    date: new Date().toISOString()
  });

  saveStats();

  const scoreBox = document.createElement("div");
  scoreBox.className = "quiz-score";
  scoreBox.textContent =
    `🏆 Your Score: ${score}/${currentQuiz.length} (${percentage}%)`;

  quizResult.appendChild(scoreBox);

  form.querySelector("button[type='submit']").disabled = true;
  form.querySelector("button[type='submit']").textContent = "Quiz Completed";
}

// ==========================================
// AI Flashcards
// ==========================================

generateFlashcardsButton.addEventListener("click", async () => {
  const topic = flashcardTopic.value.trim();

  if (!topic) {
    alert("Please enter a flashcard topic.");
    return;
  }

  generateFlashcardsButton.disabled = true;
  generateFlashcardsButton.textContent = "Creating...";
  showLoading(flashcardResult, "AI is creating your flashcards...");

  try {
    const data = await generateStudyTool("flashcards", topic);
    const result = parseGeneratedData(data);

    const cards = Array.isArray(result)
      ? result
      : result.cards;

    if (!Array.isArray(cards) || cards.length === 0) {
      throw new Error("No flashcards were received.");
    }

    currentFlashcards = cards;
    flashcardIndex = 0;
    flashcardFlipped = false;

    stats.flashcards += cards.length;
    saveStats();

    writeStorage(STORAGE_KEYS.flashcards, {
      topic,
      cards,
      date: new Date().toISOString()
    });

    renderFlashcard();

  } catch (error) {
    console.error("Flashcard error:", error);
    showLoading(flashcardResult, "Unable to create flashcards: " + error.message);
  } finally {
    generateFlashcardsButton.disabled = false;
    generateFlashcardsButton.textContent = "Create Flashcards";
  }
});

function renderFlashcard() {
  flashcardResult.innerHTML = "";

  if (currentFlashcards.length === 0) {
    showLoading(flashcardResult, "No flashcards available.");
    return;
  }

  const card = currentFlashcards[flashcardIndex];

  const heading = document.createElement("h3");
  heading.textContent = "🗂️ Study Flashcards";

  const flashcard = document.createElement("div");
  flashcard.className = "flashcard";

  const cardContent = document.createElement("div");

  const title = document.createElement("h3");
  title.textContent = flashcardFlipped ? card.answer : card.question;

  const hint = document.createElement("p");
  hint.textContent = flashcardFlipped
    ? "Answer - Click to see question"
    : "Click card to reveal answer";

  cardContent.append(title, hint);
  flashcard.appendChild(cardContent);

  flashcard.addEventListener("click", () => {
    flashcardFlipped = !flashcardFlipped;
    renderFlashcard();
  });

  const controls = document.createElement("div");
  controls.className = "flashcard-controls";

  const previous = document.createElement("button");
  previous.className = "secondary-button";
  previous.textContent = "← Previous";
  previous.disabled = flashcardIndex === 0;

  previous.addEventListener("click", () => {
    flashcardIndex--;
    flashcardFlipped = false;
    renderFlashcard();
  });

  const counter = document.createElement("span");
  counter.className = "flashcard-counter";
  counter.textContent =
    `${flashcardIndex + 1} / ${currentFlashcards.length}`;

  const next = document.createElement("button");
  next.className = "secondary-button";
  next.textContent = "Next →";
  next.disabled = flashcardIndex === currentFlashcards.length - 1;

  next.addEventListener("click", () => {
    flashcardIndex++;
    flashcardFlipped = false;
    renderFlashcard();
  });

  controls.append(previous, counter, next);

  flashcardResult.append(heading, flashcard, controls);
}

// ==========================================
// Student Dashboard
// ==========================================

function updateDashboard() {
  document.getElementById("totalQuestions").textContent =
    stats.questions || 0;

  document.getElementById("totalQuizzes").textContent =
    stats.quizzes.length;

  document.getElementById("totalFlashcards").textContent =
    stats.flashcards || 0;

  const average = stats.quizzes.length
    ? Math.round(
        stats.quizzes.reduce((sum, quiz) => sum + quiz.percentage, 0) /
        stats.quizzes.length
      )
    : 0;

  document.getElementById("averageScore").textContent = average + "%";
}

// ==========================================
// Initial Application Setup
// ==========================================

function initializeApp() {
  if (chats.length > 0) {
    currentChatId = chats[0].id;
  } else {
    createNewChat();
  }

  renderChatHistory();
  renderMessages();
  updateDashboard();
}

initializeApp();
