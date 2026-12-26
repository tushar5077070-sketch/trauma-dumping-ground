import { auth } from '../firebase';

/**
 * Performs an authenticated POST request to the Unsaid backend using the
 * signed-in user's Firebase ID token. Automatically retries once with a
 * freshly refreshed token if the server responds with 401.
 */
export async function authenticatedPost(
  endpoint: string,
  payload: Record<string, unknown>,
  options?: { signal?: AbortSignal }
): Promise<Response> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to continue.');
  }

  const doFetch = async (forceRefresh: boolean) => {
    const idToken = await user.getIdToken(forceRefresh);
    return fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      signal: options?.signal,
      body: JSON.stringify(payload),
    });
  };

  let res = await doFetch(false);
  if (res.status === 401) {
    // Token may have just expired or rotated; refresh once and retry.
    res = await doFetch(true);
  }
  return res;
}
