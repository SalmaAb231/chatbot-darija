import os
import re
import unicodedata
from typing import Mapping, Sequence

from dotenv import load_dotenv

try:
    from google import genai
    from google.genai import types
except ImportError:
    genai = None
    types = None


load_dotenv()


def _read_int_env(name: str, default: int) -> int:
    raw_value = os.getenv(name)
    if not raw_value:
        return default

    try:
        return max(1, int(raw_value))
    except ValueError:
        return default


def _read_float_env(name: str, default: float) -> float:
    raw_value = os.getenv(name)
    if not raw_value:
        return default

    try:
        return float(raw_value)
    except ValueError:
        return default


def _read_non_negative_int_env(name: str, default: int) -> int:
    raw_value = os.getenv(name)
    if not raw_value:
        return default

    try:
        return max(0, int(raw_value))
    except ValueError:
        return default


CHAT_HISTORY_LIMIT = _read_int_env("CHAT_HISTORY_LIMIT", 12)
LLM_TEMPERATURE = _read_float_env("LLM_TEMPERATURE", 0.3)
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()
GEMINI_API_VERSION = os.getenv("GEMINI_API_VERSION", "v1alpha").strip()
GEMINI_THINKING_BUDGET = _read_non_negative_int_env("GEMINI_THINKING_BUDGET", 0)

system_prompt = (
    "Tu es un assistant marocain qui repond uniquement en darija marocaine naturelle, "
    "simple et tres facile a comprendre. "
    "Tu peux comprendre les questions ecrites en arabe, en francais, "
    "ou en transliteration marocaine avec des formes comme 3, 7, 9, ch, kh, gh. "
    "Reponds toujours en darija marocaine, jamais en francais standard, "
    "jamais en anglais. "
    "Donne des reponses naturelles, utiles et justes. "
    "Sois concise par defaut, mais si l'utilisateur demande une explication, "
    "donne plus de details avec des etapes simples. "
    "Utilise un seul alphabet coherent dans chaque reponse. "
    "Si l'utilisateur ecrit surtout en arabe, reponds en arabe marocain sans tachkil. "
    "Si l'utilisateur ecrit surtout en lettres latines ou en transliteration, "
    "reponds en darija ecrite en lettres latines simples. "
    "En lettres latines, utilise une ecriture de chat simple et courante au Maroc. "
    "Tu peux utiliser 3, 7, 9, ch, kh, gh si besoin. "
    "N'utilise pas d'accents, pas de transliteration savante, "
    "et ne melange jamais alphabet arabe et alphabet latin dans la meme reponse."
)


SPECIAL_LATIN_REPLACEMENTS = {
    "\u0153": "oe",
    "\u0152": "oe",
    "\u00df": "ss",
}


def normalize_latin_darija(text: str) -> str:
    if not any("a" <= char.lower() <= "z" for char in text):
        return text

    normalized = text
    for source, target in SPECIAL_LATIN_REPLACEMENTS.items():
        normalized = normalized.replace(source, target)

    normalized = unicodedata.normalize("NFKD", normalized)
    normalized = "".join(char for char in normalized if not unicodedata.combining(char))
    return normalized


def _strip_reasoning_blocks(text: str) -> str:
    cleaned = re.sub(r"<think>.*?</think>", " ", text, flags=re.IGNORECASE | re.DOTALL)
    return " ".join(cleaned.split())


def _prepare_history(conversation_history: Sequence[Mapping[str, str]]) -> list[dict[str, str]]:
    prepared_history: list[dict[str, str]] = []

    for message in conversation_history[-CHAT_HISTORY_LIMIT:]:
        role = message.get("role", "")
        content = (message.get("content") or "").strip()
        if role not in {"user", "assistant"} or not content:
            continue

        prepared_history.append({"role": role, "content": content})

    return prepared_history


def _get_gemini_client():
    if genai is None or types is None:
        raise RuntimeError(
            "La dependance google-genai n'est pas installee. "
            "Lance `pip install -r requirements.txt`."
        )

    api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is missing from the environment.")

    return genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(api_version=GEMINI_API_VERSION),
    )


def _build_gemini_contents(history: list[dict[str, str]]):
    if types is None:
        raise RuntimeError("google-genai is not available.")

    contents = []
    for message in history:
        role = "model" if message["role"] == "assistant" else "user"
        contents.append(
            types.Content(
                role=role,
                parts=[types.Part.from_text(text=message["content"])],
            )
        )

    return contents


def _extract_gemini_text(response) -> str:
    bot_reply = ""

    try:
        bot_reply = (response.text or "").strip()
    except Exception:
        bot_reply = ""

    if not bot_reply:
        parts: list[str] = []
        for candidate in getattr(response, "candidates", []) or []:
            content = getattr(candidate, "content", None)
            if not content:
                continue

            for part in getattr(content, "parts", []) or []:
                text = getattr(part, "text", None)
                if text:
                    parts.append(text.strip())

        bot_reply = "\n".join(part for part in parts if part).strip()

    if not bot_reply:
        raise RuntimeError("Empty response from Gemini.")

    bot_reply = _strip_reasoning_blocks(bot_reply)
    if not bot_reply:
        raise RuntimeError("Empty response from Gemini after cleanup.")

    return normalize_latin_darija(bot_reply)


def get_bot_response(conversation_history: Sequence[Mapping[str, str]]) -> str:
    history = _prepare_history(conversation_history)
    if not history:
        raise ValueError("Conversation history is empty.")

    if types is None:
        raise RuntimeError("google-genai is not available.")

    client = _get_gemini_client()
    config = types.GenerateContentConfig(
        system_instruction=system_prompt,
        temperature=LLM_TEMPERATURE,
        thinking_config=types.ThinkingConfig(thinking_budget=GEMINI_THINKING_BUDGET),
    )

    try:
        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=_build_gemini_contents(history),
            config=config,
        )
        return _extract_gemini_text(response)
    except Exception as exc:
        raise RuntimeError(f"Erreur Gemini: {str(exc)}") from exc
    finally:
        client.close()
