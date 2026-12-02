// Hatır Sor – yapay zekâ ile mesaj önerisi (Supabase Edge Function)
// Uygulama, giriş yapmış kullanıcının oturum anahtarıyla çağırır. API anahtarları yalnızca burada,
// Supabase'in gizli ayarlarında (secrets) durur; tarayıcıya hiç gitmez.
//   ANTHROPIC_API_KEY  → "Claude ile yaz"     (isteğe bağlı model: ANTHROPIC_MODEL)
//   OPENAI_API_KEY     → "ChatGPT ile yaz"    (isteğe bağlı model: OPENAI_MODEL)
// Gizli ayar yoksa anahtarlar hatirsor_ayar tablosundaki "yz" satırından okunur
// ({"anthropic":"...","openai":"..."}); bu tabloyu uygulamadan kimse okuyamaz, yalnızca sunucu.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const GUNLUK_SINIR = Number(Deno.env.get("HATIRSOR_YZ_SINIR") || 40); // kişi başı günlük istek
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (v: unknown, status = 200) =>
  new Response(JSON.stringify(v), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const SISTEM =
  "Sen Türkçe yazan, sıcak ve doğal mesajlar hazırlayan bir yardımcısın. Kullanıcı, sevdiklerine WhatsApp'tan " +
  "göndereceği kısa mesajlar istiyor. Kurallar: Türkiye Türkçesiyle yaz; abartılı, yapay ve klişe ifadelerden kaçın; " +
  "her mesaj en fazla 3 cümle olsun; kişiye verilen bilgileri doğal biçimde kullan, uydurma bilgi ekleme; " +
  "dini günlerde saygılı ol; başsağlığında asla espri yapma. Üç seçenek birbirinden belirgin biçimde farklı olsun. " +
  'Yalnızca şu biçimde geçerli JSON döndür, başka hiçbir şey yazma: {"mesajlar":["...","...","..."]}';

let AYAR: Record<string, string> | null = null;
async function anahtar(env: string, alan: string) {
  const v = Deno.env.get(env);
  if (v) return v;
  if (!AYAR) {
    const { data } = await db.from("hatirsor_ayar").select("deger").eq("anahtar", "yz").maybeSingle();
    AYAR = (data?.deger as Record<string, string>) || {};
  }
  return AYAR[alan] || "";
}

function ayikla(metin: string): string[] {
  const t = metin.replace(/```(?:json)?/g, "").trim();
  try {
    const i = t.indexOf("{"), j = t.lastIndexOf("}");
    const o = JSON.parse(t.slice(i, j + 1));
    const l = Array.isArray(o) ? o : o.mesajlar;
    if (Array.isArray(l)) return l.map((x: unknown) => String(x).trim()).filter(Boolean).slice(0, 3);
  } catch (_) { /* aşağıdaki yedek ayrıştırma */ }
  return t.split(/\n\s*\n|\n(?=\s*\d+[.)-])/).map((x) => x.replace(/^\s*\d+[.)-]\s*/, "").replace(/^["“]|["”]$/g, "").trim())
    .filter((x) => x.length > 5).slice(0, 3);
}

async function claude(istek: string) {
  const key = await anahtar("ANTHROPIC_API_KEY", "anthropic");
  if (!key) throw { kod: "anahtar_yok", mesaj: "Claude için API anahtarı eklenmemiş." };
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: Deno.env.get("ANTHROPIC_MODEL") || "claude-haiku-5-5",
      max_tokens: 900, system: SISTEM, messages: [{ role: "user", content: istek }],
    }),
  });
  const j = await r.json();
  if (!r.ok) throw { kod: "saglayici", mesaj: j?.error?.message || "Claude yanıt vermedi." };
  return (j.content || []).map((c: { text?: string }) => c.text || "").join("");
}

async function chatgpt(istek: string) {
  const key = await anahtar("OPENAI_API_KEY", "openai");
  if (!key) throw { kod: "anahtar_yok", mesaj: "ChatGPT için API anahtarı eklenmemiş." };
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "content-type": "application/json" },
    body: JSON.stringify({
      model: Deno.env.get("OPENAI_MODEL") || "gpt-5-mini",
      messages: [{ role: "system", content: SISTEM }, { role: "user", content: istek }],
      response_format: { type: "json_object" },
    }),
  });
  const j = await r.json();
  if (!r.ok) throw { kod: "saglayici", mesaj: j?.error?.message || "ChatGPT yanıt vermedi." };
  return j.choices?.[0]?.message?.content || "";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    // Yalnızca giriş yapmış Hatır Sor kullanıcıları
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await db.auth.getUser(token);
    if (!u?.user) return json({ kod: "giris", mesaj: "Bu özellik için giriş yapmalısın." }, 401);

    const { saglayici, istek, onceki } = await req.json();
    if (typeof istek !== "string" || istek.length < 10 || istek.length > 3000)
      return json({ kod: "istek", mesaj: "İstek geçersiz." }, 400);

    // Günlük kullanım sınırı (beklenmedik faturayı önler)
    const gun = new Date().toISOString().slice(0, 10);
    const { data: k } = await db.from("hatirsor_yz").select("sayi").eq("user_id", u.user.id).eq("gun", gun).maybeSingle();
    const sayi = k?.sayi || 0;
    if (sayi >= GUNLUK_SINIR) return json({ kod: "sinir", mesaj: `Bugünlük ${GUNLUK_SINIR} istek hakkın doldu. Yarın yine yazabilirsin.` }, 429);
    await db.from("hatirsor_yz").upsert({ user_id: u.user.id, gun, sayi: sayi + 1 });

    let tam = istek;
    if (Array.isArray(onceki) && onceki.length)
      tam += "\n\nŞu mesajları beğenmedim, bunlardan farklı ve yeni 3 mesaj yaz:\n" +
        onceki.slice(0, 6).map((m: string, i: number) => `${i + 1}. ${String(m).slice(0, 400)}`).join("\n");

    const ham = saglayici === "chatgpt" ? await chatgpt(tam) : await claude(tam);
    const mesajlar = ayikla(ham);
    if (!mesajlar.length) return json({ kod: "bos", mesaj: "Yanıt anlaşılamadı, tekrar dene." }, 502);
    return json({ mesajlar, kalan: GUNLUK_SINIR - sayi - 1 });
  } catch (e) {
    const h = e as { kod?: string; mesaj?: string };
    return json({ kod: h.kod || "hata", mesaj: h.mesaj || "Beklenmeyen bir hata oldu." }, h.kod === "anahtar_yok" ? 503 : 500);
  }
});
