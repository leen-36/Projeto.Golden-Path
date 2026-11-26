
"use strict";

/* =========================================================
   GOLDEN-PATH — PAINEL DO PROFESSOR
   Integração com sessão e estudantes do Supabase.
   Dados acadêmicos só serão exibidos quando houver registros
   reais para notas, frequência e avaliações.
========================================================= */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const STORAGE = {
  theme: "gp-prof-theme",
  accent: "gp-prof-accent",
  font: "gp-prof-font",
  notes: "gp-prof-notes",
  reminders: "gp-prof-reminders",
  photo: "gp-prof-photo"
};

const seriesData = [
  { name: "3º Ano", prefix: "3º", letters: ["A", "B"] },
  { name: "2º Ano", prefix: "2º", letters: ["A", "B"] },
  { name: "1º Ano", prefix: "1º", letters: ["A", "B", "C"] },
  { name: "9º Ano", prefix: "9º", letters: ["A", "B", "C"] },
  { name: "8º Ano", prefix: "8º", letters: ["A", "B", "C"] },
  { name: "7º Ano", prefix: "7º", letters: ["A", "B", "C", "D"] },
  { name: "6º Ano", prefix: "6º", letters: ["A", "B", "C", "D"] }
];

const availableClasses = new Set(["3º A", "2º A"]);
const technicalClasses = new Set(["3º A", "2º A"]);

const motivationalQuotes = [
  "Cada pequeno avanço constrói uma grande conquista.",
  "Ensinar é plantar possibilidades para o futuro.",
  "A dedicação de hoje transforma o amanhã.",
  "Todo estudante pode crescer quando encontra apoio.",
  "Sua paciência também faz parte do aprendizado.",
  "Grandes resultados começam com atitudes consistentes.",
  "Uma aula pode despertar uma descoberta para a vida.",
  "O conhecimento cresce quando é compartilhado.",
  "Seu trabalho faz diferença, mesmo nos dias difíceis.",
  "Continue inspirando: cada passo tem valor."
];

let selectedClass = "3º A";
let selectedSeries = "";
let selectedStudent = null;
let selectedDate = new Date();
let selectedCalendarDate = dateKey(new Date());

let toastTimer = null;
let notificationEnabled = false;
let lastLessonAlert = "";

let students = [];

let weeklyPeriods = [];
let subjectPlans = [];

let scheduleLoaded = false;
let plansLoaded = false;

let scheduleError = "";
let plansError = "";

const notifiedLessons = new Set();

let sessionProfile = {
  name: "Professor(a)",
  email: ""
};

let notes = readStorage(STORAGE.notes, []);
let reminders = readStorage(STORAGE.reminders, []);

/* =========================================================
   ARMAZENAMENTO E UTILITÁRIOS
========================================================= */

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

function saveStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    toast("Não foi possível salvar neste navegador.");
  }
}

function createId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function dateKey(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function parseDate(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function formatDate(date) {
  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
}

function formatShortDate(key) {
  const date = parseDate(key);
  const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  return `${weekdays[date.getDay()]} · ${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function toast(message) {
  const element = $("#toast");
  if (!element) return;

  element.textContent = message;
  element.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    element.classList.remove("show");
  }, 3500);
}

function emptyMessage(message) {
  return `<p class="empty-state">${escapeHTML(message)}</p>`;
}

async function requestJSON(url, options = {}) {
  const method = String(options.method || "GET").toUpperCase();

  const headers = {
    "Accept": "application/json",
    ...(options.headers || {})
  };

  const fetchOptions = {
    method,
    credentials: "same-origin",
    headers
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    fetchOptions.body = typeof options.body === "string"
      ? options.body
      : JSON.stringify(options.body);
  }

  const response = await fetch(url, fetchOptions);

  let data = {};

  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    const error = new Error(
      data.error || data.message || `Erro HTTP ${response.status}`
    );

    error.status = response.status;
    throw error;
  }

  return data;
}


/* =========================================================
   SESSÃO AUTENTICADA DO PROFESSOR
========================================================= */

async function loadTeacherSession() {
  try {
    const data = await requestJSON("/api/sessao");

    const usuario =
      data.usuario ||
      data.perfil ||
      data.user ||
      data;

    if (!usuario || typeof usuario !== "object") {
      throw new Error("Não foi possível identificar o professor.");
    }

    const tipo = String(
      usuario.tipo || usuario.role || usuario.perfil || ""
    ).toLowerCase();

    if (tipo && !tipo.includes("professor")) {
      toast("Esta área é exclusiva para professores.");
      window.location.href = "/";
      return false;
    }

    sessionProfile = {
      id: usuario.id || null,
      name:
        usuario.nome ||
        usuario.nome_completo ||
        usuario.name ||
        "Professor(a)",
      email: usuario.email || ""
    };

    updateHeader();
    return true;

  } catch (error) {
    console.error("Erro ao carregar sessão:", error);

    if (error.status === 401 || error.status === 403) {
      toast("Sua sessão expirou. Faça login novamente.");

      setTimeout(() => {
        window.location.href = "/";
      }, 1200);

      return false;
    }

    toast("Não foi possível carregar a sessão do professor.");
    return false;
  }
}

/* =========================================================
   CABEÇALHO E PERFIL
========================================================= */

function avatarFallback(name) {
  const initial = (name || "P").trim().charAt(0).toUpperCase() || "P";

  const accent = getComputedStyle(document.body)
    .getPropertyValue("--accent").trim() || "#8b3fc7";

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
      <rect width="100" height="100" rx="50" fill="${accent}"/>
      <text x="50" y="62" text-anchor="middle"
        font-size="48" font-family="Arial" fill="white">${initial}</text>
    </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function updateHeader() {
  const now = new Date();
  const hour = now.getHours();

  const greeting = hour < 12
    ? "Bom dia"
    : hour < 18
      ? "Boa tarde"
      : "Boa noite";

  const dayOfYear = Math.floor(
    (now - new Date(now.getFullYear(), 0, 0)) / 86400000
  );

  const name = sessionProfile.name || "Professor(a)";

  $("#page-title").textContent = `${greeting}, ${name.split(" ")[0]}!`;

  $("#page-subtitle").textContent =
    motivationalQuotes[dayOfYear % motivationalQuotes.length];

  $("#today-date").textContent = formatDate(now);
  $("#nome-mini").textContent = name;
  $("#profile-name-preview").textContent = name;

  $("#profile-name").value = name;
  $("#profile-email").value = sessionProfile.email || "";

  const photo = readStorage(STORAGE.photo, "") || avatarFallback(name);

  $("#avatar-mini").src = photo;
  $("#profile-avatar").src = photo;
}


/* =========================================================
   TURMAS — SELEÇÃO E DISPONIBILIDADE
========================================================= */

function renderSeries() {
  const grid = $("#series-grid");

  grid.hidden = false;

  grid.innerHTML = seriesData.map(series => `
    <button
      type="button"
      class="series-card"
      data-series="${escapeHTML(series.prefix)}">

      <strong>${escapeHTML(series.name)}</strong>

      <small>
        ${series.letters.map(letter =>
          `${series.prefix} ${letter}`).join(" · ")}
      </small>

      <span class="availability">Selecionar série →</span>
    </button>
  `).join("");

  $$("[data-series]").forEach(button => {
    button.addEventListener("click", () => {
      selectedSeries = button.dataset.series;
      renderClassChoices();
    });
  });
}


function renderClassChoices() {
  const series = seriesData.find(
    item => item.prefix === selectedSeries
  );

  if (!series) return;

  const container = $("#class-choices");

  container.hidden = false;
  $("#series-grid").hidden = false;

  container.innerHTML = `
    <h3>Selecione a turma — ${escapeHTML(series.name)}</h3>

    <div class="class-choices-list">
      ${series.letters.map(letter => {
        const className = `${series.prefix} ${letter}`;
        const selectable = availableClasses.has(className);
        const technical = technicalClasses.has(className);

        return `
          <button
            type="button"
            class="class-choice ${selectable ? "available" : ""}"
            data-class="${escapeHTML(className)}"
            ${selectable ? "" : "disabled"}>

            ${escapeHTML(className)}${technical ? " — Técnico" : ""}

            <small>
              ${className === "3º A"
                ? "Acessar estudantes e dados da turma"
                : className === "2º A"
                  ? "Consultar disponibilidade da turma"
                  : "Indisponível"}
            </small>
          </button>
        `;
      }).join("")}
    </div>

    <div id="class-availability-message"></div>
  `;

  $$("[data-class]", container).forEach(button => {
    button.addEventListener("click", async () => {
      const className = button.dataset.class;

      if (className === "2º A") {
        showUnavailableClass();
        return;
      }

      if (className === "3º A") {
        selectedClass = "3º A";

        await loadClassStudents("3º A");
      }
    });
  });
}


/* =========================================================
   TURMA 2º A — MENSAGEM DE TURMA SEM ESTUDANTES
========================================================= */

function showUnavailableClass() {
  const container = $("#class-choices");
  const message = $("#class-availability-message");

  if (!container || !message) return;

  selectedClass = "2º A";

  // Esconde os dados e as seleções anteriores.
  $("#overview-data").hidden = true;
  $("#student-detail").hidden = true;
  $("#series-grid").hidden = true;

  const heading = $("h3", container);
  const choicesList = $(".class-choices-list", container);

  if (heading) heading.hidden = true;
  if (choicesList) choicesList.hidden = true;

  // Exibe somente o cartão da turma e o botão de retorno.
  message.hidden = false;

  message.innerHTML = `
    <section class="class-unavailable-panel"
      style="
        box-sizing: border-box;
        width: 100%;
        min-height: 255px;
        padding: 18px 14px;
        border: 1px solid #292929;
        border-radius: 15px;
        background: #050505;
        color: #f1f1f1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: 10px;
      ">

      <h3 style="
        align-self: flex-start;
        margin: 0;
        color: #f1f1f1;
        font-size: 20px;
        font-weight: 700;
        text-align: left;
      ">
        2º A — Técnico
      </h3>

      <span style="
        align-self: flex-start;
        display: inline-block;
        padding: 4px 9px;
        border-radius: 20px;
        background: #252525;
        color: #e2e2e2;
        font-size: 13px;
        font-weight: 700;
      ">
        Nenhum aluno cadastrado
      </span>

      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="38"
        height="38"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#d0d0d0"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        style="margin-top: 12px; flex-shrink: 0;">

        <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
        <circle cx="10" cy="7" r="4"/>
        <path d="M20 21v-2a4 4 0 0 0-3-3.87"/>
        <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
      </svg>

      <h3 style="
        margin: 0;
        color: #f1f1f1;
        font-size: 18px;
        font-weight: 700;
        line-height: 1.35;
      ">
        Esta turma ainda não possui estudantes.
      </h3>

      <p style="
        max-width: 560px;
        margin: 0;
        color: #d0d0d0;
        font-size: 16px;
        line-height: 1.45;
      ">
        As informações acadêmicas serão exibidas quando houver
        cadastros vinculados a esta turma.
      </p>

      <button
        type="button"
        id="back-to-series"
        class="class-choice available"
        style="margin-top: 12px;">

        ← Voltar para selecionar outras turmas
      </button>

    </section>
  `;

  $("#back-to-series").addEventListener("click", () => {
    selectedSeries = "";

    // Fecha a mensagem e retorna à seleção de séries.
    container.hidden = true;
    $("#series-grid").hidden = false;

    $("#series-grid").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  });
}

/* =========================================================
   CARREGAMENTO REAL DOS ESTUDANTES
========================================================= */

async function loadClassStudents(className, options = {}) {
  const showOverview = options.showOverview !== false;
  const overview = $("#overview-data");

  // Ao carregar 3º A, restaura a área normal do painel.
  $("#series-grid").hidden = false;

  const container = $("#class-choices");
  if (container) {
    const heading = $("h3", container);
    const choicesList = $(".class-choices-list", container);

    if (heading) heading.hidden = false;
    if (choicesList) choicesList.hidden = false;
  }

  const availabilityMessage = $("#class-availability-message");

  if (availabilityMessage) {
    availabilityMessage.innerHTML = "";
    availabilityMessage.hidden = false;
  }

  overview.hidden = !showOverview;

  $("#overview-class-title").textContent =
    `Turma ${className}` +
    (technicalClasses.has(className)
      ? " — Técnico em Desenvolvimento de Sistemas"
      : "");

  students = [];
  selectedStudent = null;

  $("#student-detail").hidden = true;
  $("#student-results").innerHTML = emptyMessage("Carregando estudantes...");
  $("#class-count").textContent = "…";

  clearAcademicData();

  try {
    const data = await requestJSON(
      `/api/professor/alunos?turma=${encodeURIComponent(className)}`
    );

    if (!Array.isArray(data.alunos)) {
      throw new Error("O servidor não retornou uma lista válida de estudantes.");
    }

    students = data.alunos.map(aluno => ({
      // O UUID original do Supabase é preservado.
      id: String(aluno.id),

      name:
        aluno.nome ||
        aluno.nome_completo ||
        aluno.name ||
        "Estudante sem nome informado",

      ra: aluno.ra || "Não informado",
      email: aluno.email || "Não disponibilizado",
      turma: aluno.turma || className,

      // Ainda não existem registros acadêmicos integrados.
      components: [],
      recentAbsences: []
    }));

    renderClassData();
    renderStudentSearch();

    if (students.length === 0) {
      toast("Nenhum estudante cadastrado nesta turma.");
    } else {
      toast(`${students.length} estudante(s) carregado(s) com sucesso.`);
    }

    if (showOverview) {
      showOverviewTab("overview");

      overview.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }

  } catch (error) {
    console.error("Erro ao carregar estudantes:", error);

    students = [];

    renderClassData();
    renderStudentSearch();

    $("#class-grades-table").innerHTML = `
      <tr><td colspan="5">Não foi possível carregar os estudantes.</td></tr>
    `;

    toast("Erro ao consultar os estudantes. Verifique o servidor e tente novamente.");
  }
}

/* =========================================================
   DADOS ACADÊMICOS — SEM INFORMAÇÕES FICTÍCIAS
========================================================= */

function clearAcademicData() {
  const academicIds = [
    "class-average",
    "class-attendance",
    "class-absences",
    "attendance-total-absences",
    "attendance-total-lessons",
    "attendance-mean"
  ];

  academicIds.forEach(id => {
    const element = document.getElementById(id);
    if (element) element.textContent = "—";
  });

  const canvasIds = ["grade-chart", "pie-chart"];

  canvasIds.forEach(id => {
    const canvas = document.getElementById(id);
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  });

  $("#pie-legend").innerHTML = emptyMessage(
    "Os indicadores acadêmicos serão exibidos quando houver registros reais."
  );

  $("#class-attendance-table").innerHTML = `
    <tr><td colspan="4">Ainda não existem registros de frequência.</td></tr>
  `;

  $("#class-recent-absences").innerHTML = `
    <tr><td colspan="4">Ainda não existem registros de faltas.</td></tr>
  `;

  $("#class-report-table").innerHTML = `
    <tr><td colspan="6">Ainda não existem avaliações registradas.</td></tr>
  `;

  $("#class-grades-table").innerHTML = `
    <tr><td colspan="5">Ainda não existem notas registradas.</td></tr>
  `;
}

function renderClassData() {
  $("#class-count").textContent = String(students.length);

  // Não calcular médias, faltas ou presença sem dados acadêmicos.
  clearAcademicData();

  if (students.length > 0) {
    $("#class-grades-table").innerHTML = students.map(student => `
      <tr>
        <td>${escapeHTML(student.name)}</td>
        <td>—</td>
        <td>—</td>
        <td>—</td>
        <td>Não disponível</td>
      </tr>
    `).join("");
  } else {
    $("#class-grades-table").innerHTML = `
      <tr><td colspan="5">Nenhum estudante cadastrado nesta turma.</td></tr>
    `;
  }

  updateAcademicNotices();
}

function updateAcademicNotices() {
  const notices = $$(".demo-notice");

  notices.forEach(notice => {
    notice.textContent =
      "Os dados serão exibidos quando houver registros acadêmicos reais no sistema.";
  });

  const mutedTexts = [
    ["#overview-overview .chart-panel .muted",
      "Gráficos disponíveis após a integração dos registros acadêmicos."],
    ["#overview-attendance > .panel > .muted",
      "A frequência será apresentada após o registro das presenças e faltas."]
  ];

  mutedTexts.forEach(([selector, message]) => {
    const element = $(selector);
    if (element) element.textContent = message;
  });
}

function drawCharts() {
  // Não desenhar gráficos com números ilustrativos.
  if ($("#overview-data").hidden) return;

  const gradeCanvas = $("#grade-chart");
  const pieCanvas = $("#pie-chart");

  [gradeCanvas, pieCanvas].forEach(canvas => {
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  });
}

function showOverviewTab(tab) {
  $$("[data-overview-tab]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.overviewTab === tab
    );
  });

  $$(".overview-tab-panel").forEach(panel => {
    panel.hidden = panel.id !== `overview-${tab}`;
  });

  if (tab === "overview") {
    requestAnimationFrame(drawCharts);
  }
}

/* =========================================================
   PESQUISA E PERFIL INDIVIDUAL
   Esta área trabalha exclusivamente com estudantes do 3º A.
========================================================= */

function renderStudentSearch() {
  const query = ($("#student-search").value || "")
    .trim()
    .toLocaleLowerCase("pt-BR");

  if (!students.length) {
    $("#student-results").innerHTML = emptyMessage(
      "Ainda não há estudantes cadastrados no 3º A para consultar."
    );

    return;
  }

  const matches = students.filter(student =>
    student.name.toLocaleLowerCase("pt-BR").includes(query)
  );

  $("#student-results").innerHTML = matches.map(student => `
    <button
      class="student-card"
      type="button"
      data-open-id="${escapeHTML(student.id)}">

      <span class="student-initial">
        ${escapeHTML(student.name.charAt(0).toUpperCase())}
      </span>

      <span>
        <strong>${escapeHTML(student.name)}</strong>
        <small>Turma 3º A — Técnico</small>
      </span>

      <span class="student-open">Abrir perfil ↗</span>
    </button>
  `).join("") || emptyMessage(
    "Nenhum estudante encontrado com esse nome."
  );

  $$("[data-open-id]").forEach(button => {
    button.addEventListener("click", () => {
      openStudent(button.dataset.openId);
    });
  });
}

function openStudent(id) {
  const student = students.find(item => item.id === id);
  if (!student) return;

  selectedStudent = id;

  $("#student-detail").hidden = false;

  $("#detail-name").textContent = student.name;
  $("#detail-fullname").textContent = student.name;

  const classText =
    "Turma 3º A — Técnico em Desenvolvimento de Sistemas";

  $("#detail-class").textContent = classText;
  $("#detail-class-info").textContent = classText;

  $("#detail-ra").textContent = student.ra;
  $("#detail-email").textContent = student.email;

  $("#detail-average").textContent = "—";
  $("#detail-attendance").textContent = "—";
  $("#detail-absences").textContent = "—";

  renderStudentGrades(student);
  renderStudentAttendance(student);
  renderStudentReport(student);

  showStudentTab("overview");

  $("#student-detail").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function renderStudentGrades() {
  $("#detail-grade-table").innerHTML = `
    <tr>
      <td colspan="5">
        Ainda não existem notas registradas para este estudante.
      </td>
    </tr>
  `;
}

function renderStudentAttendance() {
  $("#detail-absence-count").textContent = "—";
  $("#detail-lesson-count").textContent = "Sem registros de aulas";
  $("#detail-presence-percent").textContent = "—";

  $("#student-attendance-table").innerHTML = `
    <tr>
      <td colspan="3">
        Ainda não existem registros de frequência.
      </td>
    </tr>
  `;

  $("#student-recent-absences").innerHTML = emptyMessage(
    "Nenhuma falta registrada até o momento."
  );
}

function renderStudentReport() {
  $("#detail-report-table").innerHTML = `
    <tr>
      <td colspan="11">
        O boletim estará disponível quando as avaliações forem integradas.
      </td>
    </tr>
  `;
}

function showStudentTab(tab) {
  $$("[data-student-tab]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.studentTab === tab
    );
  });

  $$(".student-tab-panel").forEach(panel => {
    panel.hidden = panel.id !== `student-${tab}`;
  });
}

$("#student-search").addEventListener("input", renderStudentSearch);

$("#close-student").addEventListener("click", () => {
  $("#student-detail").hidden = true;
  selectedStudent = null;
});

$$("[data-student-tab]").forEach(button => {
  button.addEventListener("click", () => {
    showStudentTab(button.dataset.studentTab);
  });
});

/* =========================================================
   NAVEGAÇÃO
========================================================= */

const pageTitles = {
  overview: ["Visão geral", "Acompanhe suas turmas."],
  students: ["Estudantes", "Pesquise pelo nome e abra o perfil individual."],
  calendar: ["Calendário", "Organize suas datas e lembretes."],
  classes: ["Minhas aulas", "Acompanhe os horários de aula."],
  notes: ["Bloco de notas", "Registre tarefas, anotações e lembretes."],
  chat: ["Comunicação", "Prepare mensagens e abra seus aplicativos de contato."],
  settings: ["Configurações", "Personalize a aparência e os dados exibidos."]
};

function navigate(page) {
  $$(".nav-item").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  $$(".page").forEach(section => {
    section.classList.toggle("active", section.id === `page-${page}`);
    section.hidden = section.id !== `page-${page}`;
  });

  if (page === "overview") {
    updateHeader();
  } else {
    $("#page-title").textContent = pageTitles[page][0];
    $("#page-subtitle").textContent = pageTitles[page][1];
  }

  if (page === "calendar") renderCalendar();
  if (page === "students") renderStudentSearch();
  if (page === "notes") renderNotes();
  if (page === "classes") renderLessons();
  if (page === "overview") requestAnimationFrame(drawCharts);

  window.scrollTo({ top: 0, behavior: "smooth" });
}

$$("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    navigate(button.dataset.page);
  });
});

$$("[data-overview-tab]").forEach(button => {
  button.addEventListener("click", () => {
    showOverviewTab(button.dataset.overviewTab);
  });
});

$("#change-class").addEventListener("click", () => {
  // Retorna à seleção de séries e turmas.
  $("#overview-data").hidden = true;
  $("#series-grid").hidden = false;
  $("#class-choices").hidden = true;

  selectedSeries = "";

  $("#series-grid").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
});

/* =========================================================
   FERIADOS E CALENDÁRIO
========================================================= */

function calculateEaster(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;

  return new Date(year, month - 1, day, 12);
}

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function getHolidays(year) {
  const result = {};

  const fixed = {
    "01-01": "Confraternização Universal",
    "04-21": "Tiradentes",
    "05-01": "Dia do Trabalho",
    "09-07": "Independência do Brasil",
    "10-12": "Nossa Senhora Aparecida",
    "11-02": "Finados",
    "11-15": "Proclamação da República",
    "11-20": "Dia Nacional de Zumbi e da Consciência Negra",
    "12-25": "Natal"
  };

  Object.entries(fixed).forEach(([md, name]) => {
    result[`${year}-${md}`] = name;
  });

  const easter = calculateEaster(year);

  result[dateKey(addDays(easter, -2))] = "Sexta-feira Santa";
  result[dateKey(addDays(easter, -48))] =
    "Carnaval — ponto facultativo em muitos locais";
  result[dateKey(addDays(easter, -47))] =
    "Carnaval — ponto facultativo em muitos locais";
  result[dateKey(addDays(easter, 60))] =
    "Corpus Christi — confirme o calendário local";

  return result;
}

function getCalendarEntries(date) {
  const reminderEntries = reminders
    .filter(item => item.date === date)
    .map(item => ({
      id: item.id,
      title: item.title,
      description: item.description || "",
      source: "calendar",
      completed: false
    }));

  const noteEntries = notes
    .filter(item => item.date === date)
    .map(item => ({
      id: item.id,
      title: item.title,
      description: item.description || "",
      source: "note",
      completed: Boolean(item.done)
    }));

  return [...reminderEntries, ...noteEntries];
}

function renderCalendar() {
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();
  const holidays = getHolidays(year);

  $("#calendar-month").textContent = selectedDate.toLocaleDateString(
    "pt-BR",
    { month: "long", year: "numeric" }
  );

  const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  let html = weekdays.map(day =>
    `<div class="calendar-weekday">${day}</div>`
  ).join("");

  const firstDay = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();
  const today = dateKey(new Date());

  for (let i = 0; i < firstDay; i++) {
    html += '<button class="calendar-day" disabled aria-hidden="true"></button>';
  }

  for (let day = 1; day <= totalDays; day++) {
    const key = dateKey(new Date(year, month, day, 12));
    const holiday = holidays[key];
    const entries = getCalendarEntries(key);

    const classes = [
      "calendar-day",
      key === today ? "today" : "",
      key === selectedCalendarDate ? "selected" : "",
      entries.length ? "has-reminder" : "",
      holiday ? "has-holiday" : ""
    ].filter(Boolean).join(" ");

    const labels = [];

    if (holiday) labels.push(holiday);
    if (entries.length) labels.push(`${entries.length} lembrete(s)`);

    html += `
      <button
        class="${classes}"
        type="button"
        data-calendar-date="${key}">

        <span class="day-number">${day}</span>
        <span class="day-label">${escapeHTML(labels.join(" · "))}</span>
      </button>
    `;
  }

  $("#calendar-grid").innerHTML = html;

  $$("[data-calendar-date]").forEach(button => {
    button.addEventListener("click", () => {
      selectedCalendarDate = button.dataset.calendarDate;
      $("#calendar-reminder-date").value = selectedCalendarDate;
      renderCalendar();
    });
  });

  $("#selected-date-label").textContent =
    `Data selecionada: ${formatDate(parseDate(selectedCalendarDate))}`;

  $("#calendar-reminder-date").value = selectedCalendarDate;

  renderCalendarReminders();
}

function renderCalendarReminders() {
  const year = parseDate(selectedCalendarDate).getFullYear();
  const holiday = getHolidays(year)[selectedCalendarDate];
  const entries = getCalendarEntries(selectedCalendarDate);

  let html = "";

  if (holiday) {
    html += `
      <article class="item-card">
        <div class="item-content">
          <h4>Feriado ou data especial: ${escapeHTML(holiday)}</h4>
          <p>Confirme a aplicação local no calendário da rede de ensino.</p>
        </div>
      </article>
    `;
  }

  html += entries.map(entry => `
    <article class="item-card ${entry.completed ? "done" : ""}">
      <div class="item-content">
        <h4>${escapeHTML(entry.title)}</h4>
        ${entry.description ? `<p>${escapeHTML(entry.description)}</p>` : ""}
        <small>
          ${entry.source === "note"
            ? "Origem: bloco de notas"
            : "Origem: calendário"}
          ${entry.completed ? " · Concluída" : ""}
        </small>
      </div>

      <div class="item-actions">
        ${entry.source === "note"
          ? `<button type="button" data-edit-calendar-note="${escapeHTML(entry.id)}">Editar anotação</button>`
          : `<button type="button" data-delete-calendar-reminder="${escapeHTML(entry.id)}">Excluir</button>`}
      </div>
    </article>
  `).join("");

  $("#calendar-reminder-list").innerHTML = html ||
    emptyMessage("Não há lembretes nem anotações com data para este dia.");

  $$("[data-edit-calendar-note]").forEach(button => {
    button.addEventListener("click", () => {
      const id = button.dataset.editCalendarNote;
      navigate("notes");
      editNote(id);
    });
  });

  $$("[data-delete-calendar-reminder]").forEach(button => {
    button.addEventListener("click", () => {
      reminders = reminders.filter(item =>
        item.id !== button.dataset.deleteCalendarReminder
      );

      saveStorage(STORAGE.reminders, reminders);
      renderCalendar();
      toast("Lembrete excluído.");
    });
  });
}

$("#calendar-reminder-form").addEventListener("submit", event => {
  event.preventDefault();

  const title = $("#calendar-reminder-title").value.trim();
  const date = $("#calendar-reminder-date").value;

  if (!title || !date) return;

  reminders.push({
    id: createId(),
    title,
    date,
    description: $("#calendar-reminder-description").value.trim()
  });

  saveStorage(STORAGE.reminders, reminders);

  selectedCalendarDate = date;

  $("#calendar-reminder-title").value = "";
  $("#calendar-reminder-description").value = "";

  renderCalendar();
  toast("Lembrete salvo e destacado no calendário.");
});

$("#prev-month").addEventListener("click", () => {
  selectedDate = new Date(
    selectedDate.getFullYear(),
    selectedDate.getMonth() - 1,
    1
  );

  renderCalendar();
});

$("#next-month").addEventListener("click", () => {
  selectedDate = new Date(
    selectedDate.getFullYear(),
    selectedDate.getMonth() + 1,
    1
  );

  renderCalendar();
});

/* =========================================================
   BLOCO DE NOTAS
========================================================= */

function refreshNoteViews() {
  saveStorage(STORAGE.notes, notes);
  renderNotes();
  renderCalendar();
}

function renderNotes() {
  $("#task-count").textContent = notes.filter(
    note => note.isTask && !note.done
  ).length;

  $("#notes-list").innerHTML = notes.map(note => `
    <article class="item-card ${note.done ? "done" : ""}">
      ${note.isTask ? `
        <input
          type="checkbox"
          aria-label="Concluir tarefa"
          data-toggle-note="${escapeHTML(note.id)}"
          ${note.done ? "checked" : ""}>
      ` : ""}

      <div class="item-content">
        <h4>${escapeHTML(note.title)}</h4>

        ${note.description
          ? `<p>${escapeHTML(note.description)}</p>`
          : ""}

        ${note.date
          ? `<small>📅 Lembrete: ${escapeHTML(formatDate(parseDate(note.date)))}</small>`
          : ""}

        <small>
          ${note.isTask
            ? (note.done ? "Tarefa concluída" : "Tarefa pendente")
            : "Anotação"}
          ${note.date ? " · Aparece no calendário" : ""}
        </small>
      </div>

      <div class="item-actions">
        <button type="button" data-edit-note="${escapeHTML(note.id)}">Editar</button>
        <button type="button" data-delete-note="${escapeHTML(note.id)}">Excluir</button>
      </div>
    </article>
  `).join("") || emptyMessage(
    "Você ainda não tem anotações. Crie uma acima."
  );

  $$("[data-toggle-note]").forEach(input => {
    input.addEventListener("change", () => {
      const note = notes.find(
        item => item.id === input.dataset.toggleNote
      );

      if (note) note.done = input.checked;

      refreshNoteViews();

      toast(note?.done
        ? "Tarefa concluída."
        : "Tarefa reaberta.");
    });
  });

  $$("[data-edit-note]").forEach(button => {
    button.addEventListener("click", () => {
      editNote(button.dataset.editNote);
    });
  });

  $$("[data-delete-note]").forEach(button => {
    button.addEventListener("click", () => {
      deleteNote(button.dataset.deleteNote);
    });
  });
}

$("#note-form").addEventListener("submit", event => {
  event.preventDefault();

  const id = $("#note-id").value;
  const previous = notes.find(note => note.id === id);

  const item = {
    id: id || createId(),
    title: $("#note-title").value.trim(),
    description: $("#note-description").value.trim(),
    date: $("#note-date").value,
    isTask: $("#note-is-task").checked,
    done: previous ? previous.done : false
  };

  if (!item.title) {
    toast("Digite um título para a anotação.");
    return;
  }

  if (id) {
    notes = notes.map(note => note.id === id ? item : note);
  } else {
    notes.unshift(item);
  }

  refreshNoteViews();
  resetNoteForm();

  toast(item.date
    ? "Anotação salva e data marcada no calendário."
    : "Anotação salva.");
});

function editNote(id) {
  const note = notes.find(item => item.id === id);
  if (!note) return;

  $("#note-id").value = note.id;
  $("#note-title").value = note.title;
  $("#note-description").value = note.description || "";
  $("#note-date").value = note.date || "";
  $("#note-is-task").checked = Boolean(note.isTask);

  $("#note-form-title").textContent = "Editar anotação ou tarefa";
  $("#cancel-note-edit").hidden = false;

  $("#note-form").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });

  $("#note-title").focus();
}

function resetNoteForm() {
  $("#note-form").reset();
  $("#note-id").value = "";

  $("#note-form-title").textContent = "Nova anotação ou tarefa";
  $("#cancel-note-edit").hidden = true;
}

function deleteNote(id) {
  const note = notes.find(item => item.id === id);
  if (!note) return;

  if (!confirm(`Deseja excluir a anotação "${note.title}"?`)) {
    return;
  }

  notes = notes.filter(item => item.id !== id);

  refreshNoteViews();
  toast("Anotação excluída e calendário atualizado.");
}

$("#cancel-note-edit").addEventListener("click", resetNoteForm);


/* =========================================================
   MINHAS AULAS — GRADE REAL DO SUPABASE
========================================================= */

function getPeriodTime(value) {
  return String(value || "").slice(0, 5);
}

function getPeriodMinutes(value) {
  const [hour, minute] = getPeriodTime(value).split(":").map(Number);
  return hour * 60 + minute;
}

function getPeriodTitle(period) {
  if (period.tipo_periodo === "aula") {
    return period.disciplina?.nome || "Disciplina não identificada";
  }

  return period.titulo ||
    (period.tipo_periodo === "intervalo"
      ? "Intervalo"
      : "Planejamento");
}

function getPeriodLabel(type) {
  const labels = {
    aula: "Aula",
    intervalo: "Intervalo",
    planejamento: "Planejamento"
  };

  return labels[type] || "Período";
}

function ensurePlansContainer() {
  const page = $("#page-classes");
  if (!page) return null;

  let container = $("#subject-plans-panel");

  if (!container) {
    container = document.createElement("section");
    container.id = "subject-plans-panel";
    container.className = "panel";

    container.innerHTML = `
      <h3>Planejamento das disciplinas</h3>
      <p class="muted">
        Conteúdos e atividades avaliativas cadastrados para a turma.
      </p>
      <div id="subject-plans-list"></div>
    `;

    page.appendChild(container);
  }

  return container;
}


function renderSubjectPlans() {
  const container = ensurePlansContainer();
  const list = $("#subject-plans-list");

  if (!container || !list) return;

  if (!plansLoaded) {
    list.innerHTML = emptyMessage(
      plansError || "Carregando planejamentos..."
    );
    return;
  }

  if (!subjectPlans || subjectPlans.length === 0) {
    list.innerHTML = emptyMessage(
      "Ainda não existem planejamentos cadastrados para esta turma."
    );
    return;
  }

  const sortedPlans = [...subjectPlans].sort((a, b) => {
    const nameA = a.disciplina?.nome || "";
    const nameB = b.disciplina?.nome || "";

    return nameA.localeCompare(nameB, "pt-BR");
  });

  list.className = "subject-plans-list";

  list.innerHTML = sortedPlans.map((plan, index) => {
    const subjectName =
      plan.disciplina?.nome || "Disciplina não identificada";

    const contentId = `subject-plan-content-${index}`;

    return `
      <article class="subject-plan-item">

        <button
          type="button"
          class="subject-plan-toggle"
          aria-expanded="false"
          aria-controls="${contentId}"
          data-toggle-plan="${index}"
        >
          <span class="subject-plan-name">
            ${escapeHTML(subjectName)}
          </span>

          <span
            class="subject-plan-chevron"
            aria-hidden="true"
          ></span>
        </button>

        <div
          class="subject-plan-content"
          id="${contentId}"
          hidden
        >
          <div class="subject-plan-section">
            <strong>Conteúdo programático</strong>

            <p>${escapeHTML(
              plan.conteudo || "Não informado"
            )}</p>
          </div>

          <div class="subject-plan-section">
            <strong>Atividade avaliativa</strong>

            <p>${escapeHTML(
              plan.atividade_avaliativa || "Não informada"
            )}</p>
          </div>
        </div>

      </article>
    `;
  }).join("");

  $$("[data-toggle-plan]", list).forEach(button => {
    button.addEventListener("click", () => {
      const contentId = button.getAttribute("aria-controls");
      const content = document.getElementById(contentId);

      if (!content) return;

      const isExpanded =
        button.getAttribute("aria-expanded") === "true";

      button.setAttribute(
        "aria-expanded",
        String(!isExpanded)
      );

      content.hidden = isExpanded;
    });
  });
}

async function loadAcademicSchedule() {
  scheduleLoaded = false;
  plansLoaded = false;

  scheduleError = "";
  plansError = "";

  renderLessons();
  renderSubjectPlans();

  const [scheduleResult, plansResult] = await Promise.allSettled([
    requestJSON("/api/professor/grade-horaria"),
    requestJSON("/api/professor/planejamentos")
  ]);

  if (scheduleResult.status === "fulfilled") {
    const data = scheduleResult.value;

    weeklyPeriods = Array.isArray(data.periodos)
      ? data.periodos
      : [];

    scheduleLoaded = true;
  } else {
    console.error(
      "Erro ao carregar grade horária:",
      scheduleResult.reason
    );

    weeklyPeriods = [];
    scheduleError = "Não foi possível carregar a grade horária.";
  }

  if (plansResult.status === "fulfilled") {
    const data = plansResult.value;

    subjectPlans = Array.isArray(data.planejamentos)
      ? data.planejamentos
      : [];

    plansLoaded = true;
  } else {
    console.error(
      "Erro ao carregar planejamentos:",
      plansResult.reason
    );

    subjectPlans = [];
    plansError = "Não foi possível carregar os planejamentos.";
  }

  renderLessons();
  renderSubjectPlans();
}

function renderLessons() {
  const input = $("#schedule-date");
  const list = $("#lesson-list");
  const status = $("#lesson-status");

  if (!input || !list || !status) return;

  if (!input.value) {
    input.value = dateKey(new Date());
  }

  if (!scheduleLoaded) {
    list.innerHTML = emptyMessage(
      scheduleError || "Carregando a grade horária real..."
    );

    status.textContent = "Aguardando os dados da grade horária.";
    return;
  }

  const chosenDate = parseDate(input.value);
  const today = dateKey(chosenDate) === dateKey(new Date());

  // JavaScript: domingo = 0.
  // Banco de dados: segunda = 1 até sexta = 5.
  const dayOfWeek = chosenDate.getDay();

  if (dayOfWeek === 0 || dayOfWeek === 6) {
    list.innerHTML = emptyMessage(
      "Não há períodos cadastrados para este dia da semana."
    );

    status.textContent =
      `Não há horários letivos cadastrados para ${formatDate(chosenDate)}.`;

    return;
  }

  const periods = weeklyPeriods
    .filter(period => Number(period.dia_semana) === dayOfWeek)
    .sort((a, b) =>
      getPeriodTime(a.hora_inicio).localeCompare(
        getPeriodTime(b.hora_inicio)
      )
    );

  if (periods.length === 0) {
    list.innerHTML = emptyMessage(
      "Não existem períodos cadastrados para este dia."
    );

    status.textContent = "Nenhum horário encontrado para esta data.";
    return;
  }

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  let currentPeriod = null;

  list.innerHTML = periods.map(period => {
    const start = getPeriodTime(period.hora_inicio);
    const end = getPeriodTime(period.hora_fim);

    const startMinutes = getPeriodMinutes(start);
    const endMinutes = getPeriodMinutes(end);

    const current = today &&
      currentMinutes >= startMinutes &&
      currentMinutes < endMinutes;

    const finished = today && currentMinutes >= endMinutes;

    if (current) currentPeriod = period;

    const title = getPeriodTitle(period);
    const typeLabel = getPeriodLabel(period.tipo_periodo);

    // Apenas aulas reais podem gerar notificações.
    if (
      today &&
      notificationEnabled &&
      period.tipo_periodo === "aula"
    ) {
      const elapsedSeconds =
        (now.getTime() -
          new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate(),
            Number(end.split(":")[0]),
            Number(end.split(":")[1])
          ).getTime()) / 1000;

      const alertKey = `${dateKey(now)}-${start}-${end}`;

      if (
        elapsedSeconds >= 0 &&
        elapsedSeconds <= 120 &&
        !notifiedLessons.has(alertKey)
      ) {
        notifiedLessons.add(alertKey);

        toast(`A aula de ${title} foi encerrada.`);

        if (
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          new Notification("Golden-Path — Aula encerrada", {
            body: `A aula de ${title} foi encerrada.`
          });
        }
      }
    }

    return `
      <article class="lesson-card
        ${current ? "current" : ""}
        ${finished ? "finished" : ""}">

        <div class="lesson-time">
          ${escapeHTML(start)} – ${escapeHTML(end)}

          <small>
            ${finished
              ? "Encerrado"
              : current
                ? "Em andamento"
                : typeLabel}
          </small>
        </div>

        <div>
          <strong>${escapeHTML(title)}</strong>
          <small>${escapeHTML(typeLabel)}</small>
        </div>

        <span>
          ${finished
            ? "✓"
            : current
              ? "● Agora"
              : typeLabel}
        </span>
      </article>
    `;
  }).join("");

  if (!today) {
    status.textContent =
      `Grade semanal da turma 3º A para ${formatDate(chosenDate)}.`;
  } else if (currentPeriod) {
    const title = getPeriodTitle(currentPeriod);
    const end = getPeriodTime(currentPeriod.hora_fim);

    status.textContent =
      `${title} em andamento. Término previsto às ${end}.`;
  } else {
    status.textContent =
      "Nenhuma aula ou período está em andamento neste horário.";
  }
}

$("#schedule-date").addEventListener("change", renderLessons);

$("#schedule-notification").addEventListener("click", async () => {
  if (!("Notification" in window)) {
    toast("Este navegador não oferece suporte a notificações.");
    return;
  }

  try {
    const permission = await Notification.requestPermission();

    if (permission === "granted") {
      notificationEnabled = true;
      toast("Notificações de fim de aula ativadas.");
    } else {
      notificationEnabled = false;
      toast("A permissão para notificações não foi concedida.");
    }
  } catch (error) {
    console.error("Erro nas notificações:", error);
    toast("Não foi possível ativar as notificações.");
  }

  renderLessons();
});

/* =========================================================
   COMUNICAÇÃO — E-MAIL, TEAMS E WHATSAPP
========================================================= */

$("#email-form").addEventListener("submit", event => {
  event.preventDefault();

  const to = $("#email-to").value.trim();
  const subject = $("#email-subject").value.trim();
  const body = $("#email-body").value.trim();

  window.location.href =
    `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

/* =========================================================
   CONFIGURAÇÕES VISUAIS
========================================================= */

function hexToRgb(hex) {
  const value = hex.replace("#", "");

  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16)
  };
}

function applyTheme(theme) {
  const light = theme === "light" ||
    (
      theme === "device" &&
      window.matchMedia("(prefers-color-scheme: light)").matches
    );

  document.body.classList.toggle("theme-light", light);
}

function applyAccent(color) {
  document.documentElement.style.setProperty("--accent", color);

  const rgb = hexToRgb(color);

  document.documentElement.style.setProperty(
    "--accent-rgb",
    `${rgb.r},${rgb.g},${rgb.b}`
  );

  $$("[data-color]").forEach(button => {
    button.classList.toggle(
      "selected",
      button.dataset.color === color
    );
  });

  const names = {
    "#8b3fc7": "roxo",
    "#2f9e55": "verde",
    "#e6b91e": "amarelo",
    "#ed8427": "laranja",
    "#65c9ef": "azul claro",
    "#2256b5": "azul escuro",
    "#d93434": "vermelho",
    "#e66caa": "rosa",
    "#805334": "marrom"
  };

  $("#color-name").textContent =
    `Cor selecionada: ${names[color] || color}`;
}

const savedTheme = localStorage.getItem(STORAGE.theme) || "device";

$("#theme-select").value = savedTheme;
applyTheme(savedTheme);

$("#theme-select").addEventListener("change", () => {
  localStorage.setItem(STORAGE.theme, $("#theme-select").value);
  applyTheme($("#theme-select").value);

  requestAnimationFrame(drawCharts);
  renderCalendar();
});

const savedAccent =
  localStorage.getItem(STORAGE.accent) || "#8b3fc7";

applyAccent(savedAccent);

$$("[data-color]").forEach(button => {
  button.addEventListener("click", () => {
    localStorage.setItem(STORAGE.accent, button.dataset.color);

    applyAccent(button.dataset.color);

    requestAnimationFrame(drawCharts);
    renderCalendar();
  });
});

const savedFont = localStorage.getItem(STORAGE.font) || "normal";

$("#font-size-select").value = savedFont;
document.body.classList.add(`font-${savedFont}`);

$("#font-size-select").addEventListener("change", () => {
  document.body.classList.remove(
    "font-normal",
    "font-large",
    "font-larger"
  );

  const font = $("#font-size-select").value;

  document.body.classList.add(`font-${font}`);
  localStorage.setItem(STORAGE.font, font);
});

/* O nome e o e-mail oficiais vêm da sessão autenticada. */
$("#profile-form").addEventListener("submit", event => {
  event.preventDefault();

  updateHeader();

  toast(
    "Nome e e-mail são obtidos do cadastro autenticado. Para alterá-los, será necessário atualizar o cadastro."
  );
});

$("#profile-photo").addEventListener("change", event => {
  const file = event.target.files?.[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    toast("Selecione um arquivo de imagem.");
    return;
  }

  if (file.size > 2 * 1024 * 1024) {
    toast("Escolha uma imagem de até 2 MB.");
    event.target.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    saveStorage(STORAGE.photo, reader.result);
    updateHeader();
    toast("Foto atualizada neste navegador.");
  };

  reader.readAsDataURL(file);
});

/* =========================================================
   INICIALIZAÇÃO
========================================================= */

async function init() {
  renderSeries();

  renderStudentSearch();
  renderCalendar();
  renderNotes();
  renderLessons();

  showOverviewTab("overview");

  updateAcademicNotices();

  window.addEventListener("resize", () => {
    requestAnimationFrame(drawCharts);
  });

  window.matchMedia(
    "(prefers-color-scheme: light)"
  ).addEventListener?.("change", () => {
    if ($("#theme-select").value === "device") {
      applyTheme("device");
    }
  });

  setInterval(renderLessons, 15000);

  const authenticated = await loadTeacherSession();

  if (!authenticated) return;

  // Carrega a grade horária e os planejamentos reais.
  await loadAcademicSchedule();

  /*
    A consulta inicial carrega somente estudantes do 3º A.
    showOverview: false impede abrir ou deslocar a visão geral.
    A aba Estudantes nunca consulta nem exibe o 2º A.
  */

  selectedClass = "3º A";

  await loadClassStudents("3º A", {
    showOverview: false
  });
}


/* =========================================================
   GOLDEN-PATH — DADOS ACADÊMICOS INDIVIDUAIS
   Dados gerados automaticamente para cada estudante do 3º A.
   A identificação é baseada no UUID, mantendo os resultados
   consistentes entre atualizações da página.
========================================================= */

const ACADEMIC_CONFIG = {
  periods: [1, 2, 3],
  lessonsPerSubject: 24,

  fallbackSubjects: [
    "Inteligência Artificial",
    "Modelagem e Desenvolvimento de Banco de Dados",
    "Programação Back-End",
    "Programação Front-End",
    "Programação Mobile",
    "Projeto Multidisciplinar em Desenvolvimento de Sistemas",
    "Versionamento de Código e Sistemas de Mensageria"
  ]
};

let academicReady = false;
let classAcademicSummary = null;

/* =========================================================
   GERAÇÃO CONSISTENTE DOS DADOS
========================================================= */

function academicHash(value) {
  let hash = 2166136261;

  for (const character of String(value)) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function academicNumber(seed, min, max) {
  return min + (
    academicHash(seed) % (max - min + 1)
  );
}

function academicGrade(seed) {
  return academicNumber(seed, 55, 100) / 10;
}

function academicFormat(value) {
  if (!Number.isFinite(Number(value))) return "—";

  return Number(value)
    .toFixed(1)
    .replace(".", ",");
}

function academicAverage(values) {
  const valid = values.filter(value =>
    Number.isFinite(value)
  );

  if (!valid.length) return null;

  return valid.reduce((sum, value) => sum + value, 0) /
    valid.length;
}

function academicPercent(part, total) {
  if (!total) return 0;

  return (part / total) * 100;
}

/* Utiliza as disciplinas cadastradas no Supabase.
   Caso ainda não existam planejamentos, utiliza as
   sete disciplinas técnicas do 3º A. */

function getAcademicSubjects() {
  const names = subjectPlans
    .map(plan => plan.disciplina?.nome)
    .filter(Boolean);

  const unique = [...new Set(names)];

  return unique.length
    ? unique
    : [...ACADEMIC_CONFIG.fallbackSubjects];
}

/* =========================================================
   DADOS INDIVIDUAIS DE CADA ESTUDANTE
========================================================= */

function generateStudentAcademicData(student, subjects) {
  const studentId = student.id || student.name;

  const grades = subjects.map((subject, subjectIndex) => {
    const periods = ACADEMIC_CONFIG.periods.map(period => {
      const seed =
        `${studentId}|${subject}|bimestre-${period}`;

      return {
        period,
        value: academicGrade(seed)
      };
    });

    const average = academicAverage(
      periods.map(item => item.value)
    );

    const lessons = ACADEMIC_CONFIG.lessonsPerSubject;

    const absences = academicNumber(
      `${studentId}|${subject}|faltas`,
      0,
      4
    );

    const attendance = {
      lessons,
      absences,
      presences: lessons - absences,
      percentage: academicPercent(
        lessons - absences,
        lessons
      )
    };

    const recentAbsences = [];

    for (let index = 0; index < absences; index++) {
      const offset = academicNumber(
        `${studentId}|${subject}|data-${index}`,
        1,
        55
      );

      recentAbsences.push({
        date: dateKey(
          addDays(new Date(), -offset)
        ),
        subject,
        lessons: 1
      });
    }

    return {
      name: subject,
      index: subjectIndex,
      periods,
      average,
      attendance,
      recentAbsences
    };
  });

  const allGrades = grades.flatMap(component =>
    component.periods.map(period => period.value)
  );

  const totalLessons = grades.reduce(
    (sum, component) =>
      sum + component.attendance.lessons,
    0
  );

  const totalAbsences = grades.reduce(
    (sum, component) =>
      sum + component.attendance.absences,
    0
  );

  const recentAbsences = grades
    .flatMap(component =>
      component.recentAbsences.map(item => ({
        ...item,
        studentName: student.name
      }))
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  return {
    grades,
    average: academicAverage(allGrades),
    totalLessons,
    totalAbsences,
    totalPresences: totalLessons - totalAbsences,
    attendance: academicPercent(
      totalLessons - totalAbsences,
      totalLessons
    ),
    recentAbsences
  };
}

/* Atualiza os dados de todos os estudantes carregados.
   Novos estudantes recebem seus próprios dados automaticamente. */

function buildAcademicData() {
  academicReady = false;
  classAcademicSummary = null;

  const subjects = getAcademicSubjects();

  students.forEach(student => {
    student.academic = generateStudentAcademicData(
      student,
      subjects
    );

    student.components = student.academic.grades;
  });

  const allGrades = students.flatMap(student =>
    student.academic.grades.flatMap(component =>
      component.periods.map(period => period.value)
    )
  );

  const totalLessons = students.reduce(
    (sum, student) =>
      sum + student.academic.totalLessons,
    0
  );

  const totalAbsences = students.reduce(
    (sum, student) =>
      sum + student.academic.totalAbsences,
    0
  );

  classAcademicSummary = {
    subjects,
    totalStudents: students.length,
    average: academicAverage(allGrades),
    totalLessons,
    totalAbsences,
    totalPresences: totalLessons - totalAbsences,
    attendance: academicPercent(
      totalLessons - totalAbsences,
      totalLessons
    )
  };

  academicReady = true;
}

/* =========================================================
   CÁLCULOS INDIVIDUAIS
========================================================= */

function getStudentPeriodAverage(student, period) {
  const values = (student.academic?.grades || [])
    .map(component =>
      component.periods.find(
        item => item.period === period
      )?.value
    )
    .filter(Number.isFinite);

  return academicAverage(values);
}

function getClassSubjectAverage(subjectIndex, period) {
  const values = students
    .map(student => {
      const component =
        student.academic?.grades[subjectIndex];

      return component?.periods.find(
        item => item.period === period
      )?.value;
    })
    .filter(Number.isFinite);

  return academicAverage(values);
}

/* =========================================================
   VISÃO GERAL DA TURMA
========================================================= */

renderClassData = function () {
  clearAcademicData();

  $("#class-count").textContent = String(students.length);

  const countDescription = $("#class-count")
    ?.parentElement
    ?.querySelector("small");

  if (countDescription) {
    countDescription.textContent =
      "Estudantes cadastrados no 3º A";
  }

  if (!students.length) {
    $("#class-average").textContent = "—";
    $("#class-attendance").textContent = "—";
    $("#class-absences").textContent = "—";

    $("#class-grades-table").innerHTML = `
      <tr>
        <td colspan="5">
          Nenhum estudante cadastrado nesta turma.
        </td>
      </tr>
    `;

    updateAcademicNotices();
    return;
  }

  buildAcademicData();

  const summary = classAcademicSummary;

  $("#class-average").textContent =
    academicFormat(summary.average);

  $("#class-attendance").textContent =
    `${academicFormat(summary.attendance)}%`;

  $("#class-absences").textContent =
    String(summary.totalAbsences);

  $("#class-grades-table").innerHTML =
    students.map(student => {
      const first = getStudentPeriodAverage(student, 1);
      const second = getStudentPeriodAverage(student, 2);
      const third = getStudentPeriodAverage(student, 3);

      const partial = academicAverage([
        first,
        second,
        third
      ]);

      return `
        <tr>
          <td>${escapeHTML(student.name)}</td>
          <td>${academicFormat(first)}</td>
          <td>${academicFormat(second)}</td>
          <td>${academicFormat(third)}</td>
          <td>
            <strong>${academicFormat(partial)}</strong>
          </td>
        </tr>
      `;
    }).join("");

  renderAcademicAttendance();
  renderAcademicClassReport();
  renderAcademicRecentAbsences();

  updateAcademicNotices();

  requestAnimationFrame(drawCharts);
};

/* =========================================================
   FREQUÊNCIA DA TURMA
========================================================= */

function renderAcademicAttendance() {
  if (!classAcademicSummary) return;

  const summary = classAcademicSummary;

  $("#attendance-total-absences").textContent =
    String(summary.totalAbsences);

  $("#attendance-total-lessons").textContent =
    String(summary.totalLessons);

  $("#attendance-mean").textContent =
    `${academicFormat(summary.attendance)}%`;

  $("#class-attendance-table").innerHTML =
    summary.subjects.map((subject, index) => {
      const components = students
        .map(student =>
          student.academic.grades[index]
        )
        .filter(Boolean);

      const lessons = components.reduce(
        (sum, component) =>
          sum + component.attendance.lessons,
        0
      );

      const absences = components.reduce(
        (sum, component) =>
          sum + component.attendance.absences,
        0
      );

      const percentage = academicPercent(
        lessons - absences,
        lessons
      );

      return `
        <tr>
          <td>${escapeHTML(subject)}</td>
          <td>${absences}</td>
          <td>${lessons}</td>
          <td>${academicFormat(percentage)}%</td>
        </tr>
      `;
    }).join("") || `
      <tr>
        <td colspan="4">Nenhum registro encontrado.</td>
      </tr>
    `;
}

/* =========================================================
   FALTAS RECENTES DA TURMA
========================================================= */

function renderAcademicRecentAbsences() {
  const events = students
    .flatMap(student =>
      student.academic?.recentAbsences || []
    )
    .sort((a, b) =>
      b.date.localeCompare(a.date)
    )
    .slice(0, 12);

  $("#class-recent-absences").innerHTML =
    events.map(event => `
      <tr>
        <td>
          ${escapeHTML(
            formatDate(parseDate(event.date))
          )}
        </td>

        <td>${escapeHTML(event.studentName)}</td>

        <td>${event.lessons}</td>

        <td>${escapeHTML(event.subject)}</td>
      </tr>
    `).join("") || `
      <tr>
        <td colspan="4">Nenhum registro encontrado.</td>
      </tr>
    `;
}

/* =========================================================
   BOLETIM DA TURMA
========================================================= */

function renderAcademicClassReport() {
  if (!classAcademicSummary) return;

  $("#class-report-table").innerHTML =
    classAcademicSummary.subjects
      .map((subject, index) => {
        const first = getClassSubjectAverage(index, 1);
        const second = getClassSubjectAverage(index, 2);
        const third = getClassSubjectAverage(index, 3);

        return `
          <tr>
            <td>${escapeHTML(subject)}</td>
            <td>${academicFormat(first)}</td>
            <td>${academicFormat(second)}</td>
            <td>${academicFormat(third)}</td>
            <td>—</td>
            <td>—</td>
          </tr>
        `;
      }).join("") || `
        <tr>
          <td colspan="6">Nenhum componente disponível.</td>
        </tr>
      `;
}

/* =========================================================
   PERFIL INDIVIDUAL — NOTAS
========================================================= */

renderStudentGrades = function (student) {
  if (!student?.academic) {
    $("#detail-grade-table").innerHTML = `
      <tr>
        <td colspan="5">Dados acadêmicos indisponíveis.</td>
      </tr>
    `;
    return;
  }

  const first = getStudentPeriodAverage(student, 1);
  const second = getStudentPeriodAverage(student, 2);
  const third = getStudentPeriodAverage(student, 3);

  const partial = academicAverage([
    first,
    second,
    third
  ]);

  $("#detail-average").textContent =
    academicFormat(partial);

  $("#detail-grade-table").innerHTML =
    student.academic.grades.map(component => {
      const grade1 = component.periods.find(
        item => item.period === 1
      )?.value;

      const grade2 = component.periods.find(
        item => item.period === 2
      )?.value;

      const grade3 = component.periods.find(
        item => item.period === 3
      )?.value;

      return `
        <tr>
          <td>${escapeHTML(component.name)}</td>
          <td>${academicFormat(grade1)}</td>
          <td>${academicFormat(grade2)}</td>
          <td>${academicFormat(grade3)}</td>
          <td>
            <strong>
              ${academicFormat(component.average)}
            </strong>
          </td>
        </tr>
      `;
    }).join("");
};

/* =========================================================
   PERFIL INDIVIDUAL — FREQUÊNCIA
========================================================= */

renderStudentAttendance = function (student) {
  if (!student?.academic) return;

  const academic = student.academic;

  $("#detail-absence-count").textContent =
    String(academic.totalAbsences);

  $("#detail-lesson-count").textContent =
    `${academic.totalLessons} aulas contabilizadas`;

  $("#detail-presence-percent").textContent =
    `${academicFormat(academic.attendance)}%`;

  $("#detail-attendance").textContent =
    `${academicFormat(academic.attendance)}%`;

  $("#detail-absences").textContent =
    String(academic.totalAbsences);

  $("#student-attendance-table").innerHTML =
    academic.grades.map(component => `
      <tr>
        <td>${escapeHTML(component.name)}</td>
        <td>${component.attendance.absences}</td>
        <td>
          ${academicFormat(
            component.attendance.percentage
          )}%
        </td>
      </tr>
    `).join("");

  const recent = academic.recentAbsences.slice(0, 8);

  $("#student-recent-absences").innerHTML =
    recent.map(item => `
      <div class="recent-absence-row">
        <span class="recent-absence-date">
          ${escapeHTML(
            formatDate(parseDate(item.date))
          )}
        </span>

        <strong>${escapeHTML(item.subject)}</strong>

        <small>
          ${item.lessons} falta(s)
        </small>
      </div>
    `).join("") || emptyMessage(
      "Nenhuma falta registrada."
    );
};

/* =========================================================
   PERFIL INDIVIDUAL — BOLETIM
========================================================= */

renderStudentReport = function (student) {
  if (!student?.academic) return;

  $("#detail-report-table").innerHTML =
    student.academic.grades.map((component, index) => {
      const first = component.periods.find(
        item => item.period === 1
      )?.value;

      const second = component.periods.find(
        item => item.period === 2
      )?.value;

      const third = component.periods.find(
        item => item.period === 3
      )?.value;

      const classFirst =
        getClassSubjectAverage(index, 1);

      const classSecond =
        getClassSubjectAverage(index, 2);

      const classThird =
        getClassSubjectAverage(index, 3);

      return `
        <tr>
          <td>${escapeHTML(component.name)}</td>
          <td>${academicFormat(first)}</td>
          <td>${academicFormat(classFirst)}</td>
          <td>${academicFormat(second)}</td>
          <td>${academicFormat(classSecond)}</td>
          <td>${academicFormat(third)}</td>
          <td>${academicFormat(classThird)}</td>
          <td>—</td>
          <td>—</td>
          <td>—</td>
          <td>—</td>
        </tr>
      `;
    }).join("");
};

/* =========================================================
   TEXTOS E AVISOS DO PAINEL
========================================================= */

updateAcademicNotices = function () {
  $$(".demo-notice").forEach(notice => {
    notice.textContent =
      "Acompanhamento acadêmico da turma.";
  });

  const chartDescription =
    $("#overview-overview .chart-panel .muted");

  if (chartDescription) {
    chartDescription.textContent =
      "Desempenho dos estudantes por média geral.";
  }

  const pieDescription =
    $("#overview-overview .summary-chart-panel .muted");

  if (pieDescription) {
    pieDescription.textContent =
      "Distribuição de presenças e faltas da turma.";
  }

  const attendanceDescription =
    $("#overview-attendance > .panel > .muted");

  if (attendanceDescription) {
    attendanceDescription.textContent =
      "Frequência por componente curricular.";
  }
};

/* =========================================================
   PREPARAÇÃO DOS GRÁFICOS
========================================================= */

function prepareAcademicCanvas(canvas) {
  if (!canvas) return null;

  const rect = canvas.getBoundingClientRect();

  const width = Math.max(280, rect.width || 600);
  const height = 260;
  const ratio = window.devicePixelRatio || 1;

  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = "100%";
  canvas.style.height = `${height}px`;

  const context = canvas.getContext("2d");

  context.setTransform(
    ratio,
    0,
    0,
    ratio,
    0,
    0
  );

  return { context, width, height };
}

/* =========================================================
   GRÁFICO DE DESEMPENHO
========================================================= */

drawCharts = function () {
  if (
    $("#overview-data").hidden ||
    !academicReady ||
    !classAcademicSummary
  ) {
    return;
  }

  const gradeSetup = prepareAcademicCanvas(
    $("#grade-chart")
  );

  const pieSetup = prepareAcademicCanvas(
    $("#pie-chart")
  );

  if (!gradeSetup || !pieSetup) return;

  drawAcademicGradeChart(gradeSetup);
  drawAcademicPieChart(pieSetup);
};

function drawAcademicGradeChart({
  context,
  width,
  height
}) {
  const ctx = context;

  const values = students.map(student => ({
    name: student.name,
    value: student.academic.average
  }));

  ctx.clearRect(0, 0, width, height);

  const padding = {
    top: 20,
    right: 18,
    bottom: 55,
    left: 38
  };

  const chartWidth =
    width - padding.left - padding.right;

  const chartHeight =
    height - padding.top - padding.bottom;

  ctx.font = "11px Arial";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";

  for (let value = 0; value <= 10; value += 2) {
    const y = padding.top + chartHeight -
      (value / 10) * chartHeight;

    ctx.strokeStyle = "rgba(150,150,150,0.22)";
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();

    ctx.fillStyle = getComputedStyle(document.body)
      .getPropertyValue("--muted").trim() || "#c3bacb";

    ctx.fillText(
      String(value),
      padding.left - 9,
      y
    );
  }

  if (!values.length) return;

  const slot = chartWidth / values.length;
  const barWidth = Math.min(34, slot * 0.58);

  values.forEach((item, index) => {
    const value = item.value || 0;

    const barHeight =
      (value / 10) * chartHeight;

    const x = padding.left + slot * index +
      (slot - barWidth) / 2;

    const y =
      padding.top + chartHeight - barHeight;

    ctx.fillStyle = getComputedStyle(
      document.documentElement
    ).getPropertyValue("--accent").trim() || "#8b3fc7";

    ctx.beginPath();
    ctx.roundRect(x, y, barWidth, barHeight, 5);
    ctx.fill();

    ctx.fillStyle = getComputedStyle(document.body)
      .getPropertyValue("--text").trim() || "#f7f5f9";

    ctx.textAlign = "center";
    ctx.font = "bold 10px Arial";

    ctx.fillText(
      academicFormat(value),
      x + barWidth / 2,
      y - 9
    );

    ctx.save();

    ctx.translate(
      x + barWidth / 2,
      height - 12
    );

    ctx.rotate(-Math.PI / 5);

    ctx.font = "10px Arial";
    ctx.textAlign = "right";

    ctx.fillStyle = getComputedStyle(document.body)
      .getPropertyValue("--muted").trim() || "#c3bacb";

    const shortName = item.name.length > 15
      ? `${item.name.slice(0, 14)}…`
      : item.name;

    ctx.fillText(shortName, 0, 0);

    ctx.restore();
  });
}

/* =========================================================
   GRÁFICO DE PRESENÇAS E FALTAS
========================================================= */

function drawAcademicPieChart({
  context,
  width,
  height
}) {
  const ctx = context;
  const summary = classAcademicSummary;

  ctx.clearRect(0, 0, width, height);

  const total = summary.totalLessons;
  const presences = summary.totalPresences;
  const absences = summary.totalAbsences;

  const centerX = width / 2;
  const centerY = 125;

  const radius = Math.min(82, width * 0.19);
  const lineWidth = 25;

  const presenceAngle = total
    ? (presences / total) * Math.PI * 2
    : 0;

  const startAngle = -Math.PI / 2;

  ctx.lineWidth = lineWidth;
  ctx.lineCap = "butt";

  ctx.beginPath();
  ctx.strokeStyle = "rgba(150,150,150,0.22)";

  ctx.arc(
    centerX,
    centerY,
    radius,
    0,
    Math.PI * 2
  );

  ctx.stroke();

  if (total > 0) {
    ctx.beginPath();

    ctx.strokeStyle = getComputedStyle(
      document.documentElement
    ).getPropertyValue("--accent").trim() || "#8b3fc7";

    ctx.arc(
      centerX,
      centerY,
      radius,
      startAngle,
      startAngle + presenceAngle
    );

    ctx.stroke();

    ctx.beginPath();
    ctx.strokeStyle = "#d98b43";

    ctx.arc(
      centerX,
      centerY,
      radius,
      startAngle + presenceAngle,
      startAngle + Math.PI * 2
    );

    ctx.stroke();
  }

  ctx.fillStyle = getComputedStyle(document.body)
    .getPropertyValue("--text").trim() || "#f7f5f9";

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 22px Arial";

  ctx.fillText(
    `${academicFormat(summary.attendance)}%`,
    centerX,
    centerY - 4
  );

  ctx.font = "11px Arial";

  ctx.fillStyle = getComputedStyle(document.body)
    .getPropertyValue("--muted").trim() || "#c3bacb";

  ctx.fillText(
    "presença",
    centerX,
    centerY + 19
  );

  $("#pie-legend").innerHTML = `
    <div class="pie-legend-item">
      <span
        class="pie-legend-color"
        style="background:var(--accent)">
      </span>

      <span class="pie-legend-name">
        Presenças
      </span>

      <strong class="pie-legend-value">
        ${presences}
        (${academicFormat(
          academicPercent(presences, total)
        )}%)
      </strong>
    </div>

    <div class="pie-legend-item">
      <span
        class="pie-legend-color"
        style="background:#d98b43">
      </span>

      <span class="pie-legend-name">
        Faltas
      </span>

      <strong class="pie-legend-value">
        ${absences}
        (${academicFormat(
          academicPercent(absences, total)
        )}%)
      </strong>
    </div>
  `;
}

init();