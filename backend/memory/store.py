"""SQLite-backed semantic memory store using cosine similarity over normalized vectors."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
import logging
from pathlib import Path
import re
import sqlite3

import numpy as np

from config import DB_PATH, MEMORY_MIN_SCORE, MEMORY_TOP_K
from memory.embedder import Embedder, normalize_vector

logger = logging.getLogger(__name__)

_SECRET_PATTERN = re.compile(
    r"\b(?:groq_api_key|password|passcode|api[_ ]?key|secret[_ ]?key|access[_ ]?token|auth[_ ]?token|token)\b"
    r"|\b(?:gsk_[A-Za-z0-9_-]{3,}|sk-[A-Za-z0-9_-]{8,}|gh[po]_[A-Za-z0-9]{8,}|AIza[A-Za-z0-9_-]{8,})\b"
    r"|(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)",
    re.IGNORECASE,
)


def _contains_secret(text: str) -> bool:
    """Return True if text appears to contain an API key, token, password, or card."""
    return _SECRET_PATTERN.search(text) is not None


@dataclass(frozen=True, slots=True)
class MemoryMatch:
    """A recalled memory with its similarity score and timestamp."""

    id: int
    text: str
    score: float
    created_at: str


class MemoryStore:
    """Stores user memories and their normalized embeddings in SQLite."""

    def __init__(
        self,
        db_path: Path = DB_PATH,
        *,
        embedder: Embedder | None = None,
        top_k: int = MEMORY_TOP_K,
        min_score: float = MEMORY_MIN_SCORE,
    ) -> None:
        self.db_path = Path(db_path)
        self.embedder = embedder or Embedder()
        self.top_k = max(1, int(top_k))
        self.min_score = float(min_score)

    def _connect(self) -> sqlite3.Connection:
        """Open SQLite connection and ensure the memories table exists."""
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(self.db_path)
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS memories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                text TEXT NOT NULL,
                vec BLOB NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()
        return conn

    def remember(self, fact: str) -> int:
        """Embed and persist a memory fact, returning its row ID."""
        cleaned = fact.strip()
        if not cleaned:
            raise ValueError("Memory fact cannot be empty.")
        if _contains_secret(cleaned):
            logger.warning("Refused to store sensitive secret in memory.")
            raise ValueError("Refused to store sensitive secret or credential.")

        normalized = cleaned.lower()
        with self._connect() as conn:
            rows = conn.execute("SELECT id, text FROM memories").fetchall()
            for existing_id, existing_text in rows:
                if str(existing_text).strip().lower() == normalized:
                    logger.info("Duplicate memory skipped (id=%d)", int(existing_id))
                    return int(existing_id)

        vec = normalize_vector(self.embedder.embed_document(cleaned))
        vec_blob = vec.astype(np.float32, copy=False).tobytes()
        created_at = datetime.now().isoformat(timespec="seconds")

        with self._connect() as conn:
            cursor = conn.execute(
                "INSERT INTO memories (text, vec, created_at) VALUES (?, ?, ?)",
                (cleaned, vec_blob, created_at),
            )
            memory_id = int(cursor.lastrowid)
            conn.commit()

        logger.info("Stored memory #%d (%d chars)", memory_id, len(cleaned))
        return memory_id

    def recall(
        self,
        query: str,
        *,
        top_k: int | None = None,
        min_score: float | None = None,
    ) -> list[MemoryMatch]:
        """Return up to top_k memories whose cosine similarity meets min_score."""
        cleaned = query.strip()
        if not cleaned:
            return []

        limit = self.top_k if top_k is None else max(1, int(top_k))
        threshold = self.min_score if min_score is None else float(min_score)

        with self._connect() as conn:
            rows = conn.execute(
                "SELECT id, text, vec, created_at FROM memories"
            ).fetchall()

        if not rows:
            return []

        query_vec = normalize_vector(self.embedder.embed_query(cleaned))
        matches: list[MemoryMatch] = []

        for mem_id, text, vec_blob, created_at in rows:
            stored_vec = np.frombuffer(vec_blob, dtype=np.float32)
            if stored_vec.shape != query_vec.shape:
                logger.warning(
                    "Skipping memory #%s due to vector shape mismatch (%s != %s)",
                    mem_id,
                    stored_vec.shape,
                    query_vec.shape,
                )
                continue
            score = float(np.dot(query_vec, stored_vec))
            if score >= threshold:
                matches.append(
                    MemoryMatch(
                        id=int(mem_id),
                        text=str(text),
                        score=score,
                        created_at=str(created_at),
                    )
                )

        matches.sort(key=lambda item: item.score, reverse=True)
        selected = matches[:limit]
        logger.debug(
            "Recalled %d/%d memories above threshold %.2f",
            len(selected),
            len(rows),
            threshold,
        )
        return selected

    def recall_texts(
        self,
        query: str,
        *,
        top_k: int | None = None,
        min_score: float | None = None,
    ) -> list[str]:
        """Return only the text strings of top matching memories."""
        return [
            match.text
            for match in self.recall(query, top_k=top_k, min_score=min_score)
        ]

    def count(self) -> int:
        """Return total number of stored memories."""
        with self._connect() as conn:
            row = conn.execute("SELECT COUNT(*) FROM memories").fetchone()
        return int(row[0]) if row else 0
