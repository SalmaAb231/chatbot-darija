# main.py

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from app.api import router        # ← ton router principal dans api.py
from app.auth_api import auth          # ← auth.py
from app.database import create_tables
import os

# Créer l'application FastAPI
app = FastAPI(title="Chatbot Darija API", version="1.0.0")

# Configuration CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # En production, spécifiez les domaines autorisés
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Créer les dossiers nécessaires
os.makedirs("app/static", exist_ok=True)  # Pour autres fichiers statiques
os.makedirs("app/data", exist_ok=True)    # Pour les fichiers audio

# Monter le dossier static pour servir les fichiers statiques généraux
app.mount("/static", StaticFiles(directory="app/static"), name="static")

# Monter le dossier data pour servir les fichiers audio
app.mount("/audio", StaticFiles(directory="app/data"), name="audio")

# Inclure les routes
app.include_router(auth.router)  # Routes d'authentification (/auth)
app.include_router(router)       # Routes existantes du chatbot

# Créer les tables de base de données au démarrage
@app.on_event("startup")
async def startup_event():
    create_tables()
    print("✅ Base de données initialisée")
    print("🚀 API Chatbot Darija démarrée")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)