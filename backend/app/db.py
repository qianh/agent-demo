from pathlib import Path

from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import Session, sessionmaker

from backend.app.config import get_settings
from backend.app.models import Base
from backend.app.seed import seed_default_classroom


SCHEMA_VERSION = 2


def _connect_args(database_url: str) -> dict[str, bool]:
    if database_url.startswith("sqlite"):
        return {"check_same_thread": False}
    return {}


def _ensure_sqlite_parent(database_url: str) -> None:
    if database_url.startswith("sqlite:///./"):
        Path(database_url.removeprefix("sqlite:///./")).parent.mkdir(parents=True, exist_ok=True)


def create_session_factory(database_url: str) -> sessionmaker[Session]:
    _ensure_sqlite_parent(database_url)
    engine = create_engine(database_url, connect_args=_connect_args(database_url))
    return sessionmaker(bind=engine, autoflush=False, autocommit=False)


def _schema_matches(engine) -> bool:
    inspector = inspect(engine)
    table_names = set(inspector.get_table_names())
    expected_table_names = set(Base.metadata.tables)

    if not table_names:
        return True

    if table_names != expected_table_names:
        return False

    if engine.dialect.name != "sqlite":
        return True

    with engine.connect() as connection:
        current_version = connection.exec_driver_sql("PRAGMA user_version").scalar() or 0
    return current_version == SCHEMA_VERSION


def init_database(database_url: str) -> None:
    settings = get_settings()
    _ensure_sqlite_parent(database_url)

    engine = create_engine(database_url, connect_args=_connect_args(database_url))
    if not _schema_matches(engine):
        Base.metadata.drop_all(engine)

    Base.metadata.create_all(engine)

    if engine.dialect.name == "sqlite":
        with engine.begin() as connection:
            connection.exec_driver_sql(f"PRAGMA user_version={SCHEMA_VERSION}")

    session_factory = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    with session_factory() as session:
        seed_default_classroom(session, classroom_name=settings.default_classroom_name)


def reset_database(database_url: str) -> None:
    settings = get_settings()
    engine = create_engine(database_url, connect_args=_connect_args(database_url))
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    if engine.dialect.name == "sqlite":
        with engine.begin() as connection:
            connection.exec_driver_sql(f"PRAGMA user_version={SCHEMA_VERSION}")

    session_factory = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    with session_factory() as session:
        seed_default_classroom(session, classroom_name=settings.default_classroom_name)
