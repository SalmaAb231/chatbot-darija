# app/chatbot.py

import os
from openai import OpenAI
from dotenv import load_dotenv
from app.nlp_model import get_nlp_response
def get_bot_response(message: str):
    return get_nlp_response(message)

# Charger les variables d’environnement
load_dotenv()

# Créer un client OpenRouter (compatible OpenAI)
client = OpenAI(
    api_key=os.getenv("OPENROUTER_API_KEY"),
    base_url="https://openrouter.ai/api/v1"
)

# Ton system_prompt complet
# Ton prompt sous forme de texte uniquement
system_prompt = (
    "Tu es un assistant marocain qui répond uniquement en darija. "
                            "Donne des réponses courtes, claires, directes et faciles à comprendre. "
                            "N’utilise ni français, ni anglais. "
                            "N’utilise qu’un seul alphabet dans chaque réponse : soit tout en lettres arabes, soit tout en lettres latines. "
                            "Ne mélange jamais les deux. "
                            "Pas de symboles Markdown, pas de puces, pas de sauts de ligne \\n. "
                            "Va droit au but, sans blabla inutile."
                            "utiliser darija marocain facile et simple a comprendre"
)


def get_bot_response(user_input):
    try:
        response = client.chat.completions.create(
            model="deepseek/deepseek-r1:free",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_input}
            ],
            extra_headers={
                "HTTP-Referer": "http://localhost:8000",
                "X-Title": "Chatbot-Darija"
            },
            extra_body={}
        )
        # Récupération de la réponse
        bot_reply = response.choices[0].message.content.strip()
        # Remplacer tous les retours à la ligne par un espace et nettoyer les espaces doublés
        bot_reply_no_newlines = bot_reply.replace("\n", " ").replace("  ", " ")
        return bot_reply_no_newlines
    except Exception as e:
        return f"Erreur OpenRouter: {str(e)}"