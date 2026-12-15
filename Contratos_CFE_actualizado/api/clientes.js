// Lista compartida de clientes en Upstash Redis (se conecta desde Vercel > Storage).
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = async (cmd) => {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: "Bearer " + TOKEN }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error || "Error de la base de datos");
  return j.result;
};
module.exports = async (req, res) => {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return res.status(500).json({ error: "Falta APP_PASSWORD en Vercel" });
  if (req.headers["x-app-key"] !== pw) return res.status(401).json({ error: "Contraseña incorrecta" });
  if (!URL_ || !TOKEN) return res.status(500).json({ error: "Falta conectar la base de datos (Storage) al proyecto" });
  try {
    if (req.method === "GET") {
      const a = (await redis(["HGETALL", "clientes"])) || [];
      const out = [];
      for (let i = 1; i < a.length; i += 2) { try { out.push(JSON.parse(a[i])); } catch (e) {} }
      return res.status(200).json({ clientes: out });
    }
    if (req.method === "PUT") {
      const c = req.body || {};
      if (!c.id || typeof c.id !== "string" || c.id.length > 60) return res.status(400).json({ error: "Cliente inválido" });
      await redis(["HSET", "clientes", c.id, JSON.stringify(c)]);
      return res.status(200).json({ ok: true });
    }
    if (req.method === "DELETE") {
      const id = String((req.query && req.query.id) || "");
      if (!id) return res.status(400).json({ error: "Falta id" });
      await redis(["HDEL", "clientes", id]);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: "Método no permitido" });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};
