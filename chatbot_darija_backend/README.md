# Chatbot Darija Backend

Backend FastAPI du produit Chatbot Darija.
Il expose les APIs d'authentification, de conversation texte/vocale et de gestion des conversations.

## Stack

- FastAPI + Uvicorn
- SQLAlchemy + SQLite
- Google Gemini (`google-genai`)
- JWT (`PyJWT`) + `passlib`/`bcrypt`
- SpeechRecognition + Edge TTS/gTTS

## Structure backend

```text
chatbot_darija_backend/
  app/
    auth_api/
      __init__.py
      auth.py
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
  requirements.txt
  reset_users.py
  test.py
```

## Role des fichiers

- `app/main.py`: point d'entree API, CORS, startup, statiques.
- `app/api.py`: routes metier (chat, voix, conversations).
- `app/auth_api/auth.py`: routes auth, JWT, verification email.
- `app/chatbot.py`: integration Gemini et prompt darija.
- `app/tts_stt.py`: STT/TTS et conversion audio.
- `app/conversation_service.py`: couche service conversation/messages.
- `app/models.py`: modeles ORM.
- `app/database.py`: engine/session SQLAlchemy.
- `requirements.txt`: dependances Python.
- `.env.example`: reference de configuration.
- `reset_users.py`: utilitaire local de maintenance utilisateurs.
- `test.py`: utilitaire local d'inspection DB.

## Variables d'environnement

Copier `.env.example` vers `.env` et renseigner:

- Gemini: `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_API_VERSION`
- Generation: `GEMINI_THINKING_BUDGET`, `LLM_TEMPERATURE`, `CHAT_HISTORY_LIMIT`
- Auth: `JWT_SECRET`, `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`
- SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_TLS`

## Lancement

Prerequis:
- Python 3.10+
- ffmpeg dans PATH

Windows:

```bash
cd chatbot_darija_backend
python -m venv env
env\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --host 0.0.0.0 --port 8010
```

Documentation OpenAPI:
- `http://127.0.0.1:8010/docs`

## Endpoints

Auth:
- `POST /auth/register`
- `POST /auth/verify`
- `POST /auth/login`
- `GET /auth/me`
- `POST /auth/refresh`
- `POST /auth/logout`

Chat:
- `POST /chat/`
- `POST /voice_chat/`
- `POST /tts/`
- `POST /stt/`

Conversations:
- `GET /conversations/`
- `POST /conversations/`
- `PUT /conversations/{id}/`
- `DELETE /conversations/{id}/`
- `GET /conversations/{id}/messages/`
