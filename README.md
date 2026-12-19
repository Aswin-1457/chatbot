# Smart AI Chatbot

A clean, lightweight, ChatGPT-inspired AI chatbot web application built with **HTML, CSS, JavaScript**, **Python Flask**, and the **Google Gemini API**. No database is required — conversation context is maintained for the current chat session.

## Features

- Modern ChatGPT-inspired interface with left sidebar
- New Chat and Clear Chat options
- Dark / Light mode toggle (remembered in your browser)
- Distinct user and AI message styles with safe Markdown & code block formatting
- Copy button on AI code blocks
- Typing / loading animation while Gemini generates a response
- Responsive layout for desktop, tablet, and mobile
- Multi-turn conversation context during the current chat
- Graceful error handling with a Retry button
- Secure backend API key handling via environment variable (never exposed in frontend code)

## Project Structure

```text
chatbot/
├── backend/
│   ├── app.py                # Flask server, API routes, and Gemini integration
│   ├── requirements.txt      # Minimal Python dependencies
│   └── .env.example          # Template for environment variables
├── frontend/
│   ├── index.html            # Main web page structure
│   ├── css/
│   │   └── style.css         # Themes, layout, animations, and responsive styles
│   └── js/
│       └── script.js         # UI logic, context management, and API calls
├── .gitignore                # Keeps secrets and temp files out of Git
└── README.md                 # Documentation and setup instructions
```

## Purpose of Every File

- **`frontend/index.html`**: Defines the page layout — sidebar (app name, New Chat, Clear Chat, Dark/Light toggle), top header with connection status badge, scrollable chat area with welcome screen & starter prompts, and bottom message input composer.
- **`frontend/css/style.css`**: Styles the entire interface with CSS variables for Dark and Light themes, distinct user/AI message layouts, typing animation, error cards, code blocks, and responsive mobile drawer behavior.
- **`frontend/js/script.js`**: Handles user input, sends messages plus current conversation history to `/api/chat`, renders safe formatted Markdown responses (escaping HTML first to prevent XSS), manages Dark/Light mode persistence, controls the mobile sidebar, shows typing/error states, and resets context on New Chat / Clear Chat.
- **`backend/app.py`**: Runs the Flask server, serves the frontend files, provides `/api/health` (without exposing the API key), and exposes `/api/chat` which validates input and sends multi-turn chat requests to the official Google Gemini SDK (`google-genai`).
- **`backend/requirements.txt`**: Lists the only three required Python packages: `Flask`, `google-genai`, and `python-dotenv`.
- **`backend/.env.example`**: Shows which environment variables to configure. Copy it to `backend/.env` and insert your real Gemini API key.
- **`.gitignore`**: Ensures sensitive files (like `backend/.env`), virtual environments, and Python cache files are never committed to version control.

## Prerequisites

- **Python 3.10+**
- A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey)

## Installation & Setup

### 1. Create and activate a virtual environment

**Windows (PowerShell):**
```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

**macOS / Linux:**
```bash
python3 -m venv venv
source venv/bin/activate
```

### 2. Install dependencies

```bash
pip install -r backend/requirements.txt
```

### 3. Configure your Gemini API key

Copy `backend/.env.example` to `backend/.env`:

**Windows (PowerShell):**
```powershell
Copy-Item backend/.env.example backend/.env
```

**macOS / Linux:**
```bash
cp backend/.env.example backend/.env
```

Open `backend/.env` and replace `your_gemini_api_key_here` with your real API key:

```env
GEMINI_API_KEY=your_actual_api_key
```

*(Alternatively, set `GEMINI_API_KEY` directly in your terminal environment without creating a `.env` file.)*

### 4. Run the application

```bash
python backend/app.py
```

Open your browser and visit:

```text
http://127.0.0.1:5000
```

## Security Notes

- Your `GEMINI_API_KEY` is read strictly on the Flask backend.
- The frontend never sees or stores the API key.
- Do not commit `backend/.env` to Git (it is already ignored in `.gitignore`).

