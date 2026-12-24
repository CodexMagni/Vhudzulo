import { formatDate } from "@/lib/format";
import type { getReviews } from "@/server/services/community";
import { CommentForm, PostActions, ReviewForm } from "./community-forms";
import Link from "./link";
import { Pager } from "./pager";
import { Thread } from "./thread";

type Data = NonNullable<Awaited<ReturnType<typeof getReviews>>>;

export function Reviews({ data, reference, page, signedIn }: { data: Data; reference: string; page: number; signedIn: boolean }) {
  return (
    <section id="reviews" aria-labelledby="reviews-title" className="bg-paper py-10 text-ink">
      <div className="shell max-w-3xl space-y-5">
        <div>
          <h2 id="reviews-title" className="text-2xl">Reviews</h2>
          <p className="mt-1 leading-7 text-mute">
            {data.total > 0 && <strong className="text-ink">{data.average!.toFixed(1)} out of 5 from {data.total} {data.total === 1 ? "review" : "reviews"}. </strong>}
            Reviews are personal opinions. “Verified viewing” means both sides confirmed the viewing took place, not that the review is accurate.
          </p>
        </div>
        {data.reviews.length === 0 && <p className="panel text-mute">Nobody has reviewed this property yet.</p>}
        {data.reviews.map((r) => (
          <article key={r.id} className="panel space-y-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg">{r.rating} out of 5</h3>
                <span className={`rounded-full px-3 py-1 text-sm ${r.verified ? "pine-fill text-white" : "bg-mist"}`}>{r.verified ? "Verified viewing" : "Unverified feedback"}</span>
              </div>
              <p className="text-sm text-mute">{r.author}, {formatDate(r.createdAt)}</p>
              <p className="mt-2 whitespace-pre-line break-words leading-7">{r.text}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <PostActions type="review" id={r.id} name={r.author} helpful={r.helpful} voted={r.voted} isMine={r.isMine} signedIn={signedIn} />
              {signedIn && <CommentForm on="review" id={r.id} name={r.author} asProvider={data.manages} />}
            </div>
            <Thread on="review" id={r.id} comments={r.comments} signedIn={signedIn} open />
          </article>
        ))}
        <Pager page={page} pages={data.pages} href={(n) => `/property/${reference}?reviews=${n}#reviews`} />
        {data.mayReview ? <ReviewForm reference={reference} />
          : !signedIn && <p><Link className="font-medium underline" href={`/login?next=${encodeURIComponent(`/property/${reference}`)}`}>Log in to write a review</Link></p>}
      </div>
    </section>
  );
}
