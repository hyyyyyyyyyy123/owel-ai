"""DeepSeek(OpenAI 兼容)封装: 结构化输出 + 校验 + 一次修复重试 + embedding"""
import json
import logging
from openai import OpenAI
from pydantic import BaseModel, ValidationError, field_validator
from .config import settings
from .prompts import REPAIR_PROMPT

log = logging.getLogger("llm")

llm = OpenAI(base_url=settings.llm_base_url, api_key=settings.llm_api_key)
embedder = OpenAI(base_url=settings.embed_base_url, api_key=settings.embed_api_key)

CATEGORIES = {"模型", "基础设施", "云", "芯片", "应用", "政策"}

class EnrichResult(BaseModel):
    title_zh: str
    category: str
    score: float
    score_reason: str = ""
    summary: str
    impact: str = ""
    highlights: list[str] = []
    entities: dict = {}

    @field_validator("category")
    @classmethod
    def cat_ok(cls, v):
        if v not in CATEGORIES:
            raise ValueError(f"category 必须是 {CATEGORIES} 之一")
        return v

    @field_validator("score")
    @classmethod
    def score_ok(cls, v):
        if not 1 <= v <= 10:
            raise ValueError("score 必须在 1-10")
        return v

    @field_validator("impact")
    @classmethod
    def impact_ok(cls, v):
        if not v or not v.strip():
            return "暂无需动作。"
        return v

class ClusterTitleResult(BaseModel):
    title: str
    bullets: list[dict]

def _strip_fence(text: str) -> str:
    return text.replace("```json", "").replace("```", "").strip()

def chat_json(messages: list[dict], schema: type[BaseModel]) -> BaseModel | None:
    """调用 LLM 并按 schema 校验; 失败时带错误信息重试一次; 仍失败返回 None(调用方标记 failed)。"""
    msgs = list(messages)
    raw = ""
    for attempt in range(2):
        try:
            resp = llm.chat.completions.create(
                model=settings.llm_model, messages=msgs,
                temperature=0.2, max_tokens=2000,
                response_format={"type": "json_object"},
            )
            raw = _strip_fence(resp.choices[0].message.content or "")
            return schema.model_validate(json.loads(raw))
        except (json.JSONDecodeError, ValidationError) as e:
            log.warning("LLM JSON 校验失败(第%d次): %s", attempt + 1, e)
            msgs = msgs + [{"role": "assistant", "content": raw},
                           {"role": "user", "content": REPAIR_PROMPT.format(error=str(e)[:500])}]
        except Exception as e:
            log.error("LLM 调用异常: %s", e)
            return None
    return None

def embed(text: str) -> list[float] | None:
    try:
        resp = embedder.embeddings.create(model=settings.embed_model, input=text[:4000])
        return resp.data[0].embedding
    except Exception as e:
        log.error("embedding 失败: %s", e)
        return None
