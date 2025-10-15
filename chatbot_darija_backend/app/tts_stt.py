import os
import uuid
from gtts import gTTS
import speech_recognition as sr
from pydub import AudioSegment
import subprocess

def text_to_speech(text):
    filename = f"{uuid.uuid4()}.mp3"
    output_path = os.path.join("app", "data", filename)
    tts = gTTS(text=text, lang="ar", slow=False)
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