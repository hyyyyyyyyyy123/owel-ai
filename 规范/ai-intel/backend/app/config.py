from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    database_url: str
    llm_base_url: str = "https://api.deepseek.com"
    llm_api_key: str = ""
    llm_model: str = "deepseek-chat"
    embed_base_url: str = ""
    embed_api_key: str = ""
    embed_model: str = "BAAI/bge-m3"
    smtp_host: str = ""
    smtp_user: str = ""
    smtp_pass: str = ""

    class Config:
        env_file = ".env"

settings = Settings()
