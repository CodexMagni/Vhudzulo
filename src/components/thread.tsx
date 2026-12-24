import type { CommentPlace } from "@/lib/community";
import { formatDate } from "@/lib/format";
import type { Thread as ThreadData } from "@/server/services/community";
import { CommentForm, PostActions } from "./community-forms";

type Comment = NonNullable<ThreadData[number]["comment"]>;
type Place = { on: CommentPlace; id: string; signedIn: boolean; open: boolean };

function CommentBody({ comment, place, parentId }: { comment: Comment; place: Place; parentId: string | null }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-mute">
        <p><strong className="text-ink">{comment.author}</strong>, {formatDate(comment.createdAt)}</p>
        {comment.providerResponse && <span className="pine-fill rounded-full px-3 py-0.5 text-white">Response from the provider</span>}
      </div>
      <p className="mt-1 whitespace-pre-line break-words leading-7">{comment.text}</p>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <PostActions type="comment" id={comment.id} name={comment.author} helpful={comment.helpful} voted={comment.voted} isMine={comment.isMine} signedIn={place.signedIn} />
        {parentId && place.signedIn && place.open && <CommentForm on={place.on} id={place.id} parentId={parentId} name={comment.author} />}
      </div>
    </>
  );
}

export function Thread({ comments, ...place }: Place & { comments: ThreadData }) {
  if (comments.length === 0) return null;
  return (
    <ul aria-label="Comments" className="space-y-5">
      {comments.map(({ id, comment, replies }) => (
        <li key={id} className="border-l-2 border-line pl-4">
          {comment ? <CommentBody comment={comment} place={place} parentId={id} /> : <p className="text-mute">A moderator removed this comment.</p>}
          {replies.length > 0 && <ul aria-label="Replies" className="mt-4 space-y-4">{replies.map((r) => <li key={r.id} className="border-l-2 border-line pl-4"><CommentBody comment={r} place={place} parentId={null} /></li>)}</ul>}
        </li>
      ))}
    </ul>
  );
}
