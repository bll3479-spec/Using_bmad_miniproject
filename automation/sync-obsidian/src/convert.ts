import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

/** 옵시디언 전용 문법(위키링크, 콜아웃 마커)을 표준 마크다운에 가깝게 정리한다. */
function stripObsidianSyntax(content: string): string {
  return content
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/^>\s*\[!\w+\]\s?/gm, "> ");
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function convertNote(filePath: string): { filename: string; content: string } {
  const raw = fs.readFileSync(filePath, "utf8");
  const parsed = matter(raw);
  const baseName = path.basename(filePath, ".md");

  const title = (parsed.data.title as string) ?? baseName;
  const date = (parsed.data.date as string) ?? todayISO();
  const slug = (parsed.data.slug as string) ?? slugify(baseName);
  const body = stripObsidianSyntax(parsed.content);

  const frontmatter = `---\ntitle: "${title.replace(/"/g, '\\"')}"\ndate: "${date}"\nslug: "${slug}"\n---\n\n`;

  return { filename: `${slug}.md`, content: frontmatter + body.trim() + "\n" };
}

function main() {
  const sourceDir = process.argv[2] ?? "발행함";
  const outputDir = process.argv[3] ?? "../../apps/blog/content/posts";

  if (!fs.existsSync(sourceDir)) {
    console.error(`소스 폴더를 찾을 수 없습니다: ${sourceDir}`);
    process.exit(1);
  }
  fs.mkdirSync(outputDir, { recursive: true });

  const files = fs.readdirSync(sourceDir).filter((f) => f.endsWith(".md"));
  if (files.length === 0) {
    console.log("변환할 노트가 없습니다.");
    return;
  }

  for (const file of files) {
    const { filename, content } = convertNote(path.join(sourceDir, file));
    fs.writeFileSync(path.join(outputDir, filename), content, "utf8");
    console.log(`변환 완료: ${file} -> ${filename}`);
  }
}

main();
