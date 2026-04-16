"use client";

import { auth } from "@/lib/firebase";

/**
 * Drop-in replacement for fetch that attaches the current user's Firebase ID
 * token as a Bearer token in the Authorization header. All API routes verify
 * this token server-side so that uid cannot be spoofed via the request body.
 */
export async function apiFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = await auth.currentUser?.getIdToken();
  return fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}
