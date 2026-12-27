import { cookies } from "next/headers";
import { resolveSession, SESSION_COOKIE } from "./store";
export async function requestSession(create = false) {
  const jar = await cookies();
  return resolveSession(jar.get(SESSION_COOKIE)?.value, create);
}
