import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { CommentForm, PostActions } from "@/components/community-forms";
import { Header } from "@/components/header";
import Link from "@/components/link";
import { Thread } from "@/components/thread";
import { Notice } from "@/components/ui/field";
import { formatDate } from "@/lib/format";
import { getActor } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { getDiscussion } from "@/server/services/community";

const load = cache(async (slug: string, id: string) => {
  if (!z.uuid().safeParse(id).success) notFound();
  return getDiscussion(await getActor(), slug, id).catch((error) => {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  });
});
type Props = PageProps<"/areas/[slug]/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, id } = await params;
  return { title: (await load(slug, id)).title };
}

export default async function DiscussionPage({ params }: Props) {
  const { slug, id } = await params;
  const [actor, d] = await Promise.all([getActor(), load(slug, id)]);
  const signedIn = actor !== null;
  return (
    <>
      <Header actor={actor} />
      <main id="main" className="mx-auto max-w-3xl space-y-5 px-5 py-4">
        <article className="space-y-4">
          <div>
            <Link href={`/areas/${d.area.slug}`} className="text-sm font-medium underline">{d.area.name}</Link>
            <h1 className="mt-2 break-words text-3xl">{d.title}</h1>
            <p className="mt-1 text-sm text-mute">{d.author}, {formatDate(d.createdAt)}</p>
          </div>
          <p className="panel whitespace-pre-line break-words leading-7">{d.text}</p>
          <div className="flex flex-wrap items-center gap-3">
            <PostActions type="discussion" id={d.id} name={d.author} helpful={d.helpful} voted={d.voted} isMine={d.isMine} signedIn={signedIn} />
            {signedIn && !d.locked && <CommentForm on="discussion" id={d.id} name={d.author} />}
          </div>
        </article>
        {d.locked && <Notice>A moderator has locked this discussion, so it takes no new comments.</Notice>}
        <section className="panel space-y-4">
          <h2 className="text-xl">Comments</h2>
          {d.comments.length ? <Thread on="discussion" id={d.id} comments={d.comments} signedIn={signedIn} open={!d.locked} /> : <p className="text-mute">No comments yet.</p>}
        </section>
        {!signedIn && <p><Link className="font-medium underline" href={`/login?next=${encodeURIComponent(`/areas/${slug}/${id}`)}`}>Log in to comment</Link></p>}
      </main>
    </>
  );
}
