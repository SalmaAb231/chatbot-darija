import asyncio
import os
import re
import threading
import uuid
from gtts import gTTS
import speech_recognition as sr
from pydub import AudioSegment
import subprocess

try:
    import edge_tts
except ImportError:
    edge_tts = None


_DARIZA_MULTI_MAP: list[tuple[str, str]] = [
    (r'gh', 'غ'),
    (r'kh', 'خ'),
    (r'ch', 'ش'),
    (r'sh', 'ش'),
]

_DARIZA_SINGLE_MAP: dict[str, str] = {
    '2': 'ء',
    '3': 'ع',
    '5': 'خ',
    '7': 'ح',
    '8': 'غ',
    '9': 'ق',
}

_ARABIZI_LETTER_MAP: dict[str, str] = {
    'a': 'ا',
    'b': 'ب',
    'c': 'ك',
    'd': 'د',
    'e': 'ي',
    'f': 'ف',
    'g': 'ج',
    'h': 'ه',
    'i': 'ي',
    'j': 'ج',
    'k': 'ك',
    'l': 'ل',
    'm': 'م',
    'n': 'ن',
    'o': 'و',
    'p': 'ب',
    'q': 'ق',
    'r': 'ر',
    's': 'س',
    't': 'ت',
    'u': 'و',
    'v': 'ف',
    'w': 'و',
    'x': 'كس',
    'y': 'ي',
    'z': 'ز',
}

_ARABIZI_TOKEN_PATTERN = re.compile(r"[A-Za-z0-9']+")

_DARIJA_HINT_WORDS = {
    'walo', 'wla', 'win', 'wach', 'wa9ila', 'walakin', 'wahd', 'wahed', 'wahda', 'wesh',
    'wahnina', 'wlah', 'wallah', 'wakha',
    'had', 'hadi', 'hadchi', 'hnaya', 'hnina', 'machi', 'bghit', 'kifach', 'ash', 'shno',
    'ghadi', 'daba', 'safi', 'rani', 'nta', 'nti', 'ana', 'huma', 'homa',
}

_NON_DARIJA_TOKENS = {'http', 'https', 'www', 'com', 'net', 'org'}


def _is_likely_darija_token(lowered: str) -> bool:
    has_sequence_marker = any(marker in lowered for marker in ('kh', 'gh', 'ch', 'sh'))
    has_arabizi_digits = bool(re.search(r'[235789]', lowered))
    in_hint_list = lowered in _DARIJA_HINT_WORDS
    return has_sequence_marker or has_arabizi_digits or in_hint_list


def _should_force_arabizi_sentence_conversion(tokens: list[str]) -> bool:
    latin_tokens = [token for token in tokens if re.search(r'[A-Za-z]', token)]
    if len(latin_tokens) < 3:
        return False

    strong_hints = 0
    weak_hints = 0
    for token in latin_tokens:
        lowered = token.lower()
        if lowered in _NON_DARIJA_TOKENS:
            continue

        has_sequence_marker = any(marker in lowered for marker in ('kh', 'gh', 'ch', 'sh'))
        has_arabizi_digits = bool(re.search(r'[235789]', lowered))
        if has_sequence_marker or has_arabizi_digits:
            strong_hints += 1
            continue

        if lowered.startswith('w') or lowered in _DARIJA_HINT_WORDS:
            weak_hints += 1

    return strong_hints >= 1 or weak_hints >= 2


def _normalize_arabizi_token(token: str, force_convert: bool = False) -> str:
    lowered = token.lower()
    has_letters = bool(re.search(r'[a-z]', lowered))
    is_simple_ascii_word = bool(re.fullmatch(r"[a-z0-9']+", lowered))

    if lowered in _NON_DARIJA_TOKENS:
        return token

    if not has_letters or not is_simple_ascii_word:
        return token

    if not (force_convert or _is_likely_darija_token(lowered)):
        return token

    normalized = token
    for pattern, replacement in _DARIZA_MULTI_MAP:
        normalized = re.sub(pattern, replacement, normalized, flags=re.IGNORECASE)

    converted: list[str] = []
    for char in normalized:
        lower_char = char.lower()
        if lower_char in _DARIZA_SINGLE_MAP:
            converted.append(_DARIZA_SINGLE_MAP[lower_char])
        elif lower_char in _ARABIZI_LETTER_MAP:
            converted.append(_ARABIZI_LETTER_MAP[lower_char])
        else:
            converted.append(char)

    return ''.join(converted)


def normalize_darija_for_tts(text: str) -> str:
    """Improve gTTS pronunciation for common Darija Arabizi patterns."""
    normalized = re.sub(r'\s+', ' ', (text or '')).strip()
    if not normalized:
        return normalized

    tokens = _ARABIZI_TOKEN_PATTERN.findall(normalized)
    force_convert_sentence = _should_force_arabizi_sentence_conversion(tokens)

    return _ARABIZI_TOKEN_PATTERN.sub(
        lambda match: _normalize_arabizi_token(match.group(0), force_convert_sentence),
        normalized
    )


def _run_coroutine_sync(coro):
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro)

    error: Exception | None = None

    def _runner():
        nonlocal error
        loop = asyncio.new_event_loop()
        try:
            asyncio.set_event_loop(loop)
            loop.run_until_complete(coro)
        except Exception as exc:
            error = exc
        finally:
            loop.close()

    thread = threading.Thread(target=_runner)
    thread.start()
    thread.join()

    if error is not None:
        raise error


def _edge_tts_save(text: str, output_path: str) -> None:
    if edge_tts is None:
        raise RuntimeError("edge-tts is not installed")

    voice = os.getenv("TTS_VOICE", "ar-MA-JamalNeural").strip()
    rate = os.getenv("TTS_RATE", "0%").strip()
    volume = os.getenv("TTS_VOLUME", "0%").strip()

    async def _speak():
        communicate = edge_tts.Communicate(text=text, voice=voice, rate=rate, volume=volume)
        await communicate.save(output_path)

    _run_coroutine_sync(_speak())


def text_to_speech(text):
    filename = f"{uuid.uuid4()}.mp3"
    output_path = os.path.join("app", "data", filename)
    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    normalized_text = normalize_darija_for_tts(text)
    provider = os.getenv("TTS_PROVIDER", "edge").strip().lower()

    if provider == "edge":
        try:
            _edge_tts_save(normalized_text, output_path)
            return filename
        except Exception as exc:
            print("Edge TTS failed, fallback to gTTS:", exc)

    tts_lang = os.getenv("GTTS_LANG", "ar").strip()
    tts = gTTS(text=normalized_text, lang=tts_lang, slow=False)
    tts.save(output_path)
    return filename


def convert_to_wav_with_ffmpeg(input_path):
    wav_path = input_path.rsplit(".", 1)[0] + ".wav"
    try:
        subprocess.run([
            "ffmpeg", "-y", "-i", input_path, wav_path
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return wav_path
    except Exception as e:
        print("Erreur de conversion avec ffmpeg:", e)
        return None


def speech_to_text(audio_path):
    recognizer = sr.Recognizer()

    # Conversion si pas déjà en .wav
    if not audio_path.endswith(".wav"):
        audio_path = convert_to_wav_with_ffmpeg(audio_path)
        if not audio_path or not os.path.exists(audio_path):
            return "Erreur: Échec de conversion en .wav"

    try:
        with sr.AudioFile(audio_path) as source:
            audio = recognizer.record(source)
            text = recognizer.recognize_google(audio, language="ar-MA")
            return text
    except sr.UnknownValueError:
        return "Ma fhemtch klamk"
    except sr.RequestError:
        return "Erreur service Google STT"
    except Exception as e:
        return f"Erreur inattendue: {str(e)}"