# app/conversation_service.py

from datetime import datetime
from typing import List, Optional

from sqlalchemy.orm import Session

from app.models import Conversation, Message


class ConversationService:

    @staticmethod
    def create_conversation(db: Session, title: str, user_id: Optional[int] = None) -> Conversation:
        """Creer une nouvelle conversation"""
        conversation = Conversation(
            title=title[:200] if len(title) > 200 else title,
            user_id=user_id,
        )
        db.add(conversation)
        db.commit()
        db.refresh(conversation)
        return conversation

    @staticmethod
    def get_conversation(db: Session, conversation_id: int) -> Optional[Conversation]:
        """Recuperer une conversation par ID"""
        return db.query(Conversation).filter(
            Conversation.id == conversation_id,
            Conversation.is_active == True,
        ).first()

    @staticmethod
    def get_conversations(db: Session, user_id: Optional[int] = None, limit: int = 50) -> List[Conversation]:
        """Recuperer toutes les conversations d'un utilisateur"""
        query = db.query(Conversation).filter(Conversation.is_active == True)

        if user_id is not None:
            query = query.filter(Conversation.user_id == user_id)

        return query.order_by(Conversation.updated_at.desc()).limit(limit).all()

    @staticmethod
    def add_message(
        db: Session,
        conversation_id: int,
        content: str,
        is_user: bool,
        audio_file_path: str = None,
    ) -> Message:
        """Ajouter un message a une conversation"""
        message = Message(
            conversation_id=conversation_id,
            content=content,
            is_user=is_user,
            audio_file_path=audio_file_path,
        )
        db.add(message)

        conversation = db.query(Conversation).filter(Conversation.id == conversation_id).first()
        if conversation:
            conversation.updated_at = datetime.utcnow()

        db.commit()
        db.refresh(message)
        return message

    @staticmethod
    def get_messages(db: Session, conversation_id: int) -> List[Message]:
        """Recuperer tous les messages d'une conversation"""
        return db.query(Message).filter(
            Message.conversation_id == conversation_id
        ).order_by(Message.created_at.asc()).all()

    @staticmethod
    def get_recent_messages(db: Session, conversation_id: int, limit: int = 12) -> List[Message]:
        """Recuperer les derniers messages dans l'ordre chronologique"""
        recent_messages = db.query(Message).filter(
            Message.conversation_id == conversation_id
        ).order_by(Message.created_at.desc()).limit(limit).all()
        return list(reversed(recent_messages))

    @staticmethod
    def delete_conversation(db: Session, conversation_id: int) -> bool:
        """Supprimer une conversation avec soft delete"""
        conversation = db.query(Conversation).filter(Conversation.id == conversation_id).first()
        if conversation:
            conversation.is_active = False
            db.commit()
            return True
        return False

    @staticmethod
    def update_conversation_title(db: Session, conversation_id: int, new_title: str) -> bool:
        """Mettre a jour le titre d'une conversation"""
        conversation = db.query(Conversation).filter(Conversation.id == conversation_id).first()
        if conversation:
            conversation.title = new_title[:200] if len(new_title) > 200 else new_title
            conversation.updated_at = datetime.utcnow()
            db.commit()
            return True
        return False

    @staticmethod
    def generate_conversation_title(first_message: str) -> str:
        """Generer un titre base sur le premier message"""
        title = first_message.strip()
        if len(title) > 50:
            title = title[:47] + "..."
        return title if title else "Nouvelle conversation"
