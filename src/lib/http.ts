/** Any unexpected failure in an API route: log it, and still answer with JSON so the page can show a real message. */
export function serverError(e: unknown) {
  console.error(e);
  return Response.json({ error: "server_error" }, { status: 500 });
}

/** Read a JSON reply without throwing when the body is empty or isn't JSON. */
export async function readJson(res: Response) {
  return res.json().catch(() => ({ error: "server_error" }));
}
