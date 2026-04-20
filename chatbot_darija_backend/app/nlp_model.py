# app/nlp_model.py

from transformers import pipeline

# Chargement du pipeline de question-réponse
qa_pipeline = pipeline(
    "question-answering",
    model="deepset/bert-base-cased-squad2"
)

# Contexte générique que le modèle utilisera
default_context = """
Je suis un assistant virtuel capable de répondre à des questions générales.
Je comprends le français, l'anglais et un peu l'arabe. Pose-moi ta question !
"""

def get_nlp_response(message: str) -> str:
    """Fonction de fallback simple - transformers désactivé"""
    if not message.strip():
        return "Je n'ai pas compris votre question."
    
    # Retourner un message simple
    return f"Vous avez dit: {message}"