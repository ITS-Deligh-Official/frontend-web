// Pure contracts; no browser or Next.js dependencies.
export const LINK_ORIGIN = "https://delighcampus.itsdeligh.com";
export const LINK_COOKIE = "__Host-deligh_google_link";
export const LINK_CALLBACK = `${LINK_ORIGIN}/api/auth/google-link/callback`;
export const LINK_RESULT = "/account-security/google";
export function publicOrigin(value: string | undefined): string | null {
  try { const u = new URL(value ?? "");
    return !u.username && !u.password && u.pathname === "/" && !u.search && !u.hash &&
      (u.protocol === "https:" || u.origin === "http://127.0.0.1:3100") ? u.origin : null;
  } catch { return null; }
}
export function canonicalSecret(v: string | null): v is string {
  return !!v && /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(v);
}
export function singleCookie(header: string | null, name: string): string | null {
  if (!header || header.length > 16384) return null;
  const found: string[] = [];
  for (const part of header.split(";")) {
    const p = part.trim(); const i = p.indexOf("=");
    if (i < 1) return null;
    if (p.slice(0,i).trim() === name) {
      if (p.slice(0,i) !== name) return null;
      found.push(p.slice(i+1));
    }
  }
  return found.length === 1 ? found[0] : null;
}
export function validBearer(token: string | null): token is string {
  return !!token && token.length <= 8185 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token);
}
export function linkLocation(raw: string | null): string | null {
  if (!raw || raw.length > 8192) return null;
  try { const u = new URL(raw); const q = u.searchParams;
    if (u.origin !== "https://accounts.google.com" || u.pathname !== "/o/oauth2/v2/auth" || u.username || u.password || u.hash) return null;
    const keys = ["response_type","client_id","redirect_uri","scope","state","nonce","code_challenge","code_challenge_method","prompt"];
    if ([...q.keys()].length !== keys.length || keys.some(k=>q.getAll(k).length!==1)) return null;
    if (q.get("response_type")!=="code" || q.get("redirect_uri")!==LINK_CALLBACK || q.get("scope")!=="openid email" || q.get("code_challenge_method")!=="S256" || q.get("prompt")!=="select_account" || !q.get("client_id") || !canonicalSecret(q.get("state")) || !canonicalSecret(q.get("nonce")) || !canonicalSecret(q.get("code_challenge"))) return null;
    return u.href;
  } catch { return null; }
}
export function linkHandoffCookie(raw: string | null): string | null {
  if (!raw || raw.length > 1024 || raw.includes(",")) return null;
  const [first,...rest] = raw.split(";").map(s=>s.trim());
  if (!first.startsWith(`${LINK_COOKIE}=`)) return null;
  const value=first.slice(LINK_COOKIE.length+1);
  if (!canonicalSecret(value)) return null;
  const attrs = new Map<string,string>();
  for (const part of rest) { const i=part.indexOf("="); const k=(i<0?part:part.slice(0,i)).toLowerCase(); if (attrs.has(k)) return null; attrs.set(k,i<0?"":part.slice(i+1)); }
  if ([...attrs.keys()].some(k=>!["secure","httponly","samesite","path","max-age","expires"].includes(k))) return null;
  if (attrs.get("secure")!=="" || attrs.get("httponly")!=="" || attrs.get("samesite")?.toLowerCase()!=="lax" || attrs.get("path")!=="/" || attrs.get("max-age")!=="300") return null;
  return value;
}
// Spring may add an Expires date with a comma. Only a single known cookie is accepted.
export function normalizedHandoff(raw: string | null): string | null {
  if (!raw) return null;
  return linkHandoffCookie(raw.replace(/;\s*Expires=[A-Za-z]{3},\s*\d{1,2}\s+[A-Za-z]{3}\s+\d{4}\s+\d{2}:\d{2}:\d{2}\s+GMT(?=;|$)/i,""));
}
export function callbackInput(q: URLSearchParams): {code:string;state:string} | null {
  const keys=[...q.keys()];
  if (keys.some(k=>!["code","state","scope","authuser","prompt","hd","iss"].includes(k)) || new Set(keys).size!==keys.length) return null;
  const code=q.get("code"), state=q.get("state");
  return code && /^[\x21-\x7e]{1,4096}$/.test(code) && canonicalSecret(state) ? {code,state} : null;
}
export function blockedProxyPath(path: string[]): boolean {
  const p=path.map(s=>s.toLowerCase());
  if (p.some(s=>s.includes("%") || s.includes(";"))) return true;
  return p[0]==="v1" && ((p[1]==="auth" && ["login","register","refresh","logout"].includes(p[2])) || (p[1]==="users" && p[2]==="me" && p[3]==="google-link"));
}
export async function boundedBody(request: Request, max: number): Promise<Uint8Array> {
  const declared=request.headers.get("content-length");
  if (declared!==null && (!/^\d+$/.test(declared) || Number(declared)>max)) throw new Error("Invalid body length");
  if (!request.body) return new Uint8Array();
  const reader=request.body.getReader(); const chunks:Uint8Array[]=[]; let size=0;
  try { while(true) { const next=await reader.read(); if(next.done)break; size+=next.value.byteLength; if(size>max){await reader.cancel();throw new Error("Body too large");} chunks.push(next.value); } }
  finally {reader.releaseLock();}
  const data=new Uint8Array(size); let offset=0; for(const c of chunks){data.set(c,offset);offset+=c.byteLength;} return data;
}
export async function boundedJson(request: Request,max:number): Promise<unknown> {
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get("content-type")??"")) throw new Error("Invalid media type");
  return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBody(request,max)));
}
