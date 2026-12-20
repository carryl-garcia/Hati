import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const env = (k: string) => Deno.env.get(k) || "";
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type,x-token,x-cron-secret",
  "access-control-allow-methods": "POST,OPTIONS",
};
const J = (d: unknown, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { ...cors, "content-type": "application/json" } });
const MN = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const monthNow = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 7); // Manila time
const label = (m: string) => `${MN[+m.slice(5) - 1]} ${m.slice(0, 4)}`;

async function load(month: string) {
  const [{ data: members }, { data: pays }, { data: st }] = await Promise.all([
    sb.from("members").select("*").order("created"),
    sb.from("payments").select("*").eq("month", month),
    sb.from("settings").select("*").eq("id", 1).single(),
  ]);
  const by: Record<string, any> = {};
  (pays || []).forEach((p) => (by[p.member_id] = p));
  return {
    settings: st || {},
    members: (members || []).map((m) => ({
      ...m, paid: !!by[m.id]?.paid, paid_at: by[m.id]?.paid_at || null, receipt: by[m.id]?.receipt || null,
    })),
  };
}

async function remind(month: string) {
  const { members, settings } = await load(month);
  const un = members.filter((m) => !m.paid);
  if (!un.length) return { sent: false, reason: "Everyone has paid" };
  let t = `🎧 Spotify Premium reminder for ${label(month)}\n`;
  if (settings.amount) t += `Share: ₱${settings.amount}\n`;
  if (settings.pay_to) t += `Pay to: ${settings.pay_to}\n`;
  t += `\nStill unpaid: ${un.map((m) => (m.tg ? "@" + m.tg : m.name)).join(", ")}\n\nPlease pay, then upload your receipt through your personal link.`;
  const r = await fetch(`https://api.telegram.org/bot${env("TELEGRAM_BOT_TOKEN")}/sendMessage`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: env("TELEGRAM_CHAT_ID"), text: t }),
  });
  return { sent: r.ok, count: un.length, error: r.ok ? undefined : await r.text() };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const b = await req.json().catch(() => ({}));
  const tok = req.headers.get("x-token") || "";
  const cron = !!env("CRON_SECRET") && req.headers.get("x-cron-secret") === env("CRON_SECRET");
  const admin = cron || (!!env("ADMIN_TOKEN") && tok === env("ADMIN_TOKEN"));
  let me: any = null;
  if (!admin) {
    const { data } = await sb.from("members").select("*").eq("token", tok).maybeSingle();
    me = data;
    if (!me) return J({ error: "Invalid link" }, 401);
  }
  const month = /^\d{4}-\d{2}$/.test(b.month) ? b.month : monthNow();
  const target = admin && b.member_id ? b.member_id : me?.id;
  const stamp = (paid: boolean) => (paid ? new Date().toISOString() : null);

  switch (b.action) {
    case "state": {
      const { members, settings } = await load(month);
      const out = [];
      for (const m of members) {
        let url = null;
        if (m.receipt && (admin || m.id === me?.id)) {
          url = (await sb.storage.from("receipts").createSignedUrl(m.receipt, 3600)).data?.signedUrl || null;
        }
        out.push({ id: m.id, name: m.name, tg: m.tg, paid: m.paid, paid_at: m.paid_at,
          has_receipt: !!m.receipt, receipt_url: url, token: admin ? m.token : undefined });
      }
      return J({ admin, me: me && { id: me.id, name: me.name }, month, members: out,
        settings: { amount: settings.amount, pay_to: settings.pay_to } });
    }
    case "pay": {
      if (!target) return J({ error: "No member" }, 400);
      await sb.from("payments").upsert({ month, member_id: target, paid: !!b.paid, paid_at: stamp(!!b.paid) },
        { onConflict: "month,member_id" });
      return J({ ok: true });
    }
    case "receipt": {
      if (!target) return J({ error: "No member" }, 400);
      const bytes = Uint8Array.from(atob(String(b.data)), (c) => c.charCodeAt(0));
      const path = `${month}/${target}-${Date.now()}.jpg`;
      const up = await sb.storage.from("receipts").upload(path, bytes, { contentType: "image/jpeg" });
      if (up.error) return J({ error: up.error.message }, 500);
      await sb.from("payments").upsert({ month, member_id: target, paid: true, paid_at: stamp(true), receipt: path },
        { onConflict: "month,member_id" });
      return J({ ok: true });
    }
    case "add":
      if (!admin) return J({ error: "Admin only" }, 403);
      await sb.from("members").insert({ name: String(b.name || "").slice(0, 60), tg: String(b.tg || "").replace(/^@/, "") || null });
      return J({ ok: true });
    case "remove":
      if (!admin) return J({ error: "Admin only" }, 403);
      await sb.from("members").delete().eq("id", b.member_id);
      return J({ ok: true });
    case "settings":
      if (!admin) return J({ error: "Admin only" }, 403);
      await sb.from("settings").update({ amount: String(b.amount || ""), pay_to: String(b.pay_to || "") }).eq("id", 1);
      return J({ ok: true });
    case "remind":
      if (!admin) return J({ error: "Admin only" }, 403);
      return J(await remind(month));
  }
  return J({ error: "Unknown action" }, 400);
});
