import sqlite3

from tools.memory_tool import recall_memory, remember

print("Remember:", remember("Name: Anbu"))
print("Recall:", recall_memory("en peru enna"))

conn = sqlite3.connect("jarvis.db")
print("Rows:", conn.execute("select id, text from memories").fetchall())