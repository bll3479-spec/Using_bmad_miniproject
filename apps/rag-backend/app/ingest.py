import os
from functools import lru_cache

import chromadb
import frontmatter
from sentence_transformers import SentenceTransformer

from app.config import settings

COLLECTION_NAME = "posts"


@lru_cache
def get_embedder() -> SentenceTransformer:
    return SentenceTransformer(settings.embedding_model)


@lru_cache
def get_chroma_client():
    return chromadb.PersistentClient(path=settings.chroma_dir)


def get_collection():
    client = get_chroma_client()
    return client.get_or_create_collection(COLLECTION_NAME)


def chunk_text(text: str, chunk_size: int = 800, overlap: int = 100) -> list[str]:
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end])
        start = end - overlap
    return [c.strip() for c in chunks if c.strip()]


def load_posts(content_dir: str) -> list[dict]:
    if not os.path.isdir(content_dir):
        return []
    posts = []
    for filename in os.listdir(content_dir):
        if not filename.endswith(".md"):
            continue
        path = os.path.join(content_dir, filename)
        post = frontmatter.load(path)
        slug = post.get("slug") or filename.removesuffix(".md")
        title = post.get("title") or slug
        posts.append({"slug": slug, "title": title, "content": post.content})
    return posts


def build_index(content_dir: str | None = None) -> int:
    """전체 글을 다시 읽어 임베딩하고 Chroma 컬렉션을 재구성한다. 반환값은 색인된 청크 수."""
    content_dir = content_dir or settings.blog_content_dir
    posts = load_posts(content_dir)

    client = get_chroma_client()
    try:
        client.delete_collection(COLLECTION_NAME)
    except ValueError:
        pass  # 컬렉션이 아직 없는 첫 색인인 경우
    collection = client.get_or_create_collection(COLLECTION_NAME)

    if not posts:
        return 0

    embedder = get_embedder()
    ids, documents, metadatas = [], [], []
    for post in posts:
        for i, chunk in enumerate(chunk_text(post["content"])):
            ids.append(f"{post['slug']}-{i}")
            documents.append(chunk)
            metadatas.append({"slug": post["slug"], "title": post["title"]})

    if not documents:
        return 0

    embeddings = embedder.encode(documents).tolist()
    collection.add(ids=ids, documents=documents, metadatas=metadatas, embeddings=embeddings)
    return len(documents)


def query_index(question: str, top_k: int = 4) -> list[dict]:
    collection = get_collection()
    if collection.count() == 0:
        return []
    embedder = get_embedder()
    query_embedding = embedder.encode([question]).tolist()
    results = collection.query(query_embeddings=query_embedding, n_results=top_k)

    matches = []
    for doc, meta in zip(results["documents"][0], results["metadatas"][0]):
        matches.append({"text": doc, "title": meta["title"], "slug": meta["slug"]})
    return matches
