/* =========================================================
   Smart AI Chatbot — Pure Frontend Logic (GitHub Pages)
   Connects directly to the Google Gemini REST API using the
   user's own API key stored locally in the browser.
   No backend server required; no key is stored in GitHub.
   ========================================================= */

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const STORAGE_KEY_API = "smart-ai-gemini-api-key";
const STORAGE_KEY_MODEL = "smart-ai-gemini-model";
const STORAGE_KEY_THEME = "smart-ai-theme";
const MAX_HISTORY_MESSAGES = 40;

const SYSTEM_INSTRUCTION =
  "You are Smart AI Chatbot, a helpful, clear, and friendly AI assistant. " +
  "Give accurate, well-structured, and concise answers. " +
  "Use Markdown formatting (such as bullet points and code blocks) when it improves readability.";

// DOM Element References
const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const menuBtn = document.getElementById("menuBtn");
const closeSidebarBtn = document.getElementById("closeSidebarBtn");

const newChatBtn = document.getElementById("newChatBtn");
const apiKeyBtn = document.getElementById("apiKeyBtn");
const clearChatBtn = document.getElementById("clearChatBtn");
const headerClearBtn = document.getElementById("headerClearBtn");
const themeToggleBtn = document.getElementById("themeToggleBtn");
const themeToggleLabel = document.getElementById("themeToggleLabel");
const themeIconSun = document.getElementById("themeIconSun");
const themeIconMoon = document.getElementById("themeIconMoon");

const statusBadge = document.getElementById("statusBadge");
const statusText = document.getElementById("statusText");
const activeChatTitle = document.getElementById("activeChatTitle");

const chatContainer = document.getElementById("chatContainer");
const welcomeScreen = document.getElementById("welcomeScreen");
const messagesList = document.getElementById("messagesList");
const starterCards = document.querySelectorAll(".starter-card");

const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");

// API Key Modal Elements
const apiKeyModal = document.getElementById("apiKeyModal");
const apiKeyForm = document.getElementById("apiKeyForm");
const apiKeyInput = document.getElementById("apiKeyInput");
const modelInput = document.getElementById("modelInput");
const toggleKeyVisibilityBtn = document.getElementById("toggleKeyVisibilityBtn");
const removeKeyBtn = document.getElementById("removeKeyBtn");
const closeModalBtn = document.getElementById("closeModalBtn");
const cancelModalBtn = document.getElementById("cancelModalBtn");

// Application State
// Each item has shape: { role: "user" | "model", text: "..." }
let conversationHistory = [];
let isGenerating = false;
let pendingPromptAfterKey = null;

const ASSISTANT_ICON_SVG = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
  </svg>
`;

/* =========================================================
   Initialization
   ========================================================= */
function init() {
  loadSavedTheme();
  updateStatusBadge();
  attachEventListeners();
  updateSendButtonState();
}

function attachEventListeners() {
  // Sidebar toggle (desktop collapse + mobile drawer)
  menuBtn.addEventListener("click", toggleSidebar);
  closeSidebarBtn.addEventListener("click", closeMobileSidebar);
  sidebarOverlay.addEventListener("click", closeMobileSidebar);

  // Chat management buttons
  newChatBtn.addEventListener("click", () => resetConversation(false));
  clearChatBtn.addEventListener("click", () => resetConversation(true));
  headerClearBtn.addEventListener("click", () => resetConversation(true));

  // Theme toggle
  themeToggleBtn.addEventListener("click", toggleTheme);

  // API key modal controls
  apiKeyBtn.addEventListener("click", () => openApiKeyModal());
  statusBadge.addEventListener("click", () => openApiKeyModal());
  closeModalBtn.addEventListener("click", closeApiKeyModal);
  cancelModalBtn.addEventListener("click", closeApiKeyModal);
  apiKeyModal.addEventListener("click", (event) => {
    if (event.target === apiKeyModal) closeApiKeyModal();
  });
  toggleKeyVisibilityBtn.addEventListener("click", toggleApiKeyVisibility);
  removeKeyBtn.addEventListener("click", removeSavedApiKey);
  apiKeyForm.addEventListener("submit", saveApiKeySettings);

  // Starter prompt buttons
  starterCards.forEach((card) => {
    card.addEventListener("click", () => {
      const prompt = card.getAttribute("data-prompt");
      if (prompt && !isGenerating) {
        sendMessage(prompt);
      }
    });
  });

  // Form submit & textarea behavior
  chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = messageInput.value.trim();
    if (text && !isGenerating) {
      sendMessage(text);
    }
  });

  messageInput.addEventListener("input", () => {
    autoResizeTextarea();
    updateSendButtonState();
  });

  messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      const text = messageInput.value.trim();
      if (text && !isGenerating) {
        sendMessage(text);
      }
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 768) {
      closeMobileSidebar();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !apiKeyModal.classList.contains("hidden")) {
      closeApiKeyModal();
    }
  });
}

/* =========================================================
   API Key Storage (Browser localStorage only)
   ========================================================= */
function getStoredApiKey() {
  return (localStorage.getItem(STORAGE_KEY_API) || "").trim();
}

function getStoredModel() {
  return (localStorage.getItem(STORAGE_KEY_MODEL) || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
}

function updateStatusBadge() {
  const hasKey = Boolean(getStoredApiKey());
  statusBadge.classList.remove("online", "warning");

  if (hasKey) {
    statusBadge.classList.add("online");
    statusText.textContent = "Gemini Ready";
  } else {
    statusBadge.classList.add("warning");
    statusText.textContent = "Add API Key";
  }
}

function openApiKeyModal(promptToSendLater = null) {
  pendingPromptAfterKey = promptToSendLater;
  const savedKey = getStoredApiKey();
  apiKeyInput.value = savedKey;
  apiKeyInput.type = "password";
  toggleKeyVisibilityBtn.textContent = "Show";
  modelInput.value = getStoredModel();
  removeKeyBtn.classList.toggle("hidden", !savedKey);
  apiKeyModal.classList.remove("hidden");
  closeMobileSidebar();
  setTimeout(() => apiKeyInput.focus(), 50);
}

function closeApiKeyModal() {
  apiKeyModal.classList.add("hidden");
  pendingPromptAfterKey = null;
}

function toggleApiKeyVisibility() {
  const isHidden = apiKeyInput.type === "password";
  apiKeyInput.type = isHidden ? "text" : "password";
  toggleKeyVisibilityBtn.textContent = isHidden ? "Hide" : "Show";
}

function saveApiKeySettings(event) {
  event.preventDefault();
  const key = apiKeyInput.value.trim();
  const model = modelInput.value.trim() || DEFAULT_MODEL;

  if (!key) {
    apiKeyInput.focus();
    return;
  }

  localStorage.setItem(STORAGE_KEY_API, key);
  localStorage.setItem(STORAGE_KEY_MODEL, model);
  updateStatusBadge();

  const queuedPrompt = pendingPromptAfterKey;
  closeApiKeyModal();

  if (queuedPrompt && !isGenerating) {
    requestAiReply(queuedPrompt);
  } else {
    messageInput.focus();
  }
}

function removeSavedApiKey() {
  localStorage.removeItem(STORAGE_KEY_API);
  updateStatusBadge();
  closeApiKeyModal();
}

/* =========================================================
   Theme Management (Dark / Light)
   ========================================================= */
function loadSavedTheme() {
  const saved = localStorage.getItem(STORAGE_KEY_THEME) || "dark";
  applyTheme(saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";
  applyTheme(next);
  localStorage.setItem(STORAGE_KEY_THEME, next);
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  if (theme === "dark") {
    themeToggleLabel.textContent = "Light Mode";
    themeIconSun.classList.remove("hidden");
    themeIconMoon.classList.add("hidden");
  } else {
    themeToggleLabel.textContent = "Dark Mode";
    themeIconSun.classList.add("hidden");
    themeIconMoon.classList.remove("hidden");
  }
}

/* =========================================================
   Sidebar Controls
   ========================================================= */
function isMobileViewport() {
  return window.innerWidth <= 768;
}

function toggleSidebar() {
  if (isMobileViewport()) {
    sidebar.classList.toggle("open");
    sidebarOverlay.classList.toggle("visible");
  } else {
    sidebar.classList.toggle("collapsed");
  }
}

function closeMobileSidebar() {
  sidebar.classList.remove("open");
  sidebarOverlay.classList.remove("visible");
}

/* =========================================================
   Input Helpers
   ========================================================= */
function autoResizeTextarea() {
  messageInput.style.height = "auto";
  messageInput.style.height = Math.min(messageInput.scrollHeight, 180) + "px";
}

function updateSendButtonState() {
  sendBtn.disabled = isGenerating || messageInput.value.trim().length === 0;
}

function scrollToBottom() {
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

/* =========================================================
   Safe Text & Lightweight Markdown Formatter
   Escapes HTML first so untrusted text can never inject scripts.
   ========================================================= */
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function formatInlineMarkdown(escapedText) {
  return escapedText
    .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
}

function formatAssistantMessage(rawText) {
  // Split into fenced code blocks vs regular text (supports tags like c++, c#, objective-c)
  const parts = rawText.split(/```([^\s`]*)\n?([\s\S]*?)```/g);
  let html = "";

  for (let i = 0; i < parts.length; i += 3) {
    const regularText = parts[i] || "";
    if (regularText.trim()) {
      html += formatTextBlocks(regularText);
    }

    if (i + 2 < parts.length) {
      const language = escapeHtml(parts[i + 1] || "code");
      const codeContent = escapeHtml(parts[i + 2].replace(/\n$/, ""));
      html += `
        <div class="code-block">
          <div class="code-block-header">
            <span>${language}</span>
            <button type="button" class="copy-code-btn">Copy</button>
          </div>
          <pre><code>${codeContent}</code></pre>
        </div>
      `;
    }
  }

  return html || "<p></p>";
}

function formatTextBlocks(text) {
  const lines = text.trim().split("\n");
  let html = "";
  let inList = null;
  let paragraphLines = [];

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      const content = paragraphLines.map((l) => formatInlineMarkdown(escapeHtml(l))).join("<br>");
      html += `<p>${content}</p>`;
      paragraphLines = [];
    }
  };

  const closeList = () => {
    if (inList) {
      html += `</${inList}>`;
      inList = null;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed) {
      flushParagraph();
      closeList();
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      closeList();
      const tag = headingMatch[1].length <= 2 ? "h3" : "h4";
      html += `<${tag}>${formatInlineMarkdown(escapeHtml(headingMatch[2]))}</${tag}>`;
      continue;
    }

    const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
    if (ulMatch) {
      flushParagraph();
      if (inList !== "ul") {
        closeList();
        html += "<ul>";
        inList = "ul";
      }
      html += `<li>${formatInlineMarkdown(escapeHtml(ulMatch[1]))}</li>`;
      continue;
    }

    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      flushParagraph();
      if (inList !== "ol") {
        closeList();
        html += "<ol>";
        inList = "ol";
      }
      html += `<li>${formatInlineMarkdown(escapeHtml(olMatch[1]))}</li>`;
      continue;
    }

    closeList();
    paragraphLines.push(line);
  }

  flushParagraph();
  closeList();
  return html;
}

function attachCopyButtons(container) {
  container.querySelectorAll(".copy-code-btn").forEach((button) => {
    button.addEventListener("click", async () => {
      const codeEl = button.closest(".code-block")?.querySelector("code");
      if (!codeEl) return;

      try {
        await navigator.clipboard.writeText(codeEl.textContent);
        button.textContent = "Copied!";
        setTimeout(() => {
          button.textContent = "Copy";
        }, 1600);
      } catch {
        button.textContent = "Failed";
      }
    });
  });
}

/* =========================================================
   Message Rendering
   ========================================================= */
function hideWelcomeScreen() {
  welcomeScreen.classList.add("hidden");
}

function showWelcomeScreen() {
  welcomeScreen.classList.remove("hidden");
}

function updateChatTitle(firstMessage) {
  const cleaned = firstMessage.trim().replace(/\s+/g, " ");
  activeChatTitle.textContent =
    cleaned.length > 34 ? cleaned.slice(0, 34) + "..." : cleaned;
}

function appendUserMessage(text) {
  hideWelcomeScreen();

  const row = document.createElement("div");
  row.className = "message-row user";

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.textContent = text;

  row.appendChild(bubble);
  messagesList.appendChild(row);
  scrollToBottom();
}

function appendAssistantMessage(text) {
  const row = document.createElement("div");
  row.className = "message-row assistant";

  const avatar = document.createElement("div");
  avatar.className = "avatar assistant";
  avatar.innerHTML = ASSISTANT_ICON_SVG;

  const content = document.createElement("div");
  content.className = "message-content";

  const meta = document.createElement("div");
  meta.className = "message-meta";
  meta.textContent = "Smart AI Chatbot";

  const body = document.createElement("div");
  body.className = "message-body";
  body.innerHTML = formatAssistantMessage(text);
  attachCopyButtons(body);

  content.appendChild(meta);
  content.appendChild(body);
  row.appendChild(avatar);
  row.appendChild(content);
  messagesList.appendChild(row);
  scrollToBottom();
}

function appendTypingIndicator() {
  const row = document.createElement("div");
  row.className = "message-row assistant";
  row.id = "typingIndicatorRow";

  row.innerHTML = `
    <div class="avatar assistant">${ASSISTANT_ICON_SVG}</div>
    <div class="message-content">
      <div class="message-meta">Smart AI Chatbot</div>
      <div class="typing-indicator" aria-label="AI is typing">
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span class="typing-label">Thinking...</span>
      </div>
    </div>
  `;

  messagesList.appendChild(row);
  scrollToBottom();
}

function removeTypingIndicator() {
  const indicator = document.getElementById("typingIndicatorRow");
  if (indicator) indicator.remove();
}

function appendErrorMessage(errorMessage, retryPrompt) {
  const row = document.createElement("div");
  row.className = "message-row assistant";

  const avatar = document.createElement("div");
  avatar.className = "avatar assistant";
  avatar.innerHTML = ASSISTANT_ICON_SVG;

  const content = document.createElement("div");
  content.className = "message-content";

  const card = document.createElement("div");
  card.className = "error-card";

  const messageEl = document.createElement("p");
  messageEl.textContent = errorMessage;
  card.appendChild(messageEl);

  if (retryPrompt) {
    const retryBtn = document.createElement("button");
    retryBtn.type = "button";
    retryBtn.className = "retry-btn";
    retryBtn.textContent = "Retry";
    retryBtn.addEventListener("click", () => {
      if (!isGenerating) {
        row.remove();
        requestAiReply(retryPrompt);
      }
    });
    card.appendChild(retryBtn);
  }

  content.appendChild(card);
  row.appendChild(avatar);
  row.appendChild(content);
  messagesList.appendChild(row);
  scrollToBottom();
}

/* =========================================================
   Basic Conversation (Used only when no API key is saved)
   Handles simple greetings & small talk, then gently asks
   for a Gemini API key for full AI-powered questions.
   ========================================================= */
function getBasicReply(rawText) {
  const text = rawText.toLowerCase().trim().replace(/[!?.,]+$/g, "").trim();

  if (/^(hi|hii+|hello|hey|helo|yo|namaste|sup)$/.test(text)) {
    return {
      text: "Hello! Nice to meet you! How are you doing today? You can chat casually here, or add your Gemini API key when you want full AI answers.",
      showKeyButton: false,
    };
  }

  if (/^good morning$/.test(text)) {
    return {
      text: "Good morning! Hope you have a great day ahead. What's on your mind?",
      showKeyButton: false,
    };
  }

  if (/^good afternoon$/.test(text)) {
    return {
      text: "Good afternoon! How is your day going so far?",
      showKeyButton: false,
    };
  }

  if (/^good evening$/.test(text)) {
    return {
      text: "Good evening! How can I brighten up your evening?",
      showKeyButton: false,
    };
  }

  if (/^(how are you|how are u|how r u|how's it going|hows it going|what's up|whats up)$/.test(text)) {
    return {
      text: "I'm doing great, thanks for asking! How are you? Whenever you'd like to ask detailed questions, just add your Gemini API key.",
      showKeyButton: false,
    };
  }

  if (/^(who are you|what are you|what is your name|what's your name|whats your name)$/.test(text)) {
    return {
      text: "I'm **Smart AI Chatbot**! Right now I can handle basic greetings. Add your free Google Gemini API key to unlock full AI conversations, coding help, and answers to any question.",
      showKeyButton: true,
    };
  }

  if (/^(what can you do|help)$/.test(text)) {
    return {
      text: "Without an API key, I can handle basic greetings and small talk. Once you add your **Google Gemini API key** (stored only in your browser), I can answer questions, write & explain code, draft emails, brainstorm ideas, and remember your conversation context!",
      showKeyButton: true,
    };
  }

  if (/^(thanks|thank you|thank u|thx|ty|thanks a lot)$/.test(text)) {
    return {
      text: "You're welcome! Happy to help anytime.",
      showKeyButton: false,
    };
  }

  if (/^(bye|goodbye|see you|see ya|good night|gn|take care)$/.test(text)) {
    return {
      text: "Goodbye! Have a wonderful day. Come back anytime!",
      showKeyButton: false,
    };
  }

  if (/^(ok|okay|k|cool|nice|great|awesome|fine|good|i am good|im good|i'm good)$/.test(text)) {
    return {
      text: "Glad to hear that! Feel free to say hi or add your Gemini API key below to start asking full AI questions.",
      showKeyButton: false,
    };
  }

  // Any real / detailed question asks briefly for the Gemini API key
  return {
    text: "That's a great question! To give you a real AI-powered answer using **Google Gemini**, please add your free API key below. It is saved only in your browser and never uploaded to GitHub.",
    showKeyButton: true,
  };
}

function appendBasicAssistantMessage(text, showKeyButton, pendingPrompt) {
  const row = document.createElement("div");
  row.className = "message-row assistant";

  const avatar = document.createElement("div");
  avatar.className = "avatar assistant";
  avatar.innerHTML = ASSISTANT_ICON_SVG;

  const content = document.createElement("div");
  content.className = "message-content";

  const meta = document.createElement("div");
  meta.className = "message-meta";
  meta.textContent = "Smart AI Chatbot";

  const body = document.createElement("div");
  body.className = "message-body";
  body.innerHTML = formatAssistantMessage(text);
  attachCopyButtons(body);

  content.appendChild(meta);
  content.appendChild(body);

  if (showKeyButton) {
    const keyBtn = document.createElement("button");
    keyBtn.type = "button";
    keyBtn.className = "inline-key-btn";
    keyBtn.textContent = "Add Gemini API Key";
    keyBtn.addEventListener("click", () => openApiKeyModal(pendingPrompt || null));
    content.appendChild(keyBtn);
  }

  row.appendChild(avatar);
  row.appendChild(content);
  messagesList.appendChild(row);
  scrollToBottom();
}

/* =========================================================
   Direct Gemini REST API Call
   ========================================================= */
function friendlyApiError(status, apiMessage) {
  if (status === 400 || status === 401 || status === 403) {
    if (apiMessage && /api key/i.test(apiMessage)) {
      return "Invalid Gemini API key. Click 'API Key' in the sidebar to check it.";
    }
    return apiMessage || "Invalid request or unauthorized API key.";
  }
  if (status === 404) {
    return apiMessage || `Model '${getStoredModel()}' not found. Check the model name in API Key settings.`;
  }
  if (status === 429) {
    return "Rate limit or quota exceeded for the Gemini API. Please wait a moment and try again.";
  }
  return apiMessage || `Gemini API returned status ${status}. Please try again.`;
}

async function sendMessage(userText) {
  if (conversationHistory.length === 0) {
    updateChatTitle(userText);
  }

  messageInput.value = "";
  autoResizeTextarea();
  appendUserMessage(userText);

  // If no API key is configured yet, handle basic conversation first
  // and ask briefly for the API key on fuller questions.
  if (!getStoredApiKey()) {
    const basic = getBasicReply(userText);
    isGenerating = true;
    updateSendButtonState();
    appendTypingIndicator();

    setTimeout(() => {
      removeTypingIndicator();
      if (!basic.showKeyButton) {
        conversationHistory.push({ role: "user", text: userText });
        conversationHistory.push({ role: "model", text: basic.text });
      }
      appendBasicAssistantMessage(
        basic.text,
        basic.showKeyButton,
        basic.showKeyButton ? userText : null
      );
      isGenerating = false;
      updateSendButtonState();
      messageInput.focus();
    }, 450);
    return;
  }

  await requestAiReply(userText);
}

async function requestAiReply(userText) {
  const apiKey = getStoredApiKey();
  if (!apiKey) {
    openApiKeyModal(userText);
    return;
  }

  const model = getStoredModel();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  // Include recent conversation history for multi-turn context
  const contents = conversationHistory.slice(-MAX_HISTORY_MESSAGES).map((turn) => ({
    role: turn.role,
    parts: [{ text: turn.text }],
  }));
  contents.push({
    role: "user",
    parts: [{ text: userText }],
  });

  isGenerating = true;
  updateSendButtonState();
  appendTypingIndicator();

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }],
        },
        contents,
        generationConfig: {
          temperature: 0.7,
        },
      }),
    });

    const data = await response.json().catch(() => ({}));
    removeTypingIndicator();

    if (!response.ok) {
      const apiMessage = data?.error?.message || "";
      throw new Error(friendlyApiError(response.status, apiMessage));
    }

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const aiReply = parts
      .map((part) => (typeof part.text === "string" ? part.text : ""))
      .join("")
      .trim();

    if (!aiReply) {
      throw new Error("Gemini did not return a text response. Please try rephrasing your question.");
    }

    conversationHistory.push({ role: "user", text: userText });
    conversationHistory.push({ role: "model", text: aiReply });

    appendAssistantMessage(aiReply);
  } catch (error) {
    removeTypingIndicator();
    const message =
      error instanceof TypeError
        ? "Network error while contacting Google Gemini. Please check your internet connection."
        : error.message || "Something went wrong while contacting Gemini.";

    appendErrorMessage(message, userText);
  } finally {
    isGenerating = false;
    updateSendButtonState();
    messageInput.focus();
  }
}

function resetConversation(askConfirmation) {
  if (isGenerating) return;

  if (askConfirmation && messagesList.children.length > 0) {
    const confirmed = window.confirm("Clear the current conversation?");
    if (!confirmed) return;
  }

  conversationHistory = [];
  messagesList.innerHTML = "";
  activeChatTitle.textContent = "New conversation";
  showWelcomeScreen();
  closeMobileSidebar();
  messageInput.focus();
}

// Start the app
init();

