"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Layers,
  LayoutDashboard,
  Building2,
  Files,
  Settings,
  Send,
  LogOut,
  Search,
  Plus,
  ArrowUpDown,
  Upload,
  Download,
  X,
  ChevronRight,
  MapPin,
  Star,
  Archive,
  Trash2,
  Clock,
  Mail,
  CheckCircle,
  ArrowUpRight,
} from "lucide-react";
type Row = Record<string, any>;
type Data = {
  companies: Row[];
  applications: Row[];
  cvs: Row[];
  settings: Row;
  categories: string[];
};
let csrf = "";
async function api(path: string, data?: Row, method = data ? "POST" : "GET") {
  const upload = data instanceof FormData;
  const res = await fetch("/api/" + path, {
    method,
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "X-CSRF-TOKEN": csrf,
      ...(upload ? {} : { "Content-Type": "application/json" }),
    },
    body: upload ? data : JSON.stringify(data),
  });
  const result = await res
    .json()
    .catch(() => ({ message: "Service indisponible" }));
  if (res.status === 401 && location.pathname !== "/connexion")
    location.replace("/connexion?retour=" + encodeURIComponent(location.pathname));
  if (result.csrf) csrf = result.csrf;
  if (!res.ok || result.message) throw Error(result.message || "Erreur");
  return result;
}
const paths = ["/", "/entreprises", "/candidatures", "/cv", "/parametres", "/desactivees"];
function destination() {
  const next = new URLSearchParams(location.search).get("retour") ?? "/";
  return paths.includes(next) ? next : "/";
}
const sections = [
  "Tableau de bord",
  "Entreprises",
  "Candidatures",
  "Mes CV",
  "Paramètres",
  "Désactivées",
];
const icons = [LayoutDashboard, Building2, Send, Files, Settings, Archive];
const statuses = [
  "Réponse",
  "Entretien",
  "Refusé",
  "Accepté",
  "Écarté",
  "Erreur",
];
const labels: Record<string, string> = {
  name: "Entreprise",
  priority: "Priorité",
  categories: "Catégories",
  location: "Quartier / site",
  email: "E-mail",
  email_type: "Type / canal",
  website: "Site web",
  contact: "Lien de candidature",
  staff: "Effectif indicatif",
  maps: "Google Maps",
  search: "Recherche",
  sources: "Sources",
  activity: "Activité / indices",
  roles: "Missions envisagées",
  exclusions: "Exclusions",
  notes: "Notes",
  profile: "Parcours et compétences",
  signature: "Signature",
  preferences: "Préférences",
  client_id: "Client ID",
  client_secret: "Secret client",
  redirect_uri: "URI de redirection",
  key: "Clé API OpenAI",
};
const split = (s: string) =>
  s
    .split("|")
    .map((v) => v.trim())
    .filter(Boolean);
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
function Badge({ value }: { value: string }) {
  return (
    <span
      className={
        "badge " +
        (["A", "Accepté", "Réponse"].includes(value)
          ? "green"
          : ["Erreur", "Refusé"].includes(value)
            ? "red"
            : ["B", "En attente"].includes(value)
              ? "gold"
              : value === "À prospecter"
                ? "gray"
                : "")
      }
    >
      {value}
    </span>
  );
}
function Fields({
  names,
  row,
  set,
}: {
  names: string;
  row: Row;
  set: (r: Row) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {names.split(" ").map((k) => {
        const area = [
          "notes",
          "activity",
          "roles",
          "profile",
          "preferences",
          "signature",
          "sources",
        ].includes(k);
        const props = {
          value: Array.isArray(row[k]) ? row[k].join(" | ") : (row[k] ?? ""),
          onChange: (
            e: React.ChangeEvent<
              HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
            >,
          ) => set({ ...row, [k]: e.target.value }),
        };
        return (
          <label key={k} className={area ? "sm:col-span-2" : ""}>
            {labels[k]}
            {["sources", "categories"].includes(k) ? " (séparer par |)" : ""}
            {area ? (
              <textarea rows={3} {...props} />
            ) : k === "priority" ? (
              <select {...props}>
                <option>A</option>
                <option>B</option>
                <option>C</option>
              </select>
            ) : (
              <input
                {...props}
                autoComplete="off"
                placeholder={
                  (k === "key" && row.ai) ||
                  (k === "client_secret" && row.secret)
                    ? "Configuré ••••••"
                    : ""
                }
                type={
                  ["key", "client_secret"].includes(k) ? "password" : "text"
                }
              />
            )}
          </label>
        );
      })}
    </div>
  );
}
function normalize(r: Row) {
  const data = { ...r };
  for (const k of ["sources", "categories"])
    if (typeof data[k] === "string") data[k] = split(data[k]);
  return data;
}
async function parse(file: File) {
  if (file.size > 5000000) throw Error("Fichier trop volumineux");
  if (file.name.endsWith(".json"))
    return JSON.parse(await file.text()).map(normalize);
  const x = await import("xlsx");
  const book = x.read(await file.arrayBuffer(), {
    sheetRows: 502,
    codepage: 65001,
  });
  const rows = x.utils.sheet_to_json<Row>(book.Sheets[book.SheetNames[0]], {
    raw: false,
  });
  return rows.map((row) =>
    normalize(
      Object.fromEntries(
        Object.entries(row).map(([k, v]) => [
          Object.keys(labels).find((key) => labels[key] === k) ?? k,
          v,
        ]),
      ),
    ),
  );
}
async function download(rows: Row[], type: "csv" | "xlsx") {
  const x = await import("xlsx");
  const clean = rows.map((r) =>
    Object.fromEntries(
      Object.entries(r)
        .filter(([k]) => k !== "id" && k !== "status")
        .map(([k, val]) => {
          const v = Array.isArray(val) ? val.join(" | ") : String(val ?? "");
          return [k, /^[\s]*[=+@-]/.test(v) ? "'" + v : v];
        }),
    ),
  );
  const b = x.utils.book_new();
  x.utils.book_append_sheet(b, x.utils.json_to_sheet(clean), "Entreprises");
  x.writeFile(b, "Jobflow." + type);
}
export default function Page() {
  const [data, setData] = useState<Data>(),
    [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false),
    [q, query] = useState(""),
    [tag, filter] = useState(""),
    [priority, prioritize] = useState(""),
    [status, setStatus] = useState(""),
    [sort, order] = useState("name"),
    [desc, reverse] = useState(false);
  const [current, edit] = useState<Row>(),
    [draft, write] = useState<Row>({}),
    [tab, show] = useState(0),
    [settings, configure] = useState<Row>({}),
    [preview, review] = useState<Row>(),
    [approved, approve] = useState<string[]>([]),
    [busy, loading] = useState(false),
    [message, notify] = useState("");
  const pathname = usePathname();
  const page = Math.max(0, paths.indexOf(pathname));
  const [selection, selectIds] = useState<number[]>([]);
  function go(index: number) {
    selectIds([]);
    if (paths[index] !== pathname) window.history.pushState(null, "", paths[index]);
  }
  async function reload() {
    const d = await api("state");
    setData(d);
    configure({
      redirect_uri: location.origin + "/api/callback",
      ...d.settings,
    });
  }
  async function run(task: () => Promise<unknown>) {
    loading(true);
    notify("");
    try {
      await task();
    } catch (e) {
      notify(String(e).replace("Error: ", ""));
    } finally {
      loading(false);
    }
  }
  useEffect(() => {
    let active = true;
    async function initialize() {
      const session = await api("session");
      if (!active) return;
      if (session.logged) {
        await reload();
        if (active && location.pathname === "/connexion")
          window.history.replaceState(null, "", destination());
      } else if (location.pathname !== "/connexion") {
        window.history.replaceState(null, "", "/connexion?retour=" + encodeURIComponent(location.pathname));
      }
      if (active) setReady(true);
    }
    void initialize().catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (ready && !data && pathname !== "/connexion" && location.pathname !== "/connexion")
      window.history.replaceState(null, "", "/connexion?retour=" + encodeURIComponent(pathname));
  }, [ready, data, pathname]);
  useEffect(() => {
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") {
        edit(undefined);
        review(undefined);
      }
    }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const toast = message && (
    <button className="toast" onClick={() => notify("")}>
      {message}
      <X size={15} />
    </button>
  );
  const logo = (
    <div className="logo">
      <i>
        <Layers size={20} />
      </i>
      Jobflow
    </div>
  );
  if (!ready) return <main className="login">{failed ? <button onClick={() => location.reload()}>Réessayer</button> : <div role="status">Chargement…</div>}</main>;
  if (!data)
    return (
      <main className="login">
        {toast}
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            const form = Object.fromEntries(new FormData(e.currentTarget));
            void run(async () => {
              await api("login", form);
              await reload();
              window.history.replaceState(null, "", destination());
            });
          }}
        >
          {logo}
          <h2>Espace personnel</h2>
          <input
            required
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Mot de passe"
          />
          <button disabled={!ready || busy} className="primary w-full">
            Connexion
          </button>
        </form>
      </main>
    );
  const { companies, applications, cvs, categories } = data;
  const due = applications.filter(
    (a) =>
      a.status === "En attente" &&
      a.sent_at &&
      new Date(a.sent_at).getTime() + a.days * 86400000 <= new Date().getTime(),
  );
  const inactive = page === 5;
  const list = companies
    .filter((c) => Boolean(c.disabled) === inactive)
    .map(
      (c) =>
        ({
          ...c,
          status:
            applications.find((a) => a.company_id === c.id)?.status ||
            "À prospecter",
        }) as Row,
    )
    .filter(
      (c) =>
        (!tag || c.categories.includes(tag)) &&
        (!priority || priority === c.priority) &&
        (!status || c.status === status) &&
        fold(
          [c.name, c.email, c.location, c.categories, c.activity, c.roles].join(
            " ",
          ),
        ).includes(fold(q)),
    )
    .sort(
      (a, b) =>
        String(a[sort] || "").localeCompare(String(b[sort] || ""), "fr") *
        (desc ? -1 : 1),
    );
  const selected = list.filter(c => selection.includes(c.id)).map(c => c.id);
  const action = inactive ? "Réactiver" : "Désactiver";
  function changeAvailability(ids: number[], disabled: boolean) {
    if (!ids.length || busy || !confirm((disabled ? "Désactiver" : "Réactiver") + " " + ids.length + " entreprise(s) ?")) return;
    void run(async () => {
      await mutate("companies/availability", {ids, disabled});
      selectIds([]);
      edit(undefined);
    });
  }
  function open(c: Row, view = 0) {
    edit(c);
    show(view);
    write({
      company_id: c.id,
      subject: c.subject || "Candidature spontanée – " + c.name,
      body: c.body || local(c),
      cv_id: cvs[0]?.id ?? "",
      days: 7,
    });
  }
  function local(c: Row) {
    return [
      "Bonjour,",
      "Je souhaite rejoindre " +
        c.name +
        (c.roles ? " pour des missions de " + c.roles : "") +
        ".",
      settings.profile,
      settings.preferences,
      "Merci pour votre attention.",
    ]
      .filter(Boolean)
      .join("\n\n");
  }
  async function mutate(path: string, body: Row = {}, method = "POST") {
    const result = await api(path, body, method);
    await reload();
    return result;
  }
  function step(path: string, body: Row = {}, method = "POST") {
    void run(() => mutate(path, body, method));
  }
  async function stage(rows: Row[], id?: number) {
    const p = await api("companies", { rows, id });
    if (id || current) {
      if (p.preview[0].error) throw Error(p.preview[0].error);
      if (!p.new.length) {
        await mutate("companies", { rows, id, approved: [] });
        edit(undefined);
        return;
      }
    }
    approve([]);
    review({ ...p, rows, id });
  }
  const signed = [draft.body, data.settings.signature]
    .filter(Boolean)
    .join("\n");
  async function save() {
    if (current?.disabled) throw Error("Entreprise désactivée");
    const existing = applications.find(
      (a) =>
        a.company_id === current?.id ||
        (current?.email && a.recipient === current.email.toLowerCase()),
    );
    if (
      existing &&
      !confirm(
        "Déjà enregistré : " +
          existing.company +
          " · " +
          existing.status +
          " · " +
          existing.subject +
          ". Créer une nouvelle candidature ?",
      )
    )
      return;
    await mutate("applications", {
      ...draft,
      body: signed,
      reviewed: existing?.id,
    });
    edit(undefined);
    go(2);
  }
  function history(a: Row) {
    return (
      <details className="entry" key={a.id}>
        <summary>
          <span>
            <strong>{a.company}</strong>
            <small>
              {a.recipient || "Sans e-mail"} · {a.cv || "Sans CV"} ·{" "}
              {new Date(a.created_at).toLocaleDateString("fr")}
            </small>
          </span>
          <Badge value={a.status} />
        </summary>
        <h3>{a.subject}</h3>
        <p className="whitespace-pre-wrap">{a.body}</p>
        <small>
          {a.sent_at
            ? "Envoi vérifié le " +
              new Date(a.sent_at).toLocaleDateString("fr") +
              " · Relance à J+" +
              a.days
            : a.draft
              ? "Brouillon Gmail · envoi non vérifié"
              : "Envoi non vérifié"}
        </small>
        <div className="actions">
          {a.draft ? (
            <>
              <a
                target="_blank"
                href="https://mail.google.com/mail/u/0/#drafts"
              >
                Brouillons Gmail ↗
              </a>
              <button onClick={() => step("sync/" + a.id)}>
                Vérifier l’envoi
              </button>
            </>
          ) : (
            a.recipient &&
            a.status === "À envoyer" &&
            (data.settings.connected ? (
              <button className="primary" onClick={() => step("draft/" + a.id)}>
                Créer un brouillon Gmail
              </button>
            ) : (
              <a
                rel="noreferrer"
                target="_blank"
                href={
                  "https://mail.google.com/mail/?" +
                  new URLSearchParams({
                    view: "cm",
                    fs: "1",
                    to: a.recipient,
                    su: a.subject,
                    body: a.body,
                  })
                }
              >
                Ouvrir Gmail · joindre le CV manuellement ↗
              </a>
            ))
          )}
          <select
            aria-label="Changer le statut"
            value=""
            onChange={(e) => step("status/" + a.id, { status: e.target.value })}
          >
            <option disabled value="">
              Changer le statut
            </option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      </details>
    );
  }
  return (
    <div className={busy ? "busy" : ""}>
      {toast}
      <aside>
        {logo}
        <small>ESPACE DE TRAVAIL</small>
        <nav>
          {sections.map((s, i) => {
            const Icon = icons[i];
            return (
              <button
                className={page === i ? "active" : ""}
                key={s}
                onClick={() => go(i)}
              >
                <Icon size={17} />
                <span className="full">{s}</span>
                <span className="mini">
                  {["Accueil", "Sociétés", "Suivi", "CV", "Réglages", "Inactives"][i]}
                </span>
              </button>
            );
          })}
        </nav>
        <button
          className="exit"
          onClick={() =>
            run(async () => {
              await api("logout", {});
              location.replace("/connexion");
            })
          }
        >
          <LogOut size={16} />
          Déconnexion
        </button>
      </aside>
      <main>
        <header>
          <span>Prospection</span>
          <ChevronRight size={14} />
          {sections[page]}
          <div className="avatar">
            {data.settings.signature?.slice(0, 1) || "J"}
          </div>
        </header>
        <section>
          <div className="title">
            <h1>{sections[page]}</h1>
            {page < 2 && (
              <button
                className="primary"
                onClick={() => open({ priority: "B", categories: [] }, 1)}
              >
                <Plus size={16} />
                Entreprise
              </button>
            )}
          </div>
          {page === 0 && (
            <div className="stats">
              {[
                companies.filter(c => !c.disabled).length,
                applications.filter((a) => a.status === "À envoyer").length,
                applications.filter((a) => a.status === "En attente").length,
                due.length,
              ].map((n, i) => {
                const Icon = [Building2, Mail, CheckCircle, Clock][i];
                return (
                  <button key={i} onClick={() => go(i ? 2 : 1)}>
                    <i>
                      <Icon size={17} />
                    </i>
                    {
                      ["Entreprises", "À envoyer", "En attente", "À relancer"][
                        i
                      ]
                    }
                    <b>{n}</b>
                  </button>
                );
              })}
            </div>
          )}
          {(page < 2 || inactive) && (
            <>
              <div className="title">
                <h2>
                  Répertoire <em>{list.length}</em>
                </h2>
                <div className="actions">
                  {!inactive && <label className="button">
                    <Upload size={15} />
                    Importer
                    <input
                      hidden
                      type="file"
                      accept=".json,.xlsx,.xls,.csv"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (f) void run(async () => stage(await parse(f)));
                      }}
                    />
                  </label>}
                  <button onClick={() => download(list, "xlsx")}>
                    <Download size={15} />
                    Excel
                  </button>
                  <button onClick={() => download(list, "csv")}>CSV</button>
                </div>
              </div>
              <div className="filters">
                <label className="search">
                  <Search size={16} />
                  <input
                    placeholder="Rechercher une entreprise…"
                    value={q}
                    onChange={(e) => query(e.target.value)}
                  />
                </label>
                {[
                  [tag, filter, "Catégories", categories],
                  [priority, prioritize, "Priorité", ["A", "B", "C"]],
                  [
                    status,
                    setStatus,
                    "Statut",
                    ["À prospecter", "À envoyer", "En attente", ...statuses],
                  ],
                ].map(([val, set, title, opts]: any) => (
                  <select
                    key={title}
                    aria-label={title}
                    value={val}
                    onChange={(e) => set(e.target.value)}
                  >
                    <option value="">{title}</option>
                    {opts.map((v: string) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                ))}
              </div>
              <div className="actions bulk">
                <label><input type="checkbox" disabled={!list.length || busy}
                  checked={!!list.length && selected.length === list.length}
                  onChange={e => selectIds(e.target.checked ? list.map(c => c.id) : [])} />
                  Tout sélectionner ({list.length})</label>
                <button disabled={!selected.length || busy} onClick={() => changeAvailability(selected, !inactive)}>
                  {action} ({selected.length})
                </button>
              </div>
              <div className="tablebox">
                <table>
                  <thead>
                    <tr>
                      {[
                        "name",
                        "categories",
                        "location",
                        "priority",
                        "status",
                      ].map((k) => (
                        <th key={k}>
                          <button
                            onClick={() => {
                              order(k);
                              reverse(k === sort && !desc);
                            }}
                          >
                            {labels[k] || "Statut"}
                            <ArrowUpDown size={12} />
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((c, i) => (
                      <tr key={c.id} onClick={() => open(c)}>
                        <td><div className="pick">
                          <input type="checkbox" aria-label={"Sélectionner " + c.name}
                            checked={selection.includes(c.id)} disabled={busy}
                            onClick={e => e.stopPropagation()}
                            onChange={e => selectIds(e.target.checked ? [...selected, c.id] : selected.filter(id => id !== c.id))} />
                          <button>
                            <i className={"tile t" + (i % 5)}>
                              {c.name.slice(0, 2).toUpperCase()}
                            </i>
                            <span>
                              {c.name}
                              <small>{c.email || "E-mail manquant"}</small>
                            </span>
                          </button>
                        </div></td>
                        <td>{c.categories.join(" · ") || "—"}</td>
                        <td>{c.location || "—"}</td>
                        <td>
                          <Badge value={c.priority || "—"} />
                        </td>
                        <td>
                          <Badge value={c.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!list.length && (
                  <p className="p-8 text-center">Aucune entreprise</p>
                )}
              </div>
            </>
          )}
          {page === 2 && (
            <>
              <h2>
                Relances dues <em>{due.length}</em>
              </h2>
              {due.map(history)}
              <h2>
                Historique <em>{applications.length}</em>
              </h2>
              {applications.map(history)}
            </>
          )}
          {page === 3 && (
            <div className="panel">
              <label className="button">
                Ajouter un CV · PDF ou DOCX
                <input
                  hidden
                  type="file"
                  accept=".pdf,.docx"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const f = new FormData();
                      f.append("file", file);
                      step("cv", f);
                    }
                    e.target.value = "";
                  }}
                />
              </label>
              {cvs.map((c) => (
                <div className="title" key={c.id}>
                  <a href={"/api/cv/" + c.id}>{c.name}</a>
                  <div className="actions">
                    <button onClick={() => step("cv/" + c.id)}>
                      <Star size={14} fill={c.favorite ? "gold" : "none"} />
                      {c.favorite ? "Par défaut" : "Définir"}
                    </button>
                    <button
                      aria-label="Supprimer"
                      onClick={() =>
                        confirm("Supprimer ce CV ?") &&
                        step("cv/" + c.id, {}, "DELETE")
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {page === 4 && (
            <div className="panel">
              <h2>Mon profil</h2>
              <Fields
                names="profile signature preferences"
                row={settings}
                set={configure}
              />
              <h2>
                Gmail{" "}
                <Badge
                  value={data.settings.connected ? "Connecté" : "Déconnecté"}
                />
              </h2>
              <Fields
                names="client_id client_secret redirect_uri"
                row={settings}
                set={configure}
              />
              <h2>Assistant facultatif</h2>
              <Fields names="key" row={settings} set={configure} />
              <div className="actions">
                <button
                  className="primary"
                  onClick={() =>
                    run(async () => {
                      await mutate("settings", settings);
                      notify("Paramètres enregistrés");
                    })
                  }
                >
                  Enregistrer
                </button>
                {data.settings.connected ? (
                  <button onClick={() => step("disconnect")}>
                    Déconnecter Gmail
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      run(async () => {
                        await mutate("settings", settings);
                        location.assign(
                          new URL("/api/connect", location.origin),
                        );
                      })
                    }
                  >
                    Connecter Gmail
                  </button>
                )}
                {data.settings.ai && (
                  <button
                    onClick={() =>
                      step("settings", { ...settings, key: "", clear: true })
                    }
                  >
                    Effacer la clé
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </main>
      {current && (
        <div className="overlay">
          <article>
            <div className="title">
              <h2>{current.name || "Nouvelle entreprise"}</h2>
              <button onClick={() => edit(undefined)} aria-label="Fermer">
                <X size={16} />
              </button>
            </div>
            {current.id && (
              <nav className="actions">
                {["Candidature", "Fiche", "Historique"].map((v, i) => (
                  <button
                    className={tab === i ? "active" : ""}
                    key={v}
                    onClick={() => show(i)}
                  >
                    {v}
                  </button>
                ))}
              </nav>
            )}
            {tab === 0 && (
              <>
                <div className="info">
                  <strong>{current.email || "E-mail manquant"}</strong> ·{" "}
                  {current.email_type}
                  <p>
                    {current.location} · {current.staff || "Effectif inconnu"}
                  </p>
                  <p>{current.activity}</p>
                  <p>{current.roles}</p>
                  {current.exclusions && (
                    <small>Exclure · {current.exclusions}</small>
                  )}
                  <div className="actions">
                    {[
                      current.contact,
                      current.website,
                      current.maps ||
                        "https://www.google.com/maps/search/?api=1&query=" +
                          encodeURIComponent(current.name),
                      current.search ||
                        "https://www.google.com/search?q=" +
                          encodeURIComponent(current.name),
                      ...(current.sources || []),
                    ].map(
                      (url, i) =>
                        typeof url === "string" &&
                        /^https?:\/\//i.test(url) && (
                          <a
                            key={i}
                            rel="noreferrer"
                            target="_blank"
                            href={url}
                          >
                            {i === 2 ? (
                              <MapPin size={14} />
                            ) : (
                              <ArrowUpRight size={14} />
                            )}
                            {["Candidature", "Site", "Maps", "Google"][i] ||
                              "Source " + (i - 3)}
                          </a>
                        ),
                    )}
                  </div>
                </div>
                <label>
                  Objet
                  <input
                    value={draft.subject}
                    onChange={(e) =>
                      write({ ...draft, subject: e.target.value })
                    }
                  />
                </label>
                <label>
                  Message
                  <textarea
                    rows={11}
                    value={draft.body}
                    onChange={(e) => write({ ...draft, body: e.target.value })}
                  />
                </label>
                <p className="whitespace-pre-wrap">{data.settings.signature}</p>
                <div className="grid grid-cols-2 gap-3">
                  <label>
                    CV
                    <select
                      value={draft.cv_id}
                      onChange={(e) =>
                        write({ ...draft, cv_id: e.target.value })
                      }
                    >
                      <option value="">Sans CV</option>
                      {cvs.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Relance (jours)
                    <input
                      type="number"
                      min="1"
                      value={draft.days}
                      onChange={(e) =>
                        write({ ...draft, days: e.target.value })
                      }
                    />
                  </label>
                </div>
                <div className="actions">
                  <button
                    onClick={() => write({ ...draft, body: local(current) })}
                  >
                    Générer localement
                  </button>
                  {data.settings.ai && (
                    <button
                      onClick={() =>
                        run(async () =>
                          write({
                            ...draft,
                            ...(await api("generate", {
                              id: current.id,
                              body: draft.body,
                            })),
                          }),
                        )
                      }
                    >
                      Améliorer avec OpenAI
                    </button>
                  )}
                  <button className="primary" onClick={() => run(save)}>
                    Enregistrer à envoyer
                  </button>
                </div>
              </>
            )}
            {tab === 1 && (
              <>
                <Fields
                  names="name priority categories location email email_type website contact staff exclusions maps search sources activity roles notes"
                  row={current}
                  set={edit}
                />
                <div className="actions">
                  <button
                    className="primary"
                    onClick={() =>
                      run(() => stage([normalize(current)], current.id))
                    }
                  >
                    Enregistrer
                  </button>
                  {current.id && (
                    <button disabled={busy} onClick={() => changeAvailability([current.id], !current.disabled)}>
                      {current.disabled ? "Réactiver" : "Désactiver"}
                    </button>
                  )}
                </div>
              </>
            )}
            {tab === 2 &&
              applications
                .filter((a) => a.company_id === current.id)
                .map(history)}
          </article>
        </div>
      )}
      {preview && (
        <div className="overlay">
          <article>
            <div className="title">
              <h2>Aperçu · {preview.count} à enregistrer</h2>
              <button onClick={() => review(undefined)}>Annuler</button>
            </div>
            {preview.new.length > 0 && (
              <>
                <h3>Nouvelles catégories à valider</h3>
                <div className="actions">
                  {preview.new.map((t: string) => (
                    <button
                      className={approved.includes(t) ? "active" : ""}
                      key={t}
                      onClick={() =>
                        approve(
                          approved.includes(t)
                            ? approved.filter((v) => v !== t)
                            : approved.concat(t),
                        )
                      }
                    >
                      {approved.includes(t) ? "✓ " : "+ "}
                      {t}
                    </button>
                  ))}
                </div>
              </>
            )}
            <button
              className="primary"
              disabled={
                !preview.count || approved.length !== preview.new.length
              }
              onClick={() =>
                run(async () => {
                  await mutate("companies", {
                    rows: preview.rows,
                    id: preview.id,
                    approved,
                  });
                  review(undefined);
                  edit(undefined);
                })
              }
            >
              Confirmer ({preview.count})
            </button>
            {preview.preview.map((p: Row, i: number) => (
              <div className="entry" key={i}>
                {p.name}
                <small>
                  {p.error || p.warning ||
                    (p.missing.length
                      ? "Manque : " + p.missing.join(", ")
                      : "Complet")}
                </small>
              </div>
            ))}
          </article>
        </div>
      )}
    </div>
  );
}
