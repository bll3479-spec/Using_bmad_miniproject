# 아키텍처: 옵시디언 연동 블로그 + RAG 챗봇

## 1. 전체 구성도

```
[옵시디언 Vault]                (사용자 PC, 별도 Git 저장소)
   ├─ 발행함/내글.md     -- Obsidian Git 플러그인이 자동 commit/push
   └─ (그 외 노트는 비공개 유지)
        │  git push
        ▼
[Vault GitHub 저장소]
        │  push 이벤트 → GitHub Actions (publish.yml)
        ▼
[automation/sync-obsidian]  -- 발행함/*.md 파싱 → frontmatter 부여 → 변환
        │  git commit & push (PAT 사용)
        ▼
[이 저장소: apps/blog/content/posts/*.md]
        │  push → 자동 빌드
        ▼
[Vercel/GitHub Pages에 배포된 Next.js 블로그] ←─────────┐
        │  방문자가 챗봇 위젯 사용                         │
        ▼                                               │
[apps/rag-backend (FastAPI)] --- 글 본문 임베딩/검색 ------┘
   ├─ ingest: content/posts/*.md → sentence-transformers 임베딩 → Chroma
   └─ /chat: 질문 임베딩 → Chroma 유사도 검색 → Claude API로 답변 생성
```

## 2. 컴포넌트

### 2.1 apps/blog (Next.js, TypeScript)
- 정적 사이트(SSG). `content/posts/*.md`를 빌드 시 읽어 목록/상세 페이지 생성.
- `components/ChatWidget.tsx`: 플로팅 챗봇 위젯. `NEXT_PUBLIC_RAG_API_URL`로 백엔드 호출.
- 배포: Vercel(권장, 무료 티어) 또는 GitHub Pages.

### 2.2 apps/rag-backend (Python, FastAPI)
- `ingest.py`: 글 본문을 청크 단위로 분할 → `sentence-transformers`(all-MiniLM-L6-v2, 무료/로컬)로 임베딩 → Chroma(로컬 퍼시스턴트 디렉터리)에 저장.
- `main.py`:
  - `POST /chat` — 질문 임베딩 후 Chroma 유사도 검색 → 상위 N개 청크를 컨텍스트로 Anthropic Claude API 호출 → 답변 + 출처(글 제목/링크) 반환.
  - `POST /reindex` — 블로그 콘텐츠 변경 시 재인덱싱 트리거(웹훅 또는 GitHub Actions에서 호출).
- 배포: Render/Railway 등 무료 티어 컨테이너 호스팅(상태 보존을 위해 디스크 필요).

### 2.3 automation/sync-obsidian (Node, TypeScript)
- `convert.ts`: 옵시디언 노트(위키링크 `[[..]]`, 콜아웃 등 일부 문법)를 표준 마크다운으로 정리하고 frontmatter(title, date, slug) 부여.
- `publish.yml` (GitHub Actions 워크플로 템플릿, **Vault 저장소**에 설치): `발행함/` 변경 감지 → `convert.ts` 실행 → 결과를 이 블로그 저장소에 커밋/푸시.

## 3. 데이터 흐름 (발행 1건 기준)

1. 사용자가 옵시디언에서 노트를 `발행함/`으로 이동.
2. Obsidian Git 플러그인이 자동으로 commit & push.
3. Vault 저장소의 GitHub Actions가 트리거되어 `발행함/` 내 변경된 파일을 찾는다.
4. `convert.ts`가 각 파일을 변환하고, 블로그 저장소의 `content/posts/`에 커밋.
5. 블로그 저장소 push → Vercel이 자동 재배포.
6. 블로그 저장소의 후속 워크플로(또는 Vercel 배포 완료 웹훅)가 `rag-backend`의 `/reindex`를 호출 → 새 글이 검색 인덱스에 반영.

## 4. 비밀(secret) 관리

| 이름 | 위치 | 용도 |
|---|---|---|
| `ANTHROPIC_API_KEY` | rag-backend 호스팅 환경변수 | 챗봇 답변 생성 |
| `BLOG_REPO_PUSH_TOKEN` | Vault 저장소 Actions secret (GitHub PAT) | 변환된 글을 블로그 저장소에 push |
| `RAG_REINDEX_WEBHOOK_SECRET` | 블로그 repo / rag-backend 양쪽 | reindex 호출 인증 |

## 5. 기술 스택 선택 이유

- **Next.js + Vercel**: 정적 블로그 + 무료 배포 + 커스텀 컴포넌트(위젯) 자유도.
- **FastAPI + Python**: 임베딩/RAG 생태계(sentence-transformers, Chroma)가 Python 중심.
- **Chroma**: 별도 서버 불필요, 로컬 디스크 기반 벡터 저장소로 미니프로젝트 규모에 적합.
- **Claude API**: 답변 생성 품질과 비용 균형. 임베딩은 비용 없는 로컬 모델로 대체해 운영비 최소화.

## 6. 향후 확장 여지 (지금 범위 아님)

- 재인덱싱을 push마다 전체 재계산이 아닌 증분(diff) 처리로 최적화.
- 챗봇 대화 로그 수집/분석.
