"""SQLite storage package for Jarvis dashboard settings, todos, and events."""

from storage.db import connect_db, ensure_tables, init_db
from storage.events import create_event, delete_event, list_events
from storage.settings import get_settings, set_setting
from storage.todos import create_todo, delete_todo, list_todos, update_todo

__all__ = [
    "connect_db",
    "create_event",
    "create_todo",
    "delete_event",
    "delete_todo",
    "ensure_tables",
    "get_settings",
    "init_db",
    "list_events",
    "list_todos",
    "set_setting",
    "update_todo",
]
