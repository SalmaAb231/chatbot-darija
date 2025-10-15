# app/api/auth.py

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPBearer
from sqlalchemy.orm import Session
from app.database import get_db
from app import models
from passlib.context import CryptContext
from jose import jwt, JWTError
from pydantic import BaseModel, EmailStr
import random, smtplib, ssl, os
from email.mime.text import MIMEText
from datetime import datetime, timedelta
from dotenv import load_dotenv

# Charger les variables du .env
load_dotenv()

# Router
router = APIRouter(prefix="/auth", tags=["Authentication"])

# Sécurité
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = HTTPBearer()
SECRET_KEY = os.getenv("JWT_SECRET")
ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 60))

# SMTP config
SMTP_HOST = os.getenv("SMTP_HOST")
SMTP_PORT = int(os.getenv("SMTP_PORT", 587))
SMTP_USER = os.getenv("SMTP_USER")
SMTP_PASS = os.getenv("SMTP_PASS")
SMTP_FROM = os.getenv("SMTP_FROM", SMTP_USER)
SMTP_TLS = os.getenv("SMTP_TLS", "true").lower() == "true"

# --- Schemas ---
class RegisterRequest(BaseModel):
    first_name: str
    last_name: str
    email: EmailStr
    password: str

class VerifyRequest(BaseModel):
    email: EmailStr
    code: str

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

class UserResponse(BaseModel):
    id: int
    first_name: str
    last_name: str
    email: str
    is_verified: bool
    created_at: datetime

    class Config:
        from_attributes = True

# --- Utils ---
def hash_password(password: str):
    return pwd_context.hash(password)

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict, expires_delta: timedelta | None = None):
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def get_current_user(credentials: HTTPBearer = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    """
    Fonction pour décoder et vérifier le token JWT
    """
    credentials_exception = HTTPException(
        status_code=401,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: int = payload.get("user_id")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if user is None:
        raise credentials_exception
    if not user.is_verified:
        raise HTTPException(status_code=403, detail="Account not verified")
    
    return user

def send_verification_email(email: str, code: str):
    subject = "Vérification de votre compte Chatbot Darija"
    body = f"""
    Bonjour 👋,

    Merci de vous être inscrit à Chatbot Darija.
    Voici votre code de vérification : {code}

    Entrez ce code dans l'application pour activer votre compte.

    À bientôt !
    """

    msg = MIMEText(body, "plain", "utf-8")
    msg["Subject"] = subject
    msg["From"] = SMTP_FROM
    msg["To"] = email

    try:
        if SMTP_TLS:
            server = smtplib.SMTP(SMTP_HOST, SMTP_PORT)
            server.starttls()
        else:
            server = smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT)

        server.login(SMTP_USER, SMTP_PASS)
        server.sendmail(SMTP_FROM, email, msg.as_string())
        server.quit()
    except Exception as e:
        print("Erreur envoi email:", e)
        raise HTTPException(status_code=500, detail="Impossible d'envoyer l'email")

# --- Routes d'authentification ---

@router.post("/register")
def register_user(request: RegisterRequest, db: Session = Depends(get_db)):
    # Vérifier si l'email existe déjà 
    existing_user = db.query(models.User).filter(models.User.email == request.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email déjà utilisé")

    # Hasher le mot de passe
    hashed_pw = hash_password(request.password)

    # Générer code de vérification
    verification_code = str(random.randint(100000, 999999))

    # Créer l'utilisateur
    new_user = models.User(
        first_name=request.first_name,
        last_name=request.last_name,
        email=request.email,
        hashed_password=hashed_pw,
        is_verified=False,
        verification_code=verification_code
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Envoyer l'email de vérification
    send_verification_email(request.email, verification_code)

    return {"message": "Utilisateur créé avec succès. Vérifiez votre email pour activer le compte."}


@router.post("/verify")
def verify_user(request: VerifyRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == request.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur non trouvé")
    if user.verification_code != request.code:
        raise HTTPException(status_code=400, detail="Code de vérification incorrect")
    
    user.is_verified = True
    user.verification_code = None  # supprimer le code après vérification
    db.commit()
    return {"message": "Compte vérifié avec succès."}


@router.post("/login", response_model=TokenResponse)
def login_user(request: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == request.email).first()
    if not user or not verify_password(request.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")
    if not user.is_verified:
        raise HTTPException(status_code=403, detail="Compte non vérifié")
    
    token = create_access_token({"user_id": user.id})
    return {"access_token": token, "token_type": "bearer"}


@router.get("/me", response_model=UserResponse)
def get_current_user_info(current_user: models.User = Depends(get_current_user)):
    """
    Endpoint pour récupérer les informations de l'utilisateur connecté
    """
    return UserResponse(
        id=current_user.id,
        first_name=current_user.first_name,
        last_name=current_user.last_name,
        email=current_user.email,
        is_verified=current_user.is_verified,
        created_at=current_user.created_at
    )


@router.post("/logout")
def logout_user(current_user: models.User = Depends(get_current_user)):
    """
    Endpoint de déconnexion (côté serveur, on peut juste confirmer)
    Le vrai logout se fait côté client en supprimant le token
    """
    return {"message": "Déconnexion réussie"}


@router.post("/refresh")
def refresh_token(current_user: models.User = Depends(get_current_user)):
    """
    Endpoint pour renouveler le token d'accès
    """
    new_token = create_access_token({"user_id": current_user.id})
    return {"access_token": new_token, "token_type": "bearer"}