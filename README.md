# Smart AI Chatbot

A lightweight, ChatGPT-inspired AI chatbot built with **pure HTML, CSS, and JavaScript** — no Flask, no backend server, and no build step required. Works directly on **GitHub Pages** and connects straight to the **Google Gemini API**.

## Live Demo

Open the live chatbot directly on GitHub Pages:

**https://aswin-1457.github.io/chatbot/**

*(Click **Add API Key** in the top-right or **API Key** in the sidebar to enter your own Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey). Your key stays strictly in your browser's `localStorage` and is never uploaded to GitHub.)*

## Features

- Runs 100% in the browser (HTML, CSS, JavaScript only — zero backend needed)
- Modern ChatGPT-inspired interface with left sidebar
- New Chat and Clear Chat options
- Dark / Light mode toggle (saved in your browser)
- Distinct user and AI message styles with safe Markdown & code block formatting
- Copy button on AI code blocks
- Typing / loading animation while Gemini generates a response
- Multi-turn conversation context during the current chat
- Built-in API Key & model settings modal (`gemini-3.5-flash-lite` default)
- Responsive layout for desktop, tablet, and mobile

## Project Structure

```text
chatbot/
├── index.html        # Main web page and API Key settings modal
├── css/
│   └── style.css     # Themes, layout, animations, and responsive styles
├── js/
│   └── script.js     # UI logic, context handling, and Gemini REST API calls
├── .gitignore        # Keeps local secrets and temp files out of Git
└── README.md         # Documentation
```

## Run Locally

Just double-click `index.html` (or open it with Live Server in VS Code).
