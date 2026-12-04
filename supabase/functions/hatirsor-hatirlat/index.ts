// Hatır Sor – hatırlatma (Supabase Edge Function)
// Zamanlayıcı (pg_cron) 09:00–21:00 (Türkiye) arası 2 saatte bir çağırır; bekleyen araması ya da özel günü olan herkese Web Push yollar.
// Ek kütüphane yok: VAPID imzası WebCrypto ile atılır, anahtar çifti ilk çalışmada üretilip veritabanında saklanır.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (v: unknown, status = 200) =>
  new Response(JSON.stringify(v), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const b64u = (b: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const enc = new TextEncoder();

// ---- VAPID anahtarları: ilk çağrıda üretilir, hatirsor_ayar tablosunda (yalnızca sunucu erişir) durur ----
let ANAHTAR: { pub: string; priv: CryptoKey } | null = null;
async function anahtarlar() {
  if (ANAHTAR) return ANAHTAR;
  const { data } = await db.from("hatirsor_ayar").select("deger").eq("anahtar", "vapid").maybeSingle();
  let jwk = data?.deger?.jwk, pub = data?.deger?.pub;
  if (!jwk) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
    pub = b64u(await crypto.subtle.exportKey("raw", kp.publicKey));
    const { error } = await db.from("hatirsor_ayar").insert({ anahtar: "vapid", deger: { jwk, pub } });
    if (error) { // aynı anda iki çağrı olduysa kazananınkini kullan
      const again = await db.from("hatirsor_ayar").select("deger").eq("anahtar", "vapid").single();
      jwk = again.data!.deger.jwk; pub = again.data!.deger.pub;
    }
  }
  const priv = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  ANAHTAR = { pub, priv };
  return ANAHTAR;
}

async function vapidBasligi(endpoint: string) {
  const { pub, priv } = await anahtarlar();
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: "mailto:hakan1birlik@gmail.com",
  })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, priv, enc.encode(head + "." + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${pub}`;
}

// İçeriksiz push: telefondaki uygulama özeti kendi kayıtlı verisinden çıkarıp gösterir.
async function gonder(endpoint: string) {
  const r = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: await vapidBasligi(endpoint), TTL: "43200", Urgency: "normal", "Content-Length": "0" },
  });
  return r.status;
}

// ---- Türkiye saatine göre bugünün özeti ----
const bugunIst = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date()); // YYYY-MM-DD
const gunFark = (a: string, b: string) => Math.round((Date.parse(a + "T00:00:00Z") - Date.parse(b + "T00:00:00Z")) / 864e5);
const ekle = (s: string, n: number) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
// deno-lint-ignore no-explicit-any
function ozet(K: any[], bugun: string) {
  let kutla = 0, ara = 0;
  for (const k of K || []) {
    for (const t of [k.bday, k.anniv]) if (t && t.slice(5) === bugun.slice(5)) kutla++;
    if (!k.every) continue;
    const h = k.hist && k.hist[0];
    const son = h ? (typeof h === "string" ? h : String(h.t).slice(0, 10)) : k.start;
    if (!son || gunFark(ekle(son, k.every), bugun) <= 0) ara++;
  }
  return { kutla, ara };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method === "GET") return json({ publicKey: (await anahtarlar()).pub });
    const govde = await req.json().catch(() => ({}));

    // Uygulamadaki "deneme bildirimi" düğmesi: yalnızca kayıtlı bir aboneliğe gider
    if (govde.deneme && govde.endpoint) {
      const { data } = await db.from("hatirsor_push").select("endpoint").eq("endpoint", govde.endpoint).maybeSingle();
      if (!data) return json({ hata: "abonelik bulunamadı" }, 404);
      const st = await gonder(govde.endpoint);
      return json({ durum: st });
    }

    // 2 saatte bir gönderim (zamanlayıcı). Yalnızca 09:00–21:59 arası; bir abonelik 2 saatte en çok bir bildirim alır.
    const bugun = bugunIst();
    const saat = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", hour12: false }).format(new Date()));
    if (saat < 9 || saat > 21) return json({ bugun, saat, atlandi: "gece saati" });
    const simdi = Date.now();
    const { data: subs, error } = await db.from("hatirsor_push").select("endpoint,user_id,son_gonderim_at");
    if (error) throw error;
    const bekleyen = (subs || []).filter((s) => !s.son_gonderim_at || simdi - Date.parse(s.son_gonderim_at) > 110 * 60 * 1000);
    const kullanicilar = [...new Set(bekleyen.map((s) => s.user_id))];
    const listeler = new Map<string, unknown[]>();
    if (kullanicilar.length) {
      const { data: rows } = await db.from("hatirsor").select("user_id,kisiler").in("user_id", kullanicilar);
      for (const r of rows || []) listeler.set(r.user_id, r.kisiler as unknown[]);
    }
    let giden = 0, bos = 0, silinen = 0, hata = 0;
    for (const s of bekleyen) {
      const o = ozet(listeler.get(s.user_id) || [], bugun);
      if (!o.ara && !o.kutla) { bos++; continue; }
      const st = await gonder(s.endpoint);
      if (st === 404 || st === 410) { await db.from("hatirsor_push").delete().eq("endpoint", s.endpoint); silinen++; }
      else if (st >= 200 && st < 300) { await db.from("hatirsor_push").update({ son_gonderim: bugun, son_gonderim_at: new Date().toISOString() }).eq("endpoint", s.endpoint); giden++; }
      else hata++;
    }
    return json({ bugun, saat, abonelik: subs?.length || 0, giden, bos, silinen, hata });
  } catch (e) {
    return json({ hata: String((e as Error).message || e) }, 500);
  }
});
