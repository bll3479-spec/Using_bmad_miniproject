# Using BMAD Miniproject

옵시디언(Obsidian)에서 작성한 글을 자동으로 블로그에 발행하고, 발행된 글을 근거로 답변하는 RAG 챗봇을 블로그에 내장한 미니프로젝트입니다.

설계 배경과 결정 사항은 [`docs/prd.md`](docs/prd.md), 시스템 구조는 [`docs/architecture.md`](docs/architecture.md)를 참고하세요.

## 구성

```
apps/blog/             Next.js 블로그 (content/posts의 마크다운을 렌더링, 챗봇 위젯 포함)
apps/rag-backend/      FastAPI 기반 RAG 챗봇 백엔드 (sentence-transformers + Chroma + Claude API)
automation/
  sync-obsidian/       옵시디언 노트를 블로그 글 형식으로 변환하는 스크립트
  vault-workflow-template/  옵시디언 vault 저장소에 설치할 GitHub Actions 워크플로 템플릿
```

## 1. 블로그 실행

```bash
cd apps/blog
npm install
cp .env.example .env.local   # NEXT_PUBLIC_RAG_API_URL 설정
npm run dev
```

새 글을 추가하려면 `apps/blog/content/posts/`에 frontmatter(`title`, `date`, `slug`)가 있는 `.md` 파일을 추가하면 됩니다. 실제 운영에서는 이 폴더가 옵시디언 자동화 파이프라인에 의해 채워집니다.

배포: 이 저장소를 Vercel에 연결하면 `apps/blog`를 루트 디렉터리로 지정해 자동 배포할 수 있습니다.

## 2. RAG 백엔드 실행

```bash
cd apps/rag-backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # ANTHROPIC_API_KEY 등 설정
uvicorn app.main:app --reload --port 8000
```

- `POST /chat` — `{"question": "..."}`을 보내면 색인된 글을 근거로 답변과 출처를 반환합니다.
- `POST /reindex` — `apps/blog/content/posts`를 다시 읽어 임베딩 인덱스를 갱신합니다(블로그에 새 글이 올라온 뒤 호출).

처음 실행 시 `sentence-transformers` 임베딩 모델(`all-MiniLM-L6-v2`)을 Hugging Face에서 내려받으므로 인터넷 연결이 필요합니다.

배포: Render, Railway, Fly.io 등 컨테이너 호스팅 무료 티어에 `Dockerfile`로 배포할 수 있습니다. Chroma 인덱스를 유지하려면 퍼시스턴트 디스크가 필요합니다.

## 3. 옵시디언 → 블로그 자동 발행 설정

1. 옵시디언에 [Obsidian Git](https://github.com/denolehov/obsidian-git) 플러그인을 설치하고, vault를 별도의 GitHub 저장소로 푸시하도록 설정합니다.
2. vault 저장소에 `automation/vault-workflow-template/.github/workflows/publish.yml`을 복사해 넣고, 아래를 본인 값으로 채웁니다.
   - `<YOUR_GITHUB_USERNAME>/<BLOG_REPO_NAME>` → 이 블로그 저장소 경로
3. vault 저장소의 Settings → Secrets에 다음을 등록합니다.
   - `BLOG_REPO_PUSH_TOKEN` — 이 블로그 저장소에 push 권한이 있는 GitHub Personal Access Token
   - `RAG_REINDEX_URL` (선택) — 배포된 rag-backend 주소
   - `RAG_REINDEX_WEBHOOK_SECRET` (선택) — `/reindex` 호출 인증용
4. 옵시디언 vault 안에 `발행함/` 폴더를 만들고, 발행하고 싶은 노트를 그 폴더로 옮긴 뒤 커밋되면 자동으로 블로그에 반영됩니다.

`automation/sync-obsidian/sample-vault/발행함/`에 예시 노트와 변환 결과를 직접 확인해볼 수 있습니다.

```bash
cd automation/sync-obsidian
npm install
npm run convert -- "sample-vault/발행함" "/tmp/output"
```

## 4. 비밀(secret) 관리 요약

| 이름 | 위치 | 용도 |
|---|---|---|
| `ANTHROPIC_API_KEY` | rag-backend 환경변수 | 챗봇 답변 생성 |
| `BLOG_REPO_PUSH_TOKEN` | vault 저장소 Actions secret | 변환된 글을 블로그 저장소에 push |
| `RAG_REINDEX_WEBHOOK_SECRET` | 블로그/rag-backend 양쪽 | `/reindex` 호출 인증 |

API 키나 토큰을 코드에 직접 적지 말고 항상 `.env`(gitignore됨) 또는 호스팅/Actions의 secret 설정을 사용하세요.
