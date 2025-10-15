import sqlite3

# Chemin vers ta base de données
conn = sqlite3.connect(r"C:\Users\hp\Desktop\chatbot_darija\chatbot_darija_backend\chatbot_darija.db")
cursor = conn.cursor()

# Supprimer la table users si elle existe
cursor.execute("DROP TABLE IF EXISTS users;")

# Recréer la table users
cursor.execute("""
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    hashed_password TEXT NOT NULL,
    is_verified BOOLEAN DEFAULT 0,
    verification_code TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
""")

conn.commit()
conn.close()
print("Table 'users' recréée avec succès !")
