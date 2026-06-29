from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    anthropic_api_key: str = ""
    claude_model: str = "claude-haiku-4-5"
    embedding_model: str = "all-MiniLM-L6-v2"
    blog_content_dir: str = "../blog/content/posts"
    chroma_dir: str = "./.chroma"
    reindex_webhook_secret: str = ""

    class Config:
        env_file = ".env"


settings = Settings()
