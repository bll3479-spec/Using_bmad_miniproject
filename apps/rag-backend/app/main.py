from anthropic import Anthropic
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.config import settings
from app.ingest import build_index, query_index

app = FastAPI(title="Obsidian Blog RAG Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    question: str


class Source(BaseModel):
    title: str
    slug: str


class ChatResponse(BaseModel):
    answer: str
    sources: list[Source]


SYSTEM_PROMPT = (
    "당신은 블로그 방문자의 질문에 답하는 도우미입니다. "
    "아래에 제공되는 '참고 자료'에 있는 내용만 근거로 한국어로 답하세요. "
    "참고 자료에 답이 없으면 모른다고 말하세요."
)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest):
    if not settings.anthropic_api_key:
        raise HTTPException(500, "ANTHROPIC_API_KEY가 설정되지 않았습니다.")

    matches = query_index(req.question)
    if not matches:
        return ChatResponse(
            answer="아직 색인된 글이 없어요. 글이 발행되면 답변할 수 있어요.",
            sources=[],
        )

    context = "\n\n---\n\n".join(m["text"] for m in matches)
    client = Anthropic(api_key=settings.anthropic_api_key)
    response = client.messages.create(
        model=settings.claude_model,
        max_tokens=1024,
        system=SYSTEM_PROMPT,
        messages=[
            {
                "role": "user",
                "content": f"참고 자료:\n{context}\n\n질문: {req.question}",
            }
        ],
    )
    answer = response.content[0].text

    seen = set()
    sources = []
    for m in matches:
        if m["slug"] in seen:
            continue
        seen.add(m["slug"])
        sources.append(Source(title=m["title"], slug=m["slug"]))

    return ChatResponse(answer=answer, sources=sources)


@app.post("/reindex")
def reindex(x_webhook_secret: str = Header(default="")):
    if settings.reindex_webhook_secret and x_webhook_secret != settings.reindex_webhook_secret:
        raise HTTPException(401, "invalid webhook secret")
    chunk_count = build_index()
    return {"status": "ok", "chunks": chunk_count}
