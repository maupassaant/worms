/**
 * npm run secrets:scan — cherche des secrets dans les fichiers suivis par Git et dans tout l'historique.
 * Équivalent léger de gitleaks (le binaire n'est pas téléchargeable depuis tous les environnements) :
 * motifs de clés connus et affectations de secrets à forte entropie.
 */
import { execSync } from "node:child_process";

const RULES: { name: string; re: RegExp }[] = [
  { name: "Clé Anthropic", re: /sk-ant-[A-Za-z0-9_-]{20,}/ },
  { name: "Clé OpenAI", re: /sk-(proj-)?[A-Za-z0-9]{32,}/ },
  { name: "Clé Voyage", re: /pa-[A-Za-z0-9_-]{32,}/ },
  { name: "Clé AWS", re: /AKIA[0-9A-Z]{16}/ },
  { name: "Jeton GitHub", re: /gh[pousr]_[A-Za-z0-9]{36,}/ },
  { name: "Clé privée", re: /-----BEGIN (RSA |EC |OPENSSH |)PRIVATE KEY-----/ },
  { name: "Jeton Slack", re: /xox[baprs]-[A-Za-z0-9-]{10,}/ },
  { name: "URL avec mot de passe", re: /[a-z]+:\/\/[^\s:@/]+:(?!worms@|\$\{)[^\s:@/]{8,}@[^\s/]+/ },
  { name: "Secret affecté en clair", re: /(api[_-]?key|secret|token|password|passwd)["']?\s*[:=]\s*["'][A-Za-z0-9+/_-]{24,}["']/i },
];
const ALLOW = [/worms-demo/, /test-key-not-real/, /package-lock\.json/, /sha256|integrity|sha512/i];

function scan(label: string, text: string, where: (line: number) => string): string[] {
  const hits: string[] = [];
  text.split("\n").forEach((line, i) => {
    if (line.length > 2000 || ALLOW.some((a) => a.test(line))) return;
    for (const r of RULES) if (r.re.test(line)) hits.push(`${label} ${where(i + 1)} — ${r.name}`);
  });
  return hits;
}

const files = execSync("git ls-files", { encoding: "utf8" }).split("\n").filter((f) => f && !/\.(pdf|xlsx|docx|pptx|png|ico|woff2?)$/.test(f) && f !== "package-lock.json");
let hits: string[] = [];
for (const f of files) {
  try {
    hits.push(...scan("fichier", execSync(`git show :"${f}"`, { encoding: "utf8", maxBuffer: 64e6 }), (l) => `${f}:${l}`));
  } catch {
    /* fichier supprimé de l'index */
  }
}
const log = execSync("git log -p --all --no-color --unified=0 -- . ':(exclude)package-lock.json' ':(exclude)demo/cache'", { encoding: "utf8", maxBuffer: 512e6 });
let commit = "";
hits.push(...log.split("\n").flatMap((line) => {
  if (line.startsWith("commit ")) commit = line.slice(7, 15);
  return line.startsWith("+") && !line.startsWith("+++") ? scan("historique", line.slice(1), () => commit) : [];
}));
hits = [...new Set(hits)];
const envTracked = files.filter((f) => /(^|\/)\.env(\..+)?$/.test(f) && !f.endsWith(".env.example"));
if (envTracked.length) hits.push(`fichier ${envTracked.join(", ")} — fichier d'environnement suivi par Git`);

if (hits.length) {
  console.error(`✗ ${hits.length} secret(s) potentiel(s) :\n${hits.map((h) => "  - " + h).join("\n")}`);
  process.exit(1);
}
console.log(`✓ Aucun secret détecté : ${files.length} fichiers suivis et tout l'historique Git, ${RULES.length} règles.`);
