from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = "sqlite:///./data/biology_demo.db"
    upload_root: str = "./data/uploads"
    default_classroom_name: str = "默认班级"
    bigmodel_api_key: str | None = None
    bigmodel_base_url: str = "https://open.bigmodel.cn/api/coding/paas/v4/"
    bigmodel_model: str = "glm-5"
    # 视觉模型：用于理解图片/PDF 内容，提取知识点文本
    bigmodel_vision_model: str = "glm-4.6v"
    # Embedding 模型：用于 RAG 向量化检索
    bigmodel_embedding_model: str = "embedding-3"
    # Embedding 维度（embedding-3 支持 64-2048，越小越快）
    bigmodel_embedding_dimensions: int = 512


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


def reset_settings_cache() -> None:
    get_settings.cache_clear()
