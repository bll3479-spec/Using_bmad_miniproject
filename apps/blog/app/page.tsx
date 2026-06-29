import Link from "next/link";
import { getAllPosts } from "@/lib/posts";

export default function HomePage() {
  const posts = getAllPosts();

  return (
    <div>
      <h1>My Obsidian Blog</h1>
      {posts.length === 0 && <p>아직 발행된 글이 없습니다.</p>}
      <ul style={{ listStyle: "none", padding: 0 }}>
        {posts.map((post) => (
          <li key={post.slug} className="post-list-item">
            <Link href={`/posts/${post.slug}`}>
              <h2>{post.title}</h2>
            </Link>
            <div className="post-date">{post.date}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
