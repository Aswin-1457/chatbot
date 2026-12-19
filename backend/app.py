"""
Smart AI Chatbot — Flask Backend
Serves the frontend files and connects to the Google Gemini API.
"""

import os
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_from_directory
from google import genai
from google.genai import types
from google.genai.errors import APIError

# Resolve paths relative to this file so the app runs cleanly from any directory
BACKEND_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BACKEND_DIR.parent / "frontend"

# Load environment variables from backend/.env (if the file exists)
load_dotenv(BACKEND_DIR / ".env")

# Model and system prompt configuration
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
SYSTEM_INSTRUCTION = (
    "You are Smart AI Chatbot, a helpful, clear, and friendly AI assistant. "
    "Give accurate, well-structured, and concise answers. "
    "Use Markdown formatting (such as bullet points and code blocks) when it improves readability."
)

# Safety limits for incoming requests
MAX_MESSAGE_LENGTH = 12000
MAX_HISTORY_MESSAGES = 40

# Create the Flask app and configure it to serve frontend static assets
app = Flask(__name__, static_folder=str(FRONTEND_DIR), static_url_path="")


def get_api_key() -> str:
    """Return the configured Gemini API key, or an empty string if missing/placeholder."""
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if not key or key == "your_gemini_api_key_here":
        return ""
    return key


def create_gemini_client() -> genai.Client:
    """Initialize a Google Gemini client using the backend environment variable."""
    api_key = get_api_key()
    if not api_key:
        raise ValueError(
            "GEMINI_API_KEY is not configured. Add it to backend/.env or set it as an environment variable."
        )
    return genai.Client(api_key=api_key)


def build_chat_history(raw_history) -> list:
    """Validate and convert frontend chat history into Gemini Content objects."""
    if not isinstance(raw_history, list):
        return []

    formatted_history = []
    # Keep only the most recent messages so requests remain fast and lightweight
    for item in raw_history[-MAX_HISTORY_MESSAGES:]:
        if not isinstance(item, dict):
            continue

        role = item.get("role")
        text = item.get("text")

        # Gemini only accepts 'user' and 'model' roles in chat history
        if role not in ("user", "model"):
            continue
        if not isinstance(text, str) or not text.strip():
            continue

        formatted_history.append(
            types.Content(
                role=role,
                parts=[types.Part(text=text.strip())],
            )
        )

    return formatted_history


def handle_gemini_error(error: APIError):
    """Translate Gemini API errors into friendly JSON responses for the frontend."""
    status_code = getattr(error, "code", None)
    error_message = str(error)

    app.logger.error("Gemini API error (%s): %s", status_code, error_message)

    if status_code in (401, 403):
        return (
            jsonify(
                {
                    "error": (
                        "Invalid or unauthorized Gemini API key. "
                        "Please check GEMINI_API_KEY in backend/.env."
                    )
                }
            ),
            401,
        )

    if status_code == 429:
        return (
            jsonify(
                {
                    "error": (
                        "Rate limit or quota exceeded for the Gemini API. "
                        "Please wait a moment and try again."
                    )
                }
            ),
            429,
        )

    if status_code == 404:
        return (
            jsonify(
                {
                    "error": (
                        f"The Gemini model '{GEMINI_MODEL}' could not be found. "
                        "Check GEMINI_MODEL in backend/.env."
                    )
                }
            ),
            404,
        )

    return (
        jsonify(
            {
                "error": (
                    "The Gemini API returned an error while generating a response. "
                    "Please try again."
                )
            }
        ),
        502,
    )


# =========================================================
# Routes
# =========================================================

@app.route("/")
def serve_index():
    """Serve the main HTML page."""
    return send_from_directory(app.static_folder, "index.html")


@app.route("/api/health", methods=["GET"])
def health_check():
    """Check server status without exposing the API key."""
    return jsonify(
        {
            "status": "ok",
            "api_key_configured": bool(get_api_key()),
            "model": GEMINI_MODEL,
        }
    )


@app.route("/api/chat", methods=["POST"])
def chat():
    """Receive a user message + chat history, call Gemini, and return the AI reply."""
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Invalid JSON request body."}), 400

    user_message = data.get("message", "")
    if not isinstance(user_message, str) or not user_message.strip():
        return jsonify({"error": "Please enter a non-empty message."}), 400

    user_message = user_message.strip()
    if len(user_message) > MAX_MESSAGE_LENGTH:
        return (
            jsonify(
                {
                    "error": (
                        f"Message is too long. Please keep it under {MAX_MESSAGE_LENGTH} characters."
                    )
                }
            ),
            400,
        )

    # Ensure the API key is set before contacting Gemini
    if not get_api_key():
        return (
            jsonify(
                {
                    "error": (
                        "Gemini API key is missing on the server. "
                        "Create backend/.env from backend/.env.example and set GEMINI_API_KEY."
                    )
                }
            ),
            503,
        )

    history = build_chat_history(data.get("history", []))

    try:
        client = create_gemini_client()

        chat_session = client.chats.create(
            model=GEMINI_MODEL,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                temperature=0.7,
            ),
            history=history,
        )

        response = chat_session.send_message(user_message)
        reply_text = (response.text or "").strip()

        if not reply_text:
            return (
                jsonify(
                    {
                        "error": (
                            "Gemini did not return a text response. "
                            "Please try rephrasing your question."
                        )
                    }
                ),
                502,
            )

        return jsonify({"reply": reply_text})

    except APIError as error:
        return handle_gemini_error(error)

    except Exception as error:
        app.logger.exception("Unexpected error in /api/chat: %s", error)
        return (
            jsonify(
                {
                    "error": (
                        "An unexpected server error occurred while contacting Gemini. "
                        "Check the backend terminal for details."
                    )
                }
            ),
            500,
        )


if __name__ == "__main__":
    host = os.getenv("FLASK_HOST", "127.0.0.1")
    port = int(os.getenv("FLASK_PORT", "5000"))
    debug_mode = os.getenv("FLASK_DEBUG", "false").lower() == "true"

    print(f"Starting Smart AI Chatbot at http://{host}:{port}")
    if not get_api_key():
        print(
            "Warning: GEMINI_API_KEY is not set. "
            "Copy backend/.env.example to backend/.env and add your Gemini API key."
        )

    app.run(host=host, port=port, debug=debug_mode)

