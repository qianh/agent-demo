from openai import OpenAI

from backend.app.config import get_settings


class ZhipuChatClient:
    def __init__(self, api_key: str, base_url: str):
        self.client = OpenAI(api_key=api_key, base_url=base_url)

    def create_chat_completion(self, *, messages: list[dict], model: str) -> str:
        response = self.client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=0.2,
        )
        content = response.choices[0].message.content
        if isinstance(content, list):
            return "".join(part.text for part in content if getattr(part, "text", None))
        return content or ""

    def create_embedding(self, *, text: str, model: str, dimensions: int = 512) -> list[float]:
        """调用 embedding-3 等模型生成文本向量"""
        response = self.client.embeddings.create(
            model=model,
            input=text,
            dimensions=dimensions,
        )
        return response.data[0].embedding


def build_zhipu_client() -> ZhipuChatClient:
    settings = get_settings()
    if not settings.bigmodel_api_key:
        raise ValueError("BIGMODEL_API_KEY is not configured")
    return ZhipuChatClient(
        api_key=settings.bigmodel_api_key,
        base_url=settings.bigmodel_base_url,
    )
