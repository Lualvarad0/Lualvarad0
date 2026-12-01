// Genera las tarjetas SVG del perfil (estadísticas y proyectos destacados)
// usando la API GraphQL de GitHub. Reemplaza a github-readme-stats.vercel.app,
// cuyo servidor público deja de responder (503) y rompe las imágenes del README.
//
// Uso:
//   GITHUB_TOKEN=... node scripts/generate-cards.mjs [carpeta-salida]
//   node scripts/generate-cards.mjs dist --fixture datos.json   (sin red, para probar)

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const USER = process.env.GITHUB_USER || "Lualvarad0";
const PINS = ["Unisono", "Gestor-Facturas-sri", "Nudo-Gestion-Financiera-Tributaria", "Sistema-Gestion-Interna"];

const THEME = {
  bg: "#0f172a",
  title: "#38bdf8",
  text: "#e2e8f0",
  muted: "#94a3b8",
  icon: "#f59e0b",
};

const ICONS = {
  repo: "M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z",
  star: "M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Zm0 2.445L6.615 5.5a.75.75 0 0 1-.564.41l-3.097.45 2.24 2.184a.75.75 0 0 1 .216.664l-.528 3.084 2.769-1.456a.75.75 0 0 1 .698 0l2.77 1.456-.53-3.084a.75.75 0 0 1 .216-.664l2.24-2.183-3.096-.45a.75.75 0 0 1-.564-.41L8 2.694Z",
  fork: "M5 5.372v.878c0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75v-.878a2.25 2.25 0 1 1 1.5 0v.878a2.25 2.25 0 0 1-2.25 2.25h-1.5v2.128a2.251 2.251 0 1 1-1.5 0V8.5h-1.5A2.25 2.25 0 0 1 3.5 6.25v-.878a2.25 2.25 0 1 1 1.5 0ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Zm6.75.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm-3 8.75a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z",
  commit: "M11.93 8.5a4.002 4.002 0 0 1-7.86 0H.75a.75.75 0 0 1 0-1.5h3.32a4.002 4.002 0 0 1 7.86 0h3.32a.75.75 0 0 1 0 1.5Zm-1.43-.75a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z",
  pr: "M1.5 3.25a2.25 2.25 0 1 1 3 2.122v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.25 2.25 0 0 1 1.5 3.25Zm5.677-.177L9.573.677A.25.25 0 0 1 10 .854V2.5h1A2.5 2.5 0 0 1 13.5 5v5.628a2.251 2.251 0 1 1-1.5 0V5a1 1 0 0 0-1-1h-1v1.646a.25.25 0 0 1-.427.177L7.177 3.427a.25.25 0 0 1 0-.354ZM3.75 2.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm0 9.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm8.25.75a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Z",
  issue: "M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Z",
};

const FONT = "'Segoe UI', Ubuntu, 'Helvetica Neue', Sans-Serif";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const fmt = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n));

const icon = (name, x, y, color = THEME.icon) =>
  `<svg x="${x}" y="${y}" width="16" height="16" viewBox="0 0 16 16" fill="${color}"><path fill-rule="evenodd" d="${ICONS[name]}"/></svg>`;

// Corta el texto en líneas de como máximo `max` caracteres (sin partir palabras).
function wrap(text, max, maxLines) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > max) {
      if (line) lines.push(line);
      line = w;
    } else {
      line = (line + " " + w).trim();
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    cut[maxLines - 1] = cut[maxLines - 1].replace(/\s*\S*$/, "") + "…";
    return cut;
  }
  return lines;
}

const card = (w, h, body, label) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<style>
  .t { font: 600 16px ${FONT}; fill: ${THEME.title}; }
  .d { font: 400 13px ${FONT}; fill: ${THEME.text}; }
  .m { font: 400 12px ${FONT}; fill: ${THEME.muted}; }
  .s { font: 600 14px ${FONT}; fill: ${THEME.text}; }
  .v { font: 700 14px ${FONT}; fill: ${THEME.text}; }
</style>
<rect x="0.5" y="0.5" rx="6" width="${w - 1}" height="${h - 1}" fill="${THEME.bg}"/>
${body}
</svg>
`;

export function pinCard(repo) {
  const desc = wrap(repo.description || "Sin descripción.", 56, 2);
  const lang = repo.primaryLanguage;
  let x = 25;
  const meta = [];
  if (lang) {
    meta.push(`<circle cx="${x + 6}" cy="96" r="6" fill="${esc(lang.color || THEME.muted)}"/><text x="${x + 17}" y="100.5" class="m">${esc(lang.name)}</text>`);
    x += 17 + lang.name.length * 7 + 18;
  }
  meta.push(`${icon("star", x, 88)}<text x="${x + 21}" y="100.5" class="m">${fmt(repo.stargazerCount)}</text>`);
  x += 21 + fmt(repo.stargazerCount).length * 7 + 18;
  meta.push(`${icon("fork", x, 88)}<text x="${x + 21}" y="100.5" class="m">${fmt(repo.forkCount)}</text>`);

  const body = `${icon("repo", 25, 22, THEME.muted)}
<text x="50" y="35" class="t">${esc(repo.name)}</text>
${desc.map((l, i) => `<text x="25" y="${60 + i * 18}" class="d">${esc(l)}</text>`).join("\n")}
${meta.join("\n")}`;
  return card(400, 120, body, `${repo.name}: ${repo.description || ""}`);
}

export function statsCard(name, s) {
  const rows = [
    ["star", "Estrellas totales", s.stars],
    ["commit", `Commits (${s.year})`, s.commits],
    ["pr", "Pull requests", s.prs],
    ["issue", "Issues", s.issues],
    ["repo", "Contribuyó a", s.contributedTo],
  ];
  const body = `<text x="25" y="35" class="t">Estadísticas de ${esc(name)}</text>
${rows
  .map(
    ([ic, label, val], i) => `${icon(ic, 25, 55 + i * 25)}<text x="50" y="${68 + i * 25}" class="s">${esc(label)}:</text><text x="230" y="${68 + i * 25}" class="v">${fmt(val)}</text>`,
  )
  .join("\n")}`;
  return card(467, 195, body, `Estadísticas de GitHub de ${name}`);
}

async function fetchData() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("Falta GITHUB_TOKEN");
  const pinFields = "name description stargazerCount forkCount primaryLanguage { name color }";
  const query = `query($login: String!) {
    user(login: $login) {
      name login
      contributionsCollection { totalCommitContributions restrictedContributionsCount }
      pullRequests { totalCount }
      issues { totalCount }
      repositoriesContributedTo(contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]) { totalCount }
      repositories(ownerAffiliations: OWNER, isFork: false, first: 100) { nodes { stargazerCount } }
    }
    ${PINS.map((r, i) => `p${i}: repository(owner: $login, name: "${r}") { ${pinFields} }`).join("\n    ")}
  }`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-cards" },
    body: JSON.stringify({ query, variables: { login: USER } }),
  });
  const json = await res.json();
  if (!res.ok || !json.data?.user) throw new Error(`GitHub API: ${res.status} ${JSON.stringify(json.errors || json)}`);
  if (json.errors) console.warn("Avisos de la API:", JSON.stringify(json.errors));
  return json.data;
}

function toModel(data) {
  const u = data.user;
  const cc = u.contributionsCollection;
  return {
    name: u.name || u.login,
    stats: {
      year: new Date().getUTCFullYear(),
      stars: u.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0),
      commits: cc.totalCommitContributions + cc.restrictedContributionsCount,
      prs: u.pullRequests.totalCount,
      issues: u.issues.totalCount,
      contributedTo: u.repositoriesContributedTo.totalCount,
    },
    pins: PINS.map((r, i) => data[`p${i}`]).filter(Boolean),
  };
}

async function main() {
  const args = process.argv.slice(2);
  const fixtureIdx = args.indexOf("--fixture");
  const outDir = args.find((a, i) => !a.startsWith("--") && i !== fixtureIdx + 1) || "dist";
  const data = fixtureIdx >= 0 ? JSON.parse(await readFile(args[fixtureIdx + 1], "utf8")) : await fetchData();
  const model = toModel(data);

  await mkdir(join(outDir, "cards"), { recursive: true });
  await writeFile(join(outDir, "cards", "stats.svg"), statsCard(model.name, model.stats));
  for (const repo of model.pins) {
    await writeFile(join(outDir, "cards", `pin-${repo.name}.svg`), pinCard(repo));
  }
  console.log(`Tarjetas generadas en ${outDir}/cards:`, ["stats", ...model.pins.map((p) => `pin-${p.name}`)].join(", "));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
