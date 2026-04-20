import os
import shutil
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth_api.auth import router as auth_router
from app.chatbot import CHAT_HISTORY_LIMIT, get_bot_response
from app.conversation_service import ConversationService
from app.database import get_db
from app.tts_stt import speech_to_text, text_to_speech


router = APIRouter()
router.include_router(auth_router)


class ChatInput(BaseModel):
    message: str
    conversation_id: Optional[int] = None
    user_id: Optional[int] = None


class TTSInput(BaseModel):
    text: str


class STTInput(BaseModel):
    audio_file: str


class ConversationCreate(BaseModel):
    title: str
    user_id: Optional[int] = None


class ConversationUpdate(BaseModel):
    title: str


class ConversationResponse(BaseModel):
    id: int
    title: str
    user_id: Optional[int]
    created_at: str
    updated_at: str
    message_count: int


class MessageResponse(BaseModel):
    id: int
    content: str
    is_user: bool
    audio_file_path: Optional[str]
    created_at: str


def normalize_user_id(user_id: object) -> Optional[int]:
    if user_id is None:
        return None

    if isinstance(user_id, int):
        return user_id

    if isinstance(user_id, str):
        cleaned_user_id = user_id.strip()
        if cleaned_user_id.isdigit():
            return int(cleaned_user_id)

    return None


def build_chat_history(messages) -> list[dict[str, str]]:
    history: list[dict[str, str]] = []
    for message in messages:
        content = (message.content or "").strip()
        if not content:
            continue

        history.append(
            {
                "role": "user" if message.is_user else "assistant",
                "content": content,
            }
        )

    return history


@router.get("/")
def read_root():
    return {"message": "Bienvenue sur l'API Chatbot Darija"}


@router.post("/chat/")
def chat(input_data: ChatInput, db: Session = Depends(get_db)):
    try:
        print("User message:", input_data.message)

        conversation_id = input_data.conversation_id
        if not conversation_id:
            title = ConversationService.generate_conversation_title(input_data.message)
            conversation = ConversationService.create_conversation(db, title, input_data.user_id)
            conversation_id = conversation.id
        else:
            conversation = ConversationService.get_conversation(db, conversation_id)
            if not conversation:
                raise HTTPException(status_code=404, detail="Conversation not found")

        ConversationService.add_message(db, conversation_id, input_data.message, is_user=True)

        recent_messages = ConversationService.get_recent_messages(
            db,
            conversation_id,
            limit=CHAT_HISTORY_LIMIT,
        )
        response = get_bot_response(build_chat_history(recent_messages))
        print("Bot response:", response)

        audio_filename = text_to_speech(response)
        audio_url = f"/audio/{audio_filename}"
        print("Audio file:", audio_url)

        ConversationService.add_message(
            db,
            conversation_id,
            response,
            is_user=False,
            audio_file_path=audio_filename,
        )

        return {
            "response": response,
            "audio_url": audio_url,
            "conversation_id": conversation_id,
        }
    except Exception as e:
        print(f"Erreur dans /chat/ : {str(e)}")
        return {
            "response": "عذرا، حدث خطأ في النظام.",
            "error": str(e),
        }


@router.post("/voice_chat/")
async def voice_chat(
    audio_file: UploadFile = File(...),
    conversation_id: Optional[int] = None,
    user_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    try:
        print("Fichier recu:", audio_file.filename)

        temp_dir = "app/data"
        os.makedirs(temp_dir, exist_ok=True)
        temp_path = os.path.join(temp_dir, audio_file.filename)

        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(audio_file.file, buffer)

        print("Fichier sauvegarde:", temp_path)

        user_text = speech_to_text(temp_path)
        print("Texte transcrit:", user_text)

        if not conversation_id:
            title = ConversationService.generate_conversation_title(user_text)
            conversation = ConversationService.create_conversation(db, title, user_id)
            conversation_id = conversation.id
        else:
            conversation = ConversationService.get_conversation(db, conversation_id)
            if not conversation:
                raise HTTPException(status_code=404, detail="Conversation not found")

        ConversationService.add_message(
            db,
            conversation_id,
            user_text,
            is_user=True,
            audio_file_path=audio_file.filename,
        )

        recent_messages = ConversationService.get_recent_messages(
            db,
            conversation_id,
            limit=CHAT_HISTORY_LIMIT,
        )
        bot_response = get_bot_response(build_chat_history(recent_messages))
        print("Reponse du bot:", bot_response)

        audio_filename = text_to_speech(bot_response)
        audio_url = f"/audio/{audio_filename}"

        ConversationService.add_message(
            db,
            conversation_id,
            bot_response,
            is_user=False,
            audio_file_path=audio_filename,
        )

        try:
            os.remove(temp_path)
        except OSError:
            pass

        return {
            "user_text": user_text,
            "bot_response": bot_response,
            "response": bot_response,
            "audio_file": audio_url,
            "audio_url": audio_url,
            "conversation_id": conversation_id,
        }
    except Exception as e:
        print("Erreur dans /voice_chat/ :", str(e))
        return {
            "error": "Une erreur est survenue lors du traitement vocal.",
            "details": str(e),
            "response": "عذرا، حدث خطأ في معالجة الصوت.",
        }


@router.get("/conversations/", response_model=List[ConversationResponse])
def get_conversations(user_id: Optional[int] = None, db: Session = Depends(get_db)):
    conversations = ConversationService.get_conversations(db, user_id)
    result = []
    for conv in conversations:
        message_count = len(conv.messages) if conv.messages else 0
        result.append(
            ConversationResponse(
                id=conv.id,
                title=conv.title,
                user_id=normalize_user_id(conv.user_id),
                created_at=conv.created_at.isoformat(),
                updated_at=conv.updated_at.isoformat(),
                message_count=message_count,
            )
        )
    return result


@router.post("/conversations/", response_model=ConversationResponse)
def create_conversation(conv_data: ConversationCreate, db: Session = Depends(get_db)):
    conversation = ConversationService.create_conversation(db, conv_data.title, conv_data.user_id)
    return ConversationResponse(
        id=conversation.id,
        title=conversation.title,
        user_id=normalize_user_id(conversation.user_id),
        created_at=conversation.created_at.isoformat(),
        updated_at=conversation.updated_at.isoformat(),
        message_count=0,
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
        result.append(
            MessageResponse(
                id=msg.id,
                content=msg.content,
                is_user=msg.is_user,
                audio_file_path=audio_url,
                created_at=msg.created_at.isoformat(),
            )
        )
    return result


@router.delete("/conversations/{conversation_id}/")
def delete_conversation(conversation_id: int, db: Session = Depends(get_db)):
    success = ConversationService.delete_conversation(db, conversation_id)
    if not success:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"message": "Conversation supprimee avec succes"}


@router.put("/conversations/{conversation_id}/")
def update_conversation(conversation_id: int, update_data: ConversationUpdate, db: Session = Depends(get_db)):
    success = ConversationService.update_conversation_title(db, conversation_id, update_data.title)
    if not success:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"message": "Conversation mise a jour avec succes"}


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
