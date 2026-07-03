/**
 * Authenticated preview URL for post media stored before publish.
 */
export function postMediaContentUrl(postId: string, mediaId: string): string {
  return `/api/posts/${postId}/media/${mediaId}/content`
}
