# Chatbot Darija

Chatbot Darija est une application mobile basee sur Expo/React Native avec un backend FastAPI.
Le produit permet de discuter en darija marocaine en texte et en vocal, avec authentification utilisateur et historique des conversations.

## Vue d'ensemble

- Application mobile: React Native + Expo (TypeScript)
- API backend: FastAPI (Python)
- Base de donnees: SQLite via SQLAlchemy
- Authentification: JWT + verification email
- IA conversationnelle: Google Gemini
- Voix:
  - STT: SpeechRecognition (ar-MA)
  - TTS: Edge TTS (avec fallback gTTS)

## Fonctionnalites

- Inscription, verification email, connexion
- Conversation texte en darija
- Message vocal utilisateur (STT)
- Reponse bot en texte et audio (TTS)
- Historique des conversations
- Interface AR/FR avec theme clair/sombre

## Architecture

```text
chatbot_darija/
  chatbot_darija_backend/
    app/
      auth_api/
      data/
      static/
      api.py
      chatbot.py
      conversation_service.py
      database.py
      main.py
      models.py
      nlp_model.py
      tts_stt.py
    .env.example
    README.md
    requirements.txt
    reset_users.py
    test.py

  frontend/
    assets/
    components/
    config/
    contexts/
    screens/
    App.tsx
    app.json
    index.ts
    package.json
    theme.ts
    tsconfig.json
```

## Role des fichiers

### Backend (`chatbot_darija_backend`)

- `app/main.py`: point d'entree FastAPI, middleware CORS, montage des fichiers statiques, initialisation des tables.
- `app/api.py`: routes principales chat, voix, conversations; agregation des routes auth.
- `app/chatbot.py`: orchestration Gemini, prompt systeme, normalisation de reponse, gestion de l'historique court.
- `app/conversation_service.py`: logique metier conversations/messages (create, list, update, soft delete, recent messages).
- `app/database.py`: configuration SQLAlchemy (engine, session, helpers).
- `app/models.py`: modeles ORM (User, Conversation, Message).
- `app/tts_stt.py`: transcription audio (STT), synthese vocale (TTS), gestion des conversions audio.
- `app/nlp_model.py`: composant NLP present dans le projet.
- `app/auth_api/auth.py`: register, verify, login, me, refresh, logout; JWT et verification email.
- `requirements.txt`: dependances Python.
- `.env.example`: variables d'environnement de reference.
- `reset_users.py`: script utilitaire de reinitialisation table users.
- `test.py`: script d'inspection simple de la base locale.

### Frontend (`frontend`)

- `index.ts`: point d'entree Expo.
- `App.tsx`: navigation principale et bascule ecrans auth/chat.
- `app.json`: configuration Expo (nom, permissions, icones, splash).
- `theme.ts`: systeme visuel (couleurs, espacements, rayons, ombres).
- `config/api.ts`: URL API, routes backend, helper reseau.
- `contexts/AppPreferencesContext.tsx`: langue, theme, traductions, persistance preferences.
- `screens/ChatScreen.tsx`: ecran principal chat texte + vocal.
- `screens/LoginScreen.tsx`: connexion utilisateur.
- `screens/RegisterScreen.tsx`: creation de compte.
- `screens/VerifyCodeScreen.tsx`: verification code email.
- `screens/ConversationSidebar.tsx`: affichage liste des conversations.
- `components/AuthScreenShell.tsx`: layout commun des ecrans auth.
- `components/FormField.tsx`: champ formulaire reutilisable.
- `components/PrimaryButton.tsx`: bouton principal reutilisable.
- `components/MessageBubble.tsx`: rendu des messages et controles audio.
- `components/ConfirmDialog.tsx`: dialogue de confirmation.
- `assets/`: icones, images et ressources visuelles.
- `package.json`: scripts npm et dependances frontend.

## Lancer le projet

## 1) Backend

Prerequis:
- Python 3.10+
- ffmpeg installe et accessible dans PATH

Commandes (Windows):

```bash
cd chatbot_darija_backend
python -m venv env
env\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --host 0.0.0.0 --port 8010
```

API docs:
- `http://127.0.0.1:8010/docs`

## 2) Frontend

Prerequis:
- Node.js 20+
- Expo Go sur Android/iOS

Commandes:

```bash
cd frontend
npm install
```

Lancement tunnel:

```bash
npm run start:tunnel
```

Lancement LAN:

```bash
npm run start:lan
```

Web local:

```bash
npm run web
```

## 3) Ordre de demarrage recommande

1. Demarrer le backend
2. Demarrer le frontend
3. Scanner le QR avec Expo Go

## Variables d'environnement

### Backend (`chatbot_darija_backend/.env`)

Variables principales:
- `GEMINI_API_KEY`
- `GEMINI_MODEL`
- `GEMINI_API_VERSION`
- `GEMINI_THINKING_BUDGET`
- `LLM_TEMPERATURE`
- `CHAT_HISTORY_LIMIT`
- `JWT_SECRET`
- `JWT_ALGORITHM`
- `ACCESS_TOKEN_EXPIRE_MINUTES`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM`
- `SMTP_TLS`

### Frontend (`frontend/.env`)

- `EXPO_PUBLIC_API_BASE_URL_WEB` (par defaut `http://localhost:8010`)
- `EXPO_PUBLIC_API_BASE_URL_MOBILE` (optionnel; autodetection active si vide)

## Endpoints principaux

### Auth
- `POST /auth/register`
- `POST /auth/verify`
- `POST /auth/login`
- `GET /auth/me`
- `POST /auth/refresh`
- `POST /auth/logout`

### Chat et voix
- `POST /chat/`
- `POST /voice_chat/`
- `POST /tts/`
- `POST /stt/`

### Conversations
- `GET /conversations/`
- `POST /conversations/`
- `PUT /conversations/{id}/`
- `DELETE /conversations/{id}/`
- `GET /conversations/{id}/messages/`

