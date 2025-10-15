import sqlite3

# Chemin vers ta base
db_path = "chatbot_darija.db"

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

# Lister toutes les tables
cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables = cursor.fetchall()
print("Tables existantes :", tables)

# Pour chaque table, lister les colonnes
for table_name, in tables:
    cursor.execute(f"PRAGMA table_info({table_name});")
    columns = cursor.fetchall()
    print(f"\nStructure de la table {table_name}:")
    for col in columns:
        print(col)

conn.close()
