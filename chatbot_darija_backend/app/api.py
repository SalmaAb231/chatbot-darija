from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.chatbot import get_bot_response
from app.tts_stt import text_to_speech, speech_to_text
from app.database import get_db
from app.conversation_service import ConversationService
from app.models import Conversation, Message
import os
import shutil
from typing import List, Optional
from datetime import datetime

# --- Import du router auth ---
from app.auth_api.auth import router as auth_router

# --- Router principal ---
router = APIRouter()

# Inclure le router d'authentification
router.include_router(auth_router)

# --- Pydantic models ---
class ChatInput(BaseModel):
    message: str
    conversation_id: Optional[int] = None
    user_id: Optional[str] = None

class TTSInput(BaseModel):
    text: str

class STTInput(BaseModel):
    audio_file: str

class ConversationCreate(BaseModel):
    title: str
    user_id: Optional[str] = None

class ConversationUpdate(BaseModel):
    title: str

class ConversationResponse(BaseModel):
    id: int
    title: str
    user_id: Optional[str]
    created_at: str
    updated_at: str
    message_count: int

class MessageResponse(BaseModel):
    id: int
    content: str
    is_user: bool
    audio_file_path: Optional[str]
    created_at: str

# --- Routes existantes ---
@router.get("/")
def read_root():
    return {"message": "Bienvenue sur l'API Chatbot Darija"}

@router.post("/chat/")
def chat(input_data: ChatInput, db: Session = Depends(get_db)):
    try:
        print("User message:", input_data.message)
        
        # Créer ou récupérer la conversation
        conversation_id = input_data.conversation_id
        if not conversation_id:
            title = ConversationService.generate_conversation_title(input_data.message)
            conversation = ConversationService.create_conversation(db, title, input_data.user_id)
            conversation_id = conversation.id
        else:
            conversation = ConversationService.get_conversation(db, conversation_id)
            if not conversation:
                raise HTTPException(status_code=404, detail="Conversation not found")

        # Ajouter le message utilisateur
        ConversationService.add_message(db, conversation_id, input_data.message, is_user=True)

        # Obtenir réponse du chatbot
        response = get_bot_response(input_data.message)
        print("Bot response:", response)

        # Générer audio de la réponse
        audio_filename = text_to_speech(response)
        audio_url = f"/audio/{audio_filename}"
        print("Audio file:", audio_url)

        # Ajouter la réponse du bot
        ConversationService.add_message(db, conversation_id, response, is_user=False, audio_file_path=audio_filename)

        return {
            "response": response,
            "audio_url": audio_url,
            "conversation_id": conversation_id
        }
    except Exception as e:
        print(f"❌ Erreur dans /chat/ : {str(e)}")
        return {
            "response": "عذرًا، حدث خطأ في النظام.",
            "error": str(e)
        }

@router.post("/voice_chat/")
async def voice_chat(audio_file: UploadFile = File(...), conversation_id: Optional[int] = None,
                      user_id: Optional[str] = None, db: Session = Depends(get_db)):
    try:
        print("→ Fichier reçu:", audio_file.filename)

        # Sauvegarder temporairement l'audio
        temp_dir = "app/data"
        os.makedirs(temp_dir, exist_ok=True)
        temp_path = os.path.join(temp_dir, audio_file.filename)

        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(audio_file.file, buffer)

        print("→ Fichier sauvegardé:", temp_path)

        # Transcrire audio → texte
        user_text = speech_to_text(temp_path)
        print("→ Texte transcrit:", user_text)

        # Créer ou récupérer la conversation
        if not conversation_id:
            title = ConversationService.generate_conversation_title(user_text)
            conversation = ConversationService.create_conversation(db, title, user_id)
            conversation_id = conversation.id
        else:
            conversation = ConversationService.get_conversation(db, conversation_id)
            if not conversation:
                raise HTTPException(status_code=404, detail="Conversation not found")

        # Ajouter le message utilisateur
        ConversationService.add_message(db, conversation_id, user_text, is_user=True, audio_file_path=audio_file.filename)

        # Obtenir réponse du bot
        bot_response = get_bot_response(user_text)
        print("→ Réponse du bot:", bot_response)

        # Générer audio réponse
        audio_filename = text_to_speech(bot_response)
        audio_url = f"/audio/{audio_filename}"

        # Ajouter la réponse du bot
        ConversationService.add_message(db, conversation_id, bot_response, is_user=False, audio_file_path=audio_filename)

        # Nettoyer le fichier temporaire
        try:
            os.remove(temp_path)
        except:
            pass

        return {
            "user_text": user_text,
            "bot_response": bot_response,
            "response": bot_response,
            "audio_file": audio_url,
            "audio_url": audio_url,
            "conversation_id": conversation_id
        }

    except Exception as e:
        print("❌ Erreur dans /voice_chat/ :", str(e))
        return {
            "error": "Une erreur est survenue lors du traitement vocal.",
            "details": str(e),
            "response": "عذرًا، حدث خطأ في معالجة الصوت."
        }

# --- Gestion des conversations ---
@router.get("/conversations/", response_model=List[ConversationResponse])
def get_conversations(user_id: Optional[str] = None, db: Session = Depends(get_db)):
    conversations = ConversationService.get_conversations(db, user_id)
    result = []
    for conv in conversations:
        message_count = len(conv.messages) if conv.messages else 0
        result.append(ConversationResponse(
            id=conv.id,
            title=conv.title,
            user_id=conv.user_id,
            created_at=conv.created_at.isoformat(),
            updated_at=conv.updated_at.isoformat(),
            message_count=message_count
        ))
    return result

@router.post("/conversations/", response_model=ConversationResponse)
def create_conversation(conv_data: ConversationCreate, db: Session = Depends(get_db)):
    conversation = ConversationService.create_conversation(db, conv_data.title, conv_data.user_id)
    return ConversationResponse(
        id=conversation.id,
        title=conversation.title,
        user_id=conversation.user_id,
        created_at=conversation.created_at.isoformat(),
        updated_at=conversation.updated_at.isoformat(),
        message_count=0
    )

@router.get("/conversations/{conversation_id}/messages/", response_model=List[MessageResponse])
def get_conversation_messages(conversation_id: int, db: Session = Depends(get_db)):
    conversation = ConversationService.get_conversation(db, conversation_id)
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")
    
    messages = ConversationService.get_messages(db, conversation_id)
    result = []
    for msg in messages:
        audio_url = f"/audio/{msg.audio_file_path}" if msg.audio_file_path else None
        result.append(MessageResponse(
            id=msg.id,
            content=msg.content,
            is_user=msg.is_user,
            audio_file_path=audio_url,
            created_at=msg.created_at.isoformat()
        ))
    return result

@router.delete("/conversations/{conversation_id}/")
def delete_conversation(conversation_id: int, db: Session = Depends(get_db)):
    success = ConversationService.delete_conversation(db, conversation_id)
    if not success:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"message": "Conversation supprimée avec succès"}

@router.put("/conversations/{conversation_id}/")
def update_conversation(conversation_id: int, update_data: ConversationUpdate, db: Session = Depends(get_db)):
    success = ConversationService.update_conversation_title(db, conversation_id, update_data.title)
    if not success:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"message": "Conversation mise à jour avec succès"}

@router.post("/tts/")
def tts_endpoint(input_data: TTSInput):
    try:
        audio_path = text_to_speech(input_data.text)
        return {"audio_file": f"/audio/{audio_path}"}
    except Exception as e:
        return {"error": str(e)}

@router.post("/stt/")
def stt_endpoint(input_data: STTInput):
    try:
        text = speech_to_text(input_data.audio_file)
        return {"text": text}
    except Exception as e:
        return {"error": str(e)}
