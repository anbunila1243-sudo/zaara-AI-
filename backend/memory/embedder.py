"""Multilingual text embedding wrapper using fastembed with lazy cached loading."""

from __future__ import annotations

from collections.abc import Callable
import logging
import threading
from typing import Any

import numpy as np

from config import EMBEDDING_FALLBACK_MODEL, EMBEDDING_MODEL

logger = logging.getLogger(__name__)

_DEFAULT_E5_SMALL_MODEL = "intfloat/multilingual-e5-small"
_DEFAULT_E5_SMALL_DIM = 384

_MODEL_CACHE: dict[str, Any] = {}
_CACHE_LOCK = threading.Lock()


def normalize_vector(vec: np.ndarray) -> np.ndarray:
    """Return an L2-normalized float32 vector (zero vector stays zero)."""
    arr = np.asarray(vec, dtype=np.float32).reshape(-1)
    norm = float(np.linalg.norm(arr))
    if norm == 0.0 or not np.isfinite(norm):
        return np.zeros_like(arr, dtype=np.float32)
    return (arr / norm).astype(np.float32, copy=False)


class Embedder:
    """Lazy, cached multilingual embedder backed by fastembed TextEmbedding."""

    def __init__(
        self,
        model_name: str = EMBEDDING_MODEL,
        fallback_model_name: str = EMBEDDING_FALLBACK_MODEL,
        *,
        embed_fn: Callable[[str], np.ndarray] | None = None,
    ) -> None:
        self.model_name = model_name
        # Kept in signature for caller compatibility with brain.py / config.py.
        self.fallback_model_name = fallback_model_name
        self._embed_fn = embed_fn
        self._model: Any = None
        self._load_lock = threading.Lock()

    def _ensure_loaded(self) -> Any:
        """Load and cache the fastembed TextEmbedding model once."""
        if self._model is not None:
            return self._model

        with self._load_lock:
            if self._model is not None:
                return self._model

            with _CACHE_LOCK:
                cached = _MODEL_CACHE.get(self.model_name)
                if cached is not None:
                    self._model = cached
                    return cached

                model = self._load_fastembed_model()
                _MODEL_CACHE[self.model_name] = model
                self._model = model
                return model

    def _load_fastembed_model(self) -> Any:
        """Verify model support in fastembed and initialize TextEmbedding."""
        from fastembed import TextEmbedding

        supported_models = {
            entry.get("model"): entry.get("dim")
            for entry in TextEmbedding.list_supported_models()
            if isinstance(entry, dict) and entry.get("model")
        }

        if self.model_name not in supported_models:
            if self.model_name == _DEFAULT_E5_SMALL_MODEL:
                from fastembed.common.model_description import ModelSource, PoolingType

                logger.info(
                    "Model '%s' not in default fastembed list; registering custom model (dim=%d).",
                    self.model_name,
                    _DEFAULT_E5_SMALL_DIM,
                )
                TextEmbedding.add_custom_model(
                    model=_DEFAULT_E5_SMALL_MODEL,
                    pooling=PoolingType.MEAN,
                    normalization=True,
                    sources=ModelSource(hf=_DEFAULT_E5_SMALL_MODEL),
                    dim=_DEFAULT_E5_SMALL_DIM,
                    model_file="onnx/model.onnx",
                )
            else:
                raise ValueError(
                    f"Model '{self.model_name}' is not in TextEmbedding.list_supported_models()."
                )
        else:
            logger.info(
                "Verified fastembed model '%s' (dim=%s)",
                self.model_name,
                supported_models[self.model_name],
            )

        logger.info("Loading fastembed TextEmbedding model '%s'", self.model_name)
        return TextEmbedding(model_name=self.model_name)

    def _format_text(self, text: str, *, role: str) -> str:
        """Apply E5 'query: ' / 'passage: ' prefixes for E5 models."""
        if "e5" in self.model_name.lower():
            prefix = "query: " if role == "query" else "passage: "
            return f"{prefix}{text}"
        return text

    def _encode_raw(self, text: str, *, role: str) -> np.ndarray:
        """Encode a single string and return an L2-normalized float32 vector."""
        cleaned = text.strip()
        if not cleaned:
            raise ValueError("Cannot embed empty text.")

        if self._embed_fn is not None:
            return normalize_vector(self._embed_fn(cleaned))

        model = self._ensure_loaded()
        formatted = self._format_text(cleaned, role=role)
        vectors = list(model.embed([formatted]))
        if not vectors:
            raise RuntimeError("fastembed returned no embedding vectors.")
        return normalize_vector(np.asarray(vectors[0], dtype=np.float32))

    def embed_document(self, text: str) -> np.ndarray:
        """Embed a memory fact/passage into an L2-normalized float32 vector."""
        return self._encode_raw(text, role="passage")

    def embed_query(self, text: str) -> np.ndarray:
        """Embed a search query into an L2-normalized float32 vector."""
        return self._encode_raw(text, role="query")

    def embed(self, text: str) -> np.ndarray:
        """Default embedding helper (passage mode)."""
        return self.embed_document(text)
