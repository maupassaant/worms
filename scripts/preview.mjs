// npm run preview — démarre Worms pour une visite dans un volet d'aperçu (ou un navigateur distant).
//
//   - construit l'application si besoin, la lance en production sur un port interne ;
//   - connecte d'office le compte Associate (WORMS_AUTOLOGIN), car un volet d'aperçu ne transmet
//     pas toujours les cookies de session ;
//   - place devant un relais qui aligne l'en-tête Origin sur l'hôte demandé : sans lui, les
//     actions du site seraient refusées quand l'aperçu passe par un domaine intermédiaire.
//
// Réservé à la démonstration : ce mode contourne l'authentification et la vérification d'origine.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";

const PUBLIC = Number(process.env.PORT || 3000);
const INTERNAL = PUBLIC + 1;
const role = process.env.WORMS_AUTOLOGIN || "associate";

if (!fs.existsSync(".next/BUILD_ID")) {
  console.log("[aperçu] construction de l'application…");
  const b = spawnSync("npx", ["next", "build"], { stdio: "inherit" });
  if (b.status !== 0) process.exit(b.status ?? 1);
}
const app = spawn("npx", ["next", "start", "-p", String(INTERNAL), "-H", "127.0.0.1"], { stdio: "inherit", env: { ...process.env, WORMS_AUTOLOGIN: role } });
app.on("exit", (code) => process.exit(code ?? 0));

const relay = http.createServer((req, res) => {
  const headers = { ...req.headers };
  // L'application compare Origin à l'hôte : on les aligne, quel que soit le domaine de l'aperçu.
  delete headers["x-forwarded-host"];
  if (headers.origin) headers.origin = `http://${headers.host}`;
  const up = http.request({ host: "127.0.0.1", port: INTERNAL, method: req.method, path: req.url, headers }, (r) => {
    res.writeHead(r.statusCode ?? 502, r.headers);
    r.pipe(res);
  });
  up.on("error", () => {
    res.writeHead(503, { "content-type": "text/plain; charset=utf-8", "retry-after": "2" });
    res.end("Worms démarre, rechargez dans quelques secondes.");
  });
  req.pipe(up);
});
relay.listen(PUBLIC, "0.0.0.0", () => console.log(`[aperçu] Worms sur http://localhost:${PUBLIC} — connecté d'office en tant que « ${role} ».`));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { app.kill(); process.exit(0); });
