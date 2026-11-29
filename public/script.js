
// ==========================================
// StudyMate AI - Main JavaScript
// ==========================================

// DOM Elements
const sidebar = document.getElementById("sidebar");
const sidebarToggle = document.getElementById("sidebarToggle");
const closeSidebar = document.getElementById("closeSidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const navItems = document.querySelectorAll(".nav-item");

const chatMessages = document.getElementById("chatMessages");
const userInput = document.getElementById("userInput");
const sendButton = document.getElementById("sendButton");
const clearChatButton = document.getElementById("clearChatButton");
const newChatButton = document.getElementById("newChatButton");

const imageInput = document.getElementById("imageInput");
const imagePreview = document.getElementById("imagePreview");
const responseLanguage = document.getElementById("responseLanguage");

const micButton = document.getElementById("micButton");
const voiceLanguage = document.getElementById("voiceLanguage");
const voiceStatus = document.getElementById("voiceStatus");

const notesInput = document.getElementById("notes");
const summarizeButton = document.getElementById("summarizeButton");
const summaryResult = document.getElementById("summary");

const quizTopic = document.getElementById("quizTopic");
const generateQuizButton = document.getElementById("generateQuizButton");
const quizResult = document.getElementById("quizResult");

const flashcardTopic = document.getElementById("flashcardTopic");
const generateFlashcardsButton = document.getElementById("generateFlashcardsButton");
const flashcardResult = document.getElementById("flashcardResult");

const chatHistory = document.getElementById("chatHistory");

// ==========================================
// LOCAL STORAGE
// ==========================================

const CHAT_KEY = "studymate_chats";
const STATS_KEY = "studymate_stats";
const FLASHCARD_KEY = "studymate_flashcards";

let chats = JSON.parse(localStorage.getItem(CHAT_KEY) || "[]");
let stats = JSON.parse(localStorage.getItem(STATS_KEY) || "{}");

let currentChatId = null;
let selectedImage = null;
let generatedFlashcards = [];
let currentFlashcardIndex = 0;
let flashcardFlipped = false;

stats.questions = stats.questions || 0;
stats.quizzes = stats.quizzes || 0;
stats.scores = stats.scores || [];
stats.flashcards = stats.flashcards || 0;

function saveChats() {
  localStorage.setItem(CHAT_KEY, JSON.stringify(chats));
}

function saveStats() {
  localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  updateDashboard();
}

function updateDashboard() {
  document.getElementById("totalQuestions").textContent =
    stats.questions || 0;

  document.getElementById("totalQuizzes").textContent =
    stats.quizzes || 0;

  const average = stats.scores.length
    ? Math.round(
        stats.scores.reduce((total, score) => total + score, 0) /
        stats.scores.length
      )
    : 0;

  document.getElementById("averageScore").textContent =
    average + "%";

  document.getElementById("totalFlashcards").textContent =
    stats.flashcards || 0;
}

// ==========================================
// SIDEBAR AND NAVIGATION
// ==========================================

function isMobile() {
  return window.matchMedia("(max-width: 800px)").matches;
}

function closeMenu() {
  document.body.classList.remove("sidebar-open");
  document.body.classList.remove("sidebar-collapsed");
  sidebarToggle.setAttribute("aria-expanded", "false");
}

function toggleMenu() {
  if (isMobile()) {
    document.body.classList.toggle("sidebar-open");

    sidebarToggle.setAttribute(
      "aria-expanded",
      document.body.classList.contains("sidebar-open")
    );
  } else {
    document.body.classList.toggle("sidebar-collapsed");

    sidebarToggle.setAttribute(
      "aria-expanded",
      !document.body.classList.contains("sidebar-collapsed")
    );
  }
}

sidebarToggle.addEventListener("click", toggleMenu);

closeSidebar.addEventListener("click", closeMenu);
sidebarOverlay.addEventListener("click", closeMenu);

// Show only the selected section
function showSection(sectionId) {
  const sections = [
    "dashboardSection",
    "chatSection",
    "historySection",
    "notesSection",
    "quizSection",
    "flashcardSection"
  ];

  sections.forEach(id => {
    const section = document.getElementById(id);

    if (section) {
      section.style.display = id === sectionId ? "block" : "none";
    }
  });

  navItems.forEach(item => {
    const target = item.getAttribute("href");

    item.classList.toggle(
      "active",
      target === "#" + sectionId
    );
  });

  const welcome = document.querySelector(".welcome-section");

  if (welcome) {
    welcome.style.display =
      sectionId === "chatSection" ? "block" : "none";
  }

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });

  if (isMobile()) {
    closeMenu();
  }
}

navItems.forEach(item => {
  item.addEventListener("click", event => {
    event.preventDefault();

    const sectionId = item.getAttribute("href").substring(1);
    showSection(sectionId);
  });
});

// ==========================================
// CHAT SYSTEM
// ==========================================

function createNewChat() {
  const newChat = {
    id: Date.now().toString(),
    title: "New Chat",
    messages: [],
    updatedAt: Date.now()
  };

  chats.unshift(newChat);
  currentChatId = newChat.id;

  saveChats();
  renderMessages();
  renderChatHistory();

  showSection("chatSection");
}

function getCurrentChat() {
  return chats.find(chat => chat.id === currentChatId);
}

function saveMessage(role, content) {
  let chat = getCurrentChat();

  if (!chat) {
    createNewChat();
    chat = getCurrentChat();
  }

  chat.messages.push({
    role,
    content,
    time: Date.now()
  });

  if (role === "user" && chat.messages.length === 1) {
    chat.title = content.substring(0, 35);
  }

  chat.updatedAt = Date.now();

  chats.sort((a, b) => b.updatedAt - a.updatedAt);

  saveChats();
  renderChatHistory();
}

function escapeHTML(text) {
  return String(text).replace(/[&<>"']/g, character => {
    const characters = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return characters[character];
  });
}

function renderMessages() {
  const chat = getCurrentChat();

  if (!chat || chat.messages.length === 0) {
    chatMessages.innerHTML = `
      <div class="chat-message ai-message">
        <div class="message-content">
          Hello! 👋 I am StudyMate AI.
          Ask me anything about your studies.
        </div>
      </div>
    `;
    return;
  }

  chatMessages.innerHTML = "";

  chat.messages.forEach(message => {
    const messageDiv = document.createElement("div");

    messageDiv.className =
      message.role === "user"
        ? "chat-message user-message"
        : "chat-message ai-message";

    const content = document.createElement("div");
    content.className = "message-content";
    content.textContent = message.content;

    messageDiv.appendChild(content);

    if (message.role === "assistant") {
      const listenButton = document.createElement("button");
      listenButton.className = "listen-button";
      listenButton.textContent = "🔊 Listen";

      listenButton.addEventListener("click", () => {
        speakText(message.content);
      });

      messageDiv.appendChild(listenButton);
    }

    chatMessages.appendChild(messageDiv);
  });

  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Chat history
function renderChatHistory() {
  if (!chats.length) {
    chatHistory.innerHTML =
      '<p class="empty-state">No chat history yet.</p>';
    return;
  }

  chatHistory.innerHTML = "";

  chats.forEach(chat => {
    const item = document.createElement("button");

    item.className = "history-item";
    item.textContent = chat.title || "New Chat";
    item.type = "button";

    item.addEventListener("click", () => {
      currentChatId = chat.id;
      renderMessages();
      showSection("chatSection");
    });

    chatHistory.appendChild(item);
  });
}

// ==========================================
// IMAGE UPLOAD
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
    alert("Image size should be less than 6MB.");
    imageInput.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    selectedImage = reader.result;

    imagePreview.innerHTML = `
      <img src="${selectedImage}" alt="Selected image">
      <button type="button" id="removeImageButton">
        Remove Image ✕
      </button>
    `;

    document
      .getElementById("removeImageButton")
      .addEventListener("click", removeImage);
  };

  reader.readAsDataURL(file);
});

function removeImage() {
  selectedImage = null;
  imageInput.value = "";
  imagePreview.innerHTML = "";
}

// ==========================================
// SEND MESSAGE TO GEMINI
// ==========================================

async function sendMessage() {
  const question = userInput.value.trim();

  if (!question && !selectedImage) {
    alert("Please enter a question or upload an image.");
    return;
  }

  if (!currentChatId) {
    createNewChat();
  }

  const imageToSend = selectedImage;

  saveMessage(
    "user",
    question || "Please explain this image."
  );

  stats.questions++;
  saveStats();

  userInput.value = "";
  removeImage();

  const userMessage = document.createElement("div");
  userMessage.className = "chat-message ai-message";

  const loadingContent = document.createElement("div");
  loadingContent.className = "message-content";
  loadingContent.textContent = "StudyMate AI is thinking...";

  userMessage.appendChild(loadingContent);
  chatMessages.appendChild(userMessage);

  chatMessages.scrollTop = chatMessages.scrollHeight;

  sendButton.disabled = true;
  sendButton.textContent = "Thinking...";

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        question,
        image: imageToSend,
        language: responseLanguage.value
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || "Server error");
    }

    let fullResponse = "";

    if (response.body && response.body.getReader) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      fullResponse = "";
      loadingContent.textContent = "";

      while (true) {
        const { value, done } = await reader.read();

        if (done) break;

        fullResponse += decoder.decode(value, {
          stream: true
        });

        loadingContent.textContent = fullResponse;
        chatMessages.scrollTop = chatMessages.scrollHeight;
      }

      fullResponse += decoder.decode();
      loadingContent.textContent = fullResponse;
    } else {
      fullResponse = await response.text();
      loadingContent.textContent = fullResponse;
    }

    if (!fullResponse.trim()) {
      throw new Error("AI returned an empty response.");
    }

    saveMessage("assistant", fullResponse);
    renderMessages();

  } catch (error) {
    console.error(error);

    loadingContent.textContent =
      "Sorry! Something went wrong. Please try again.";

    alert("Error: " + error.message);

  } finally {
    sendButton.disabled = false;
    sendButton.textContent = "Send ➤";
    userInput.focus();
  }
}

sendButton.addEventListener("click", sendMessage);

userInput.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

// Clear current chat
clearChatButton.addEventListener("click", () => {
  if (!confirm("Are you sure you want to clear this chat?")) {
    return;
  }

  chats = chats.filter(chat => chat.id !== currentChatId);

  saveChats();
  createNewChat();
});

// New chat
newChatButton.addEventListener("click", () => {
  createNewChat();
  closeMenu();
});

// ==========================================
// SPEECH TO TEXT
// ==========================================

const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

let recognition = null;
let isListening = false;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();

  recognition.continuous = false;
  recognition.interimResults = false;

  micButton.addEventListener("click", () => {
    if (isListening) {
      recognition.stop();
      return;
    }

    recognition.lang = voiceLanguage.value;

    try {
      recognition.start();
      isListening = true;
      micButton.textContent = "⏹️";
      voiceStatus.textContent = "Listening...";
    } catch (error) {
      console.error(error);
    }
  });

  recognition.onresult = event => {
    const transcript = event.results[0][0].transcript;

    userInput.value =
      userInput.value + " " + transcript;

    voiceStatus.textContent = "Voice captured successfully.";
  };

  recognition.onend = () => {
    isListening = false;
    micButton.textContent = "🎤";
  };

  recognition.onerror = event => {
    isListening = false;
    micButton.textContent = "🎤";
    voiceStatus.textContent =
      "Voice error: " + event.error;
  };

} else {
  micButton.disabled = true;
  voiceStatus.textContent =
    "Voice recognition is not supported in this browser.";
}

// ==========================================
// AI VOICE ANSWER
// ==========================================

function speakText(text) {
  if (!("speechSynthesis" in window)) {
    alert("Speech is not supported in this browser.");
    return;
  }

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(text);

  const language = responseLanguage.value;

  if (language === "hindi") {
    speech.lang = "hi-IN";
  } else {
    speech.lang = "en-IN";
  }

  speech.rate = 0.95;

  window.speechSynthesis.speak(speech);
}

// ==========================================
// STUDY TOOL API
// ==========================================

async function callStudyTool(type, topic, notes = "") {
  const response = await fetch("/api/study-tool", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      type,
      topic,
      notes,
      language: responseLanguage.value
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || "Study tool request failed.");
  }

  return await response.json();
}

// ==========================================
// NOTES SUMMARIZER
// ==========================================

summarizeButton.addEventListener("click", async () => {
  const notes = notesInput.value.trim();

  if (!notes) {
    alert("Please paste your notes first.");
    return;
  }

  summarizeButton.disabled = true;
  summarizeButton.textContent = "Generating...";

  summaryResult.textContent = "AI is summarizing your notes...";

  try {
    const data = await callStudyTool("summary", "", notes);

    summaryResult.textContent =
      data.summary || data.output || "No summary received.";

  } catch (error) {
    console.error(error);
    summaryResult.textContent =
      "Error: " + error.message;

  } finally {
    summarizeButton.disabled = false;
    summarizeButton.textContent = "Generate Summary";
  }
});

// ==========================================
// JSON RESPONSE PARSER
// ==========================================

function parseGeneratedData(data) {
  if (typeof data === "object" && data !== null) {
    return data;
  }

  let cleaned = String(data)
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (error) {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");

    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(
        cleaned.substring(firstBrace, lastBrace + 1)
      );
    }

    throw new Error("Could not read AI generated data.");
  }
}

// ==========================================
// QUIZ GENERATOR
// ==========================================

generateQuizButton.addEventListener("click", async () => {
  const topic = quizTopic.value.trim();

  if (!topic) {
    alert("Please enter a quiz topic.");
    return;
  }

  generateQuizButton.disabled = true;
  generateQuizButton.textContent = "Generating...";

  quizResult.textContent = "Preparing your quiz...";

  try {
    const data = await callStudyTool("quiz", topic);

    const quizData = parseGeneratedData(data);
    const questions = quizData.questions || [];

    if (!questions.length) {
      throw new Error("No quiz questions received.");
    }

    renderQuiz(questions);

  } catch (error) {
    console.error(error);
    quizResult.textContent =
      "Error: " + error.message;

  } finally {
    generateQuizButton.disabled = false;
    generateQuizButton.textContent = "Generate Quiz";
  }
});

function renderQuiz(questions) {
  quizResult.innerHTML = `
    <h3>Your Practice Quiz</h3>
    <div id="quizQuestions"></div>
    <button id="submitQuizButton" class="primary-button">
      Submit Quiz
    </button>
    <div id="quizScore"></div>
  `;

  const container = document.getElementById("quizQuestions");

  questions.forEach((question, index) => {
    const questionDiv = document.createElement("div");
    questionDiv.className = "quiz-question";

    const heading = document.createElement("h4");
    heading.textContent =
      `${index + 1}. ${question.question}`;

    questionDiv.appendChild(heading);

    (question.options || []).forEach((option, optionIndex) => {
      const label = document.createElement("label");
      label.className = "quiz-option";

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = `quiz-question-${index}`;
      radio.value = optionIndex;

      label.appendChild(radio);
      label.appendChild(
        document.createTextNode(" " + option)
      );

      questionDiv.appendChild(label);
    });

    container.appendChild(questionDiv);
  });

  document
    .getElementById("submitQuizButton")
    .addEventListener("click", () => {
      checkQuizAnswers(questions);
    });
}

function checkQuizAnswers(questions) {
  let score = 0;

  questions.forEach((question, index) => {
    const selected = document.querySelector(
      `input[name="quiz-question-${index}"]:checked`
    );

    const correctAnswer = Number(question.answer);

    if (selected && Number(selected.value) === correctAnswer) {
      score++;
    }
  });

  const percentage = Math.round(
    (score / questions.length) * 100
  );

  stats.quizzes++;
  stats.scores.push(percentage);

  saveStats();

  const scoreBox = document.getElementById("quizScore");

  scoreBox.innerHTML = `
    <h3>Your Score: ${score}/${questions.length}</h3>
    <h4>Percentage: ${percentage}%</h4>
  `;

  questions.forEach((question, index) => {
    const selected = document.querySelector(
      `input[name="quiz-question-${index}"]:checked`
    );

    const correctAnswer = Number(question.answer);

    const explanation = document.createElement("p");

    explanation.style.margin = "10px 0";
    explanation.style.padding = "10px";
    explanation.style.background = "#f5f3ff";
    explanation.style.borderRadius = "8px";

    const correctOption =
      question.options?.[correctAnswer] ?? "Not available";

    explanation.textContent =
      `Q${index + 1}: Correct answer: ${correctOption}. ` +
      (question.explanation || "");

    document
      .getElementById("quizQuestions")
      .children[index]
      .appendChild(explanation);
  });

  document.getElementById("submitQuizButton").disabled = true;
}

// ==========================================
// FLASHCARD GENERATOR
// ==========================================

generateFlashcardsButton.addEventListener("click", async () => {
  const topic = flashcardTopic.value.trim();

  if (!topic) {
    alert("Please enter a flashcard topic.");
    return;
  }

  generateFlashcardsButton.disabled = true;
  generateFlashcardsButton.textContent = "Generating...";

  flashcardResult.textContent = "Creating flashcards...";

  try {
    const data = await callStudyTool("flashcards", topic);

    const flashcardData = parseGeneratedData(data);

    generatedFlashcards = flashcardData.cards || [];

    if (!generatedFlashcards.length) {
      throw new Error("No flashcards received.");
    }

    currentFlashcardIndex = 0;
    flashcardFlipped = false;

    stats.flashcards += generatedFlashcards.length;
    saveStats();

    localStorage.setItem(
      FLASHCARD_KEY,
      JSON.stringify(generatedFlashcards)
    );

    renderFlashcard();

  } catch (error) {
    console.error(error);
    flashcardResult.textContent =
      "Error: " + error.message;

  } finally {
    generateFlashcardsButton.disabled = false;
    generateFlashcardsButton.textContent =
      "Generate Flashcards";
  }
});

function renderFlashcard() {
  if (!generatedFlashcards.length) return;

  const card = generatedFlashcards[currentFlashcardIndex];

  flashcardResult.innerHTML = `
    <p>
      Card ${currentFlashcardIndex + 1}
      of ${generatedFlashcards.length}
    </p>

    <div class="flashcard" id="flashcard">
      <p></p>
    </div>

    <div class="flashcard-controls">
      <button id="previousFlashcard" class="secondary-button">
        ← Previous
      </button>

      <button id="flipFlashcard" class="primary-button">
        Flip Card
      </button>

      <button id="nextFlashcard" class="secondary-button">
        Next →
      </button>
    </div>
  `;

  const cardElement = document.getElementById("flashcard");

  cardElement.querySelector("p").textContent =
    flashcardFlipped ? card.answer : card.question;

  cardElement.addEventListener("click", flipFlashcard);

  document
    .getElementById("flipFlashcard")
    .addEventListener("click", flipFlashcard);

  document
    .getElementById("previousFlashcard")
    .addEventListener("click", () => {
      if (currentFlashcardIndex > 0) {
        currentFlashcardIndex--;
        flashcardFlipped = false;
        renderFlashcard();
      }
    });

  document
    .getElementById("nextFlashcard")
    .addEventListener("click", () => {
      if (currentFlashcardIndex < generatedFlashcards.length - 1) {
        currentFlashcardIndex++;
        flashcardFlipped = false;
        renderFlashcard();
      }
    });
}

function flipFlashcard() {
  flashcardFlipped = !flashcardFlipped;
  renderFlashcard();
}

// ==========================================
// INITIALIZE APP
// ==========================================

function initializeApp() {
  updateDashboard();
  renderChatHistory();

  if (chats.length) {
    currentChatId = chats[0].id;
    renderMessages();
  } else {
    createNewChat();
  }

  // Start with AI Chat as the main screen
  showSection("chatSection");

  // Sidebar starts open on desktop
  if (isMobile()) {
    closeMenu();
  } else {
    document.body.classList.remove("sidebar-collapsed");
  }
}

initializeApp();
