/**
 * Why a value can't be the server's Supabase key, or null if it looks right. The publishable key is easy to paste
 * by mistake: Supabase then treats the server as an ordinary visitor and refuses every read and write.
 */
export function secretKeyProblem(key: string, publicKey?: string): string | null {
  if (key === publicKey || key.startsWith("sb_publishable_")) return "it holds the publishable key";
  if (key.startsWith("eyJ")) {
    try {
      const { role } = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString());
      return role === "service_role" ? null : `it holds the "${role}" key`;
    } catch {
      return "it isn't a valid key";
    }
  }
  return null;
}
