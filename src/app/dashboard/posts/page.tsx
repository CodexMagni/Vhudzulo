import { AppealForm } from "@/components/community-forms";
import Link from "@/components/link";
import { ButtonLink } from "@/components/ui/button";
import { formatDate, label } from "@/lib/format";
import { requireActor } from "@/server/auth/session";
import { listOwnPosts, type OwnPost } from "@/server/services/reports";

export const metadata = { title: "My posts" };

const DECISION: Partial<Record<string, string>> = { WARN: "A moderator warned you", HIDE: "A moderator hid this post", REMOVE: "A moderator removed this post", LOCK: "A moderator locked this discussion", RESTORE: "Your appeal succeeded", NO_ACTION: "Your appeal was not successful" };

const state = (p: OwnPost) => (p.status !== "VISIBLE" ? label(p.status) : p.locked ? "Locked" : p.href ? "Public" : "Not public");

export default async function PostsPage() {
  const posts = await listOwnPosts(await requireActor("/dashboard/posts"));
  return (
    <>
      <h1 className="mb-5 text-3xl">My posts</h1>
      {posts.length === 0 ? (
        <div className="panel text-center"><p className="text-lg font-medium">You have not posted anything yet.</p><p className="mt-1 text-mute">Your reviews, discussions and comments appear here.</p><ButtonLink href="/areas" className="mt-5">See neighbourhoods</ButtonLink></div>
      ) : (
        <ul className="max-w-3xl space-y-4">
          {posts.map((p) => (
            <li key={p.id} className="panel">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-mute">{label(p.type)} about {p.href ? <Link className="underline" href={p.href}>{p.about}</Link> : p.about}, {formatDate(p.createdAt)}</p>
                <span className="rounded-full bg-mist px-3 py-1 text-sm">{state(p)}</span>
              </div>
              <p className="mt-2 line-clamp-6 whitespace-pre-line break-words leading-7">{p.text}</p>
              {p.decision && (
                <div className="mt-4 border-t border-mist pt-4">
                  <p className="font-medium">{DECISION[p.decision.action]}, {formatDate(p.decision.createdAt)}</p>
                  <p className="whitespace-pre-line break-words text-sm leading-6">{p.decision.reason}</p>
                  {p.decision.mayAppeal ? <AppealForm actionId={p.decision.id} /> : p.decision.appealed && !["RESTORE", "NO_ACTION"].includes(p.decision.action) && <p className="mt-2 text-sm text-mute">Your appeal is waiting for a different moderator.</p>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
