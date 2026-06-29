import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { marked } from "marked";

const POSTS_DIR = path.join(process.cwd(), "content", "posts");

export interface PostMeta {
  slug: string;
  title: string;
  date: string;
}

export interface Post extends PostMeta {
  html: string;
}

function readPostFile(filename: string) {
  const fullPath = path.join(POSTS_DIR, filename);
  const raw = fs.readFileSync(fullPath, "utf8");
  return matter(raw);
}

export function getAllPosts(): PostMeta[] {
  if (!fs.existsSync(POSTS_DIR)) return [];
  return fs
    .readdirSync(POSTS_DIR)
    .filter((name) => name.endsWith(".md"))
    .map((filename) => {
      const { data } = readPostFile(filename);
      const slug = (data.slug as string) ?? filename.replace(/\.md$/, "");
      return {
        slug,
        title: (data.title as string) ?? slug,
        date: (data.date as string) ?? "",
      };
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getPostBySlug(slug: string): Post | null {
  if (!fs.existsSync(POSTS_DIR)) return null;
  const filename = fs
    .readdirSync(POSTS_DIR)
    .find((name) => name.endsWith(".md") && name.replace(/\.md$/, "") === slug);
  if (!filename) return null;

  const { data, content } = readPostFile(filename);
  return {
    slug,
    title: (data.title as string) ?? slug,
    date: (data.date as string) ?? "",
    html: marked.parse(content) as string,
  };
}
