import type { getPropertyComments } from "@/server/services/community";
import { CommentForm } from "./community-forms";
import Link from "./link";
import { Thread } from "./thread";

type Data = NonNullable<Awaited<ReturnType<typeof getPropertyComments>>>;

export function PropertyComments({ data, reference, signedIn }: { data: Data; reference: string; signedIn: boolean }) {
  return (
    <section id="comments" aria-labelledby="comments-title" className="bg-paper pt-10 text-ink">
      <div className="shell max-w-3xl space-y-5">
        <div>
          <h2 id="comments-title" className="text-2xl">Comments</h2>
          <p className="mt-1 leading-7 text-mute">Ask about this property. Everyone can read this, so leave out phone numbers and addresses.</p>
        </div>
        <div className="panel space-y-5">
          {data.comments.length > 0 ? <Thread on="property" id={reference} comments={data.comments} signedIn={signedIn} open /> : <p className="text-mute">Nobody has commented yet.</p>}
          {signedIn ? <CommentForm on="property" id={reference} name="this property" asProvider={data.manages} />
            : <p><Link className="font-medium underline" href={`/login?next=${encodeURIComponent(`/property/${reference}`)}`}>Log in to comment</Link></p>}
        </div>
      </div>
    </section>
  );
}
