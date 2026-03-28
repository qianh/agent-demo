from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = "sqlite:///./data/biology_demo.db"
    upload_root: str = "./data/uploads"
    default_classroom_name: str = "默认班级"
    bigmodel_api_key: str | None = None
    bigmodel_base_url: str = "https://open.bigmodel.cn/api/coding/paas/v4/"
    bigmodel_model: str = "glm-4.7"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


def reset_settings_cache() -> None:
    get_settings.cache_clear()
