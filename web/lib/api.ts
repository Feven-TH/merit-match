import { getSupabase } from "./supabase";
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const supabase = getSupabase();
  const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
  if (!data.session) throw new ApiError(401, "Sign in to access your profile.");
  let response: Response;
  try {
    response = await fetch(`/api/backend/api/v1${path}`, {
    ...options, cache: "no-store", signal: options.signal ?? AbortSignal.timeout(15000),
    headers: { "Content-Type": "application/json", ...options.headers, Authorization: `Bearer ${data.session.access_token}` },
  });
  } catch {
    throw new ApiError(503, "We couldn’t reach your profile. Please check your connection and try again.");
  }
  if (!response.ok) throw new ApiError(response.status,
    response.status === 404 ? "Your profile is ready to be created." : response.status === 401 ? "Your session has expired. Please sign in again." : "We couldn’t reach your profile. Check the backend connection and try again.");
  return response.json() as Promise<T>;
}
