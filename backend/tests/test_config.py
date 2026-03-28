from pathlib import Path

from backend.app.config import Settings


def test_settings_load_zhipu_and_database_values(tmp_path: Path):
    env_file = tmp_path / ".env"
    env_file.write_text(
        "\n".join(
            [
                "BIGMODEL_API_KEY=test-key",
                "BIGMODEL_BASE_URL=https://open.bigmodel.cn/api/coding/paas/v4/",
                "BIGMODEL_MODEL=glm-4.7",
                f"DATABASE_URL=sqlite:///{tmp_path / 'biology.db'}",
                f"UPLOAD_ROOT={tmp_path / 'uploads'}",
            ]
        ),
        encoding="utf-8",
    )

    settings = Settings(_env_file=env_file)

    assert settings.bigmodel_api_key == "test-key"
    assert settings.bigmodel_base_url == "https://open.bigmodel.cn/api/coding/paas/v4/"
    assert settings.bigmodel_model == "glm-4.7"
    assert settings.database_url.endswith("biology.db")
    assert settings.upload_root.endswith("uploads")
