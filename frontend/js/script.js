/* =========================================================
   Smart AI Chatbot — Frontend Logic
   Handles UI interactions, theme switching, conversation
   context, safe markdown formatting, and Flask API calls.
   ========================================================= */

// DOM Element References
const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const menuBtn = document.getElementById("menuBtn");
const closeSidebarBtn = document.getElementById("closeSidebarBtn");

const newChatBtn = document.getElementById("newChatBtn");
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

// Application State
// Each item has the shape: { role: "user" | "model", text: "..." }
let conversationHistory = [];
let isGenerating = false;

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
  attachEventListeners();
  checkBackendHealth();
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

  // Starter prompt buttons
  starterCards.forEach((card) => {
    card.addEventListener("click", () => {
      const prompt = card.getAttribute("data-prompt");
      if (prompt && !isGenerating) {
        messageInput.value = prompt;
        autoResizeTextarea();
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

  // Enter sends message; Shift+Enter inserts a new line
  messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      const text = messageInput.value.trim();
      if (text && !isGenerating) {
        sendMessage(text);
      }
    }
  });

  // Close mobile sidebar if resized up to desktop
  window.addEventListener("resize", () => {
    if (window.innerWidth > 768) {
      closeMobileSidebar();
    }
  });
}

/* =========================================================
   Theme Management (Dark / Light)
   ========================================================= */
function loadSavedTheme() {
  const saved = localStorage.getItem("smart-ai-theme") || "dark";
  applyTheme(saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";
  applyTheme(next);
  localStorage.setItem("smart-ai-theme", next);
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
   Backend Health Check
   ========================================================= */
async function checkBackendHealth() {
  try {
    const response = await fetch("/api/health");
    if (!response.ok) throw new Error("Health check failed");

    const data = await response.json();
    statusBadge.classList.remove("online", "warning", "offline");

    if (data.api_key_configured) {
      statusBadge.classList.add("online");
      statusText.textContent = "Gemini Ready";
    } else {
      statusBadge.classList.add("warning");
      statusText.textContent = "API Key Missing";
    }
  } catch {
    statusBadge.classList.remove("online", "warning", "offline");
    statusBadge.classList.add("offline");
    statusText.textContent = "Server Offline";
  }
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
    // Inline code: `code`
    .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>')
    // Bold: **text**
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    // Italic: *text*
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

    // If a code block follows this text segment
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
  let inList = null; // "ul" or "ol"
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

    // Headings (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      closeList();
      const tag = headingMatch[1].length <= 2 ? "h3" : "h4";
      html += `<${tag}>${formatInlineMarkdown(escapeHtml(headingMatch[2]))}</${tag}>`;
      continue;
    }

    // Unordered list (- or *)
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

    // Ordered list (1. 2. ...)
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
  if (indicator) {
    indicator.remove();
  }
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
   Conversation Actions (Send, New Chat, Clear Chat)
   ========================================================= */
async function sendMessage(userText) {
  // First message sets the sidebar session title
  if (conversationHistory.length === 0) {
    updateChatTitle(userText);
  }

  // Clear input immediately for responsive feel
  messageInput.value = "";
  autoResizeTextarea();
  appendUserMessage(userText);

  await requestAiReply(userText);
}

async function requestAiReply(userText) {
  isGenerating = true;
  updateSendButtonState();
  appendTypingIndicator();

  // Save a snapshot of previous turns to keep conversation context
  const historyToSend = [...conversationHistory];

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: userText,
        history: historyToSend,
      }),
    });

    let data = {};
    try {
      data = await response.json();
    } catch {
      throw new Error("Received an invalid response from the server.");
    }

    removeTypingIndicator();

    if (!response.ok) {
      throw new Error(data.error || `Request failed with status ${response.status}.`);
    }

    const aiReply = data.reply;
    if (!aiReply) {
      throw new Error("Gemini returned an empty response. Please try again.");
    }

    // Store both turns in memory so the next question preserves context
    conversationHistory.push({ role: "user", text: userText });
    conversationHistory.push({ role: "model", text: aiReply });

    appendAssistantMessage(aiReply);
  } catch (error) {
    removeTypingIndicator();
    const friendlyMessage =
      error instanceof TypeError
        ? "Could not reach the backend server. Please make sure the Flask server is running."
        : error.message || "Something went wrong while contacting Gemini.";

    appendErrorMessage(friendlyMessage, userText);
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

