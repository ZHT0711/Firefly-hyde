type SortablePost = { id: string; data: { pinned?: boolean; published: Date } };

/** Total preorder on finite dates: pinned first, newest first; stable ties. */
export function comparePosts(a: SortablePost, b: SortablePost): number {
	const timeA = a.data.published.getTime();
	const timeB = b.data.published.getTime();
	if (!Number.isFinite(timeA) || !Number.isFinite(timeB))
		throw new RangeError("Post dates must be finite");
	const pinned =
		Number(Boolean(b.data.pinned)) - Number(Boolean(a.data.pinned));
	if (pinned) return pinned;
	return timeB - timeA;
}
