
require("dotenv").config();

const express = require("express");
const path = require("path");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const port = process.env.PORT || 3000;

// ======================================================
// CAMINHOS DAS PASTAS
// ======================================================

const pastaLogin = __dirname;
const pastaProjeto = path.resolve(__dirname, "..");
const pastaAluno = path.join(pastaProjeto, "Código_Aluno");
const pastaProfessor = path.join(pastaProjeto, "Código_Professor");

// Turmas que o professor pode consultar.
const TURMAS_PERMITIDAS = ["3º A", "2º A"];

// Todo novo estudante é cadastrado nesta turma.
const TURMA_NOVOS_ESTUDANTES = "3º A";

app.use(express.json({ limit: "20kb" }));

// ======================================================
// ARQUIVOS ESTÁTICOS
// ======================================================

// Arquivos da tela de login.
app.use(express.static(pastaLogin));

// Arquivos do painel do estudante.
app.use("/aluno", express.static(pastaAluno));

// Arquivos do painel do professor.
app.use("/professor", express.static(pastaProfessor));

// Caminhos explícitos para o CSS e JS do professor.
// O HTML deve utilizar /professor/style.css e
// /professor/script.js.
app.get("/professor/style.css", (req, res) => {
    res.sendFile(path.join(pastaProfessor, "style.css"));
});

app.get("/professor/script.js", (req, res) => {
    res.sendFile(path.join(pastaProfessor, "script.js"));
});

// ======================================================
// CONFIGURAÇÃO DO SUPABASE
// ======================================================

const {
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_SERVICE_ROLE_KEY
} = process.env;

if (
    !SUPABASE_URL ||
    !SUPABASE_PUBLISHABLE_KEY ||
    !SUPABASE_SERVICE_ROLE_KEY
) {
    throw new Error(
        "Configure as variáveis do Supabase no arquivo .env."
    );
}

const supabaseAuth = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
        auth: {
            autoRefreshToken: false,
            persistSession: false
        }
    }
);

const supabaseAdmin = createClient(
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
    {
        auth: {
            autoRefreshToken: false,
            persistSession: false
        }
    }
);

// ======================================================
// CONFIGURAÇÃO DAS SESSÕES
// ======================================================

const sessoes = new Map();

const DURACAO_SESSAO = 8 * 60 * 60 * 1000;
const COOKIE_SESSAO = "golden_path_session";

// ======================================================
// FUNÇÕES AUXILIARES
// ======================================================

function limparDocumento(valor) {
    return String(valor || "").replace(/\D/g, "");
}

function normalizarTipo(valor) {
    const tipo = String(valor || "").trim().toUpperCase();

    if (tipo === "ESTUDANTE" || tipo === "ALUNO") {
        return "aluno";
    }

    if (tipo === "PROFESSOR") {
        return "professor";
    }

    return null;
}

function validarCPF(cpf) {
    cpf = limparDocumento(cpf);

    if (
        !/^\d{11}$/.test(cpf) ||
        /^(\d)\1{10}$/.test(cpf)
    ) {
        return false;
    }

    let soma = 0;

    for (let i = 0; i < 9; i++) {
        soma += Number(cpf[i]) * (10 - i);
    }

    let digito = (soma * 10) % 11;

    if (digito === 10) {
        digito = 0;
    }

    if (digito !== Number(cpf[9])) {
        return false;
    }

    soma = 0;

    for (let i = 0; i < 10; i++) {
        soma += Number(cpf[i]) * (11 - i);
    }

    digito = (soma * 10) % 11;

    if (digito === 10) {
        digito = 0;
    }

    return digito === Number(cpf[10]);
}

// ======================================================
// COOKIES
// ======================================================

function definirCookie(res, token) {
    const secure = process.env.NODE_ENV === "production"
        ? "; Secure"
        : "";

    res.setHeader(
        "Set-Cookie",
        `${COOKIE_SESSAO}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${DURACAO_SESSAO / 1000}${secure}`
    );
}

function apagarCookie(res) {
    res.setHeader(
        "Set-Cookie",
        `${COOKIE_SESSAO}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`
    );
}

function lerCookie(req, nome) {
    const cookies = String(req.headers.cookie || "").split(";");

    for (const cookie of cookies) {
        const separador = cookie.indexOf("=");

        if (separador < 0) {
            continue;
        }

        const chave = cookie.slice(0, separador).trim();

        if (chave === nome) {
            return cookie.slice(separador + 1).trim();
        }
    }

    return null;
}

// ======================================================
// AUTENTICAÇÃO E AUTORIZAÇÃO
// ======================================================

function exigirAutenticacao(req, res, next) {
    const token = lerCookie(req, COOKIE_SESSAO);
    const sessao = token ? sessoes.get(token) : null;

    if (!sessao || sessao.expiraEm <= Date.now()) {
        if (token) {
            sessoes.delete(token);
        }

        apagarCookie(res);

        return res.status(401).json({
            success: false,
            message: "Sua sessão expirou. Entre novamente."
        });
    }

    req.sessao = sessao;

    next();
}

function exigirProfessor(req, res, next) {
    if (req.sessao.tipo !== "professor") {
        return res.status(403).json({
            success: false,
            message: "Acesso permitido somente a professores."
        });
    }

    next();
}

// ======================================================
// CADASTRO
// ======================================================

app.post("/cadastro", async (req, res) => {
    let usuarioId = null;

    try {
        const nome = String(req.body.nome || "").trim();
        const email = String(req.body.email || "")
            .trim()
            .toLowerCase();

        const senha = String(req.body.senha || "");
        const tipo = normalizarTipo(req.body.tipo);
        const documento = limparDocumento(req.body.documento);

        if (!nome || !email || !senha || !documento) {
            return res.status(400).json({
                success: false,
                message: "Preencha todos os campos."
            });
        }

        if (!tipo) {
            return res.status(400).json({
                success: false,
                message: "Selecione um perfil válido."
            });
        }

        if (senha.length < 8) {
            return res.status(400).json({
                success: false,
                message: "A senha deve ter pelo menos 8 caracteres."
            });
        }

        if (
            tipo === "aluno" &&
            !/^\d{14}$/.test(documento)
        ) {
            return res.status(400).json({
                success: false,
                message: "O RA deve conter exatamente 14 números."
            });
        }

        if (
            tipo === "professor" &&
            !validarCPF(documento)
        ) {
            return res.status(400).json({
                success: false,
                message: "Digite um CPF válido."
            });
        }

        const coluna = tipo === "aluno" ? "ra" : "cpf";

        const { data: existente, error: buscaErro } =
            await supabaseAdmin
                .from("perfis")
                .select("id")
                .eq(coluna, documento)
                .maybeSingle();

        if (buscaErro) {
            console.error(
                "Erro ao verificar documento:",
                buscaErro.message
            );

            return res.status(500).json({
                success: false,
                message: "Não foi possível verificar o documento."
            });
        }

        if (existente) {
            return res.status(409).json({
                success: false,
                message: "Este documento já está cadastrado."
            });
        }

        // Criação da conta no Supabase Auth.
        const { data: cadastro, error: cadastroErro } =
            await supabaseAuth.auth.signUp({
                email,
                password: senha,
                options: {
                    data: {
                        nome,
                        tipo
                    }
                }
            });

        if (cadastroErro) {
            const mensagem = cadastroErro.message || "";

            if (
                /already registered|already exists|already been registered/i
                    .test(mensagem)
            ) {
                return res.status(409).json({
                    success: false,
                    message: "Este e-mail já possui uma conta."
                });
            }

            console.error("Erro no cadastro:", mensagem);

            return res.status(400).json({
                success: false,
                message: "Não foi possível criar a conta. Confira os dados."
            });
        }

        usuarioId = cadastro.user?.id;

        if (!usuarioId) {
            return res.status(500).json({
                success: false,
                message: "O Supabase não retornou o usuário criado."
            });
        }

        // A turma do estudante é definida pelo servidor.
        // O formulário não pode escolher outra turma.
        const novoPerfil = {
            id: usuarioId,
            nome,
            tipo,
            ra: tipo === "aluno" ? documento : null,
            cpf: tipo === "professor" ? documento : null,
            turma: tipo === "aluno"
                ? TURMA_NOVOS_ESTUDANTES
                : null
        };

        const { error: perfilErro } = await supabaseAdmin
            .from("perfis")
            .insert(novoPerfil);

        if (perfilErro) {
            console.error(
                "Erro ao salvar perfil:",
                perfilErro.message
            );

            // Remove a conta Auth caso o perfil não seja salvo.
            const { error: exclusaoErro } =
                await supabaseAdmin.auth.admin.deleteUser(usuarioId);

            if (exclusaoErro) {
                console.error(
                    "Erro ao remover conta incompleta:",
                    exclusaoErro.message
                );
            }

            return res.status(500).json({
                success: false,
                message: "Não foi possível concluir o cadastro."
            });
        }

        return res.status(201).json({
            success: true,
            message: cadastro.session
                ? "Conta criada com sucesso!"
                : "Conta criada! Confirme seu e-mail antes de entrar."
        });

    } catch (error) {
        console.error("Erro interno no cadastro:", error);

        return res.status(500).json({
            success: false,
            message: "Erro interno ao realizar o cadastro."
        });
    }
});

// ======================================================
// LOGIN
// ======================================================

app.post("/login", async (req, res) => {
    try {
        const documento = limparDocumento(req.body.user);
        const senha = String(req.body.senha || "");
        const tipo = normalizarTipo(req.body.tipo);

        if (!documento || !senha || !tipo) {
            return res.status(400).json({
                success: false,
                message: "Informe os dados e selecione um perfil válido."
            });
        }

        if (
            tipo === "aluno" &&
            !/^\d{14}$/.test(documento)
        ) {
            return res.status(400).json({
                success: false,
                message: "O RA deve conter exatamente 14 números."
            });
        }

        if (
            tipo === "professor" &&
            !validarCPF(documento)
        ) {
            return res.status(400).json({
                success: false,
                message: "Digite um CPF válido."
            });
        }

        const coluna = tipo === "aluno" ? "ra" : "cpf";

        const { data: perfil, error: perfilErro } =
            await supabaseAdmin
                .from("perfis")
                .select("id, nome, tipo, ra, cpf, turma")
                .eq(coluna, documento)
                .maybeSingle();

        if (perfilErro) {
            console.error(
                "Erro ao buscar perfil:",
                perfilErro.message
            );

            return res.status(500).json({
                success: false,
                message: "Não foi possível consultar o cadastro."
            });
        }

        if (!perfil || perfil.tipo !== tipo) {
            return res.status(401).json({
                success: false,
                message: "Documento, senha ou perfil incorreto."
            });
        }

        // Recupera o e-mail associado ao UUID do perfil.
        const { data: usuarioAuth, error: usuarioErro } =
            await supabaseAdmin.auth.admin.getUserById(perfil.id);

        const email = usuarioAuth?.user?.email;

        if (usuarioErro || !email) {
            return res.status(401).json({
                success: false,
                message: "Não foi possível localizar a conta."
            });
        }

        // Valida a senha pelo Supabase Auth.
        const { data: sessaoAuth, error: loginErro } =
            await supabaseAuth.auth.signInWithPassword({
                email,
                password: senha
            });

        if (loginErro || !sessaoAuth.user) {
            if (
                /email not confirmed/i.test(
                    loginErro?.message || ""
                )
            ) {
                return res.status(401).json({
                    success: false,
                    message: "Confirme seu e-mail antes de entrar."
                });
            }

            return res.status(401).json({
                success: false,
                message: "Documento, senha ou perfil incorreto."
            });
        }

        // Invalida uma sessão anterior deste navegador.
        const tokenAnterior = lerCookie(req, COOKIE_SESSAO);

        if (tokenAnterior) {
            sessoes.delete(tokenAnterior);
        }

        const token = crypto.randomBytes(32).toString("hex");

        sessoes.set(token, {
            usuarioId: perfil.id,
            nome: perfil.nome,
            tipo: perfil.tipo,
            turma: perfil.turma,
            expiraEm: Date.now() + DURACAO_SESSAO
        });

        definirCookie(res, token);

        return res.json({
            success: true,
            nome: perfil.nome,
            redirect: tipo === "professor"
                ? "/professor.html"
                : "/aluno.html"
        });

    } catch (error) {
        console.error("Erro interno no login:", error);

        return res.status(500).json({
            success: false,
            message: "Erro interno ao processar o login."
        });
    }
});

// ======================================================
// VERIFICAR SESSÃO ATUAL
// ======================================================

app.get(
    "/api/sessao",
    exigirAutenticacao,
    async (req, res) => {
        try {
            const { data: perfil, error } = await supabaseAdmin
                .from("perfis")
                .select("id, nome, tipo, ra, cpf, turma")
                .eq("id", req.sessao.usuarioId)
                .maybeSingle();

            if (error) {
                console.error(
                    "Erro ao consultar perfil da sessão:",
                    error.message
                );

                return res.status(500).json({
                    success: false,
                    message: "Não foi possível consultar seu perfil."
                });
            }

            if (!perfil) {
                const token = lerCookie(req, COOKIE_SESSAO);

                if (token) {
                    sessoes.delete(token);
                }

                apagarCookie(res);

                return res.status(401).json({
                    success: false,
                    message: "Perfil não encontrado. Entre novamente."
                });
            }

            return res.json({
                success: true,
                usuario: {
                    id: perfil.id,
                    nome: perfil.nome,
                    tipo: perfil.tipo,
                    ra: perfil.ra,
                    cpf: perfil.cpf,
                    turma: perfil.turma
                }
            });

        } catch (error) {
            console.error("Erro ao verificar sessão:", error);

            return res.status(500).json({
                success: false,
                message: "Erro interno ao verificar a sessão."
            });
        }
    }
);

// ======================================================
// LISTAR ESTUDANTES DE UMA TURMA
// ======================================================

app.get(
    "/api/professor/alunos",
    exigirAutenticacao,
    exigirProfessor,
    async (req, res) => {
        try {
            // Confirma o perfil do professor diretamente no banco.
            const { data: professor, error: professorErro } =
                await supabaseAdmin
                    .from("perfis")
                    .select("id, tipo")
                    .eq("id", req.sessao.usuarioId)
                    .maybeSingle();

            if (professorErro) {
                console.error(
                    "Erro ao verificar professor:",
                    professorErro.message
                );

                return res.status(500).json({
                    success: false,
                    message: "Não foi possível verificar o perfil do professor."
                });
            }

            if (
                !professor ||
                professor.tipo !== "professor"
            ) {
                return res.status(403).json({
                    success: false,
                    message: "Perfil de professor não autorizado."
                });
            }

            // Verifica se a turma solicitada está autorizada.
            const turma = String(req.query.turma || "").trim();

            if (!TURMAS_PERMITIDAS.includes(turma)) {
                return res.status(400).json({
                    success: false,
                    message: "Turma inválida ou não permitida.",
                    turmasPermitidas: TURMAS_PERMITIDAS
                });
            }

            // Busca somente estudantes reais cadastrados no Supabase.
            const { data: alunos, error } = await supabaseAdmin
                .from("perfis")
                .select("id, nome, ra, turma")
                .eq("tipo", "aluno")
                .eq("turma", turma)
                .order("nome", { ascending: true });

            if (error) {
                console.error(
                    "Erro ao listar estudantes:",
                    error.message
                );

                return res.status(500).json({
                    success: false,
                    message: "Não foi possível carregar os estudantes."
                });
            }

            return res.json({
                success: true,
                turma,
                total: alunos?.length || 0,
                alunos: alunos || []
            });

        } catch (error) {
            console.error(
                "Erro na consulta de estudantes:",
                error
            );

            return res.status(500).json({
                success: false,
                message: "Erro ao consultar estudantes."
            });
        }
    }
);


// ======================================================
// GRADE HORÁRIA SEMANAL COMPARTILHADA
// ======================================================

// GET — Consultar a grade horária compartilhada da turma.
app.get(
    "/api/professor/grade-horaria",
    exigirAutenticacao,
    exigirProfessor,
    async (req, res) => {
        try {
            const professorId = req.sessao.usuarioId;
            const turma = "3º A";

            // Confirma o perfil do professor diretamente no banco.
            const { data: professor, error: professorErro } =
                await supabaseAdmin
                    .from("perfis")
                    .select("id, tipo")
                    .eq("id", professorId)
                    .maybeSingle();

            if (professorErro) {
                throw professorErro;
            }

            if (!professor || professor.tipo !== "professor") {
                return res.status(403).json({
                    success: false,
                    message: "Perfil de professor não autorizado."
                });
            }

            // Consulta os períodos compartilhados da turma.
            // Não existe filtro por professor_id:
            // todos os professores consultam a mesma grade.
            const { data: periodos, error } = await supabaseAdmin
                .from("grade_horaria")
                .select(`
                    id,
                    turma,
                    dia_semana,
                    hora_inicio,
                    hora_fim,
                    tipo_periodo,
                    disciplina_id,
                    titulo,
                    disciplina:disciplinas (
                        id,
                        nome,
                        turma
                    )
                `)
                .eq("turma", turma)
                .order("dia_semana", { ascending: true })
                .order("hora_inicio", { ascending: true });

            if (error) {
                throw error;
            }

            return res.json({
                success: true,
                turma,
                total: periodos?.length || 0,
                periodos: periodos || []
            });

        } catch (error) {
            console.error(
                "Erro ao consultar grade horária:",
                error
            );

            return res.status(500).json({
                success: false,
                message: "Não foi possível carregar a grade horária."
            });
        }
    }
);

// ======================================================
// PLANEJAMENTOS ACADÊMICOS COMPARTILHADOS
// ======================================================

// GET — Consultar os planejamentos das disciplinas.
app.get(
    "/api/professor/planejamentos",
    exigirAutenticacao,
    exigirProfessor,
    async (req, res) => {
        try {
            const professorId = req.sessao.usuarioId;
            const turma = "3º A";

            // Confirma o perfil do professor diretamente no banco.
            const { data: professor, error: professorErro } =
                await supabaseAdmin
                    .from("perfis")
                    .select("id, tipo")
                    .eq("id", professorId)
                    .maybeSingle();

            if (professorErro) {
                throw professorErro;
            }

            if (!professor || professor.tipo !== "professor") {
                return res.status(403).json({
                    success: false,
                    message: "Perfil de professor não autorizado."
                });
            }

            // Consulta os planejamentos vinculados às disciplinas
            // da turma. Todos os professores acessam os mesmos dados.
            const { data: planejamentos, error } = await supabaseAdmin
                .from("planejamentos_disciplina")
                .select(`
                    id,
                    disciplina_id,
                    conteudo,
                    atividade_avaliativa,
                    criado_em,
                    atualizado_em,
                    disciplina:disciplinas!inner (
                        id,
                        nome,
                        turma
                    )
                `)
                .eq("disciplina.turma", turma)
                .order("criado_em", { ascending: true });

            if (error) {
                throw error;
            }

            return res.json({
                success: true,
                turma,
                total: planejamentos?.length || 0,
                planejamentos: planejamentos || []
            });

        } catch (error) {
            console.error(
                "Erro ao consultar planejamentos:",
                error
            );

            return res.status(500).json({
                success: false,
                message: "Não foi possível carregar os planejamentos acadêmicos."
            });
        }
    }
);


// ======================================================
// GERENCIAMENTO DE AULAS
// ======================================================

function validarUUID(valor) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
        .test(String(valor || ""));
}

function validarDataISO(valor) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(valor || ""))) {
        return false;
    }

    const data = new Date(`${valor}T00:00:00.000Z`);

    return !Number.isNaN(data.getTime()) &&
        data.toISOString().slice(0, 10) === valor;
}

// GET — Consultar aulas de uma disciplina.
app.get(
    "/api/professor/aulas",
    exigirAutenticacao,
    exigirProfessor,
    async (req, res) => {
        try {
            const professorId = req.sessao.usuarioId;
            const disciplinaId = String(
                req.query.disciplinaId || ""
            ).trim();

            if (!validarUUID(professorId)) {
                return res.status(401).json({
                    success: false,
                    message: "Sessão de professor inválida."
                });
            }

            console.log("DEBUG DISCIPLINA:", {
                professorId,
                disciplinaId,
                professorValido: validarUUID(professorId),
                disciplinaValida: validarUUID(disciplinaId)
            });

            if (!validarUUID(disciplinaId)) {
                return res.status(400).json({
                    success: false,
                    message: "Informe uma disciplina válida."
                });
            }

            // Confirma o perfil diretamente no banco.
            const { data: professor, error: professorErro } =
                await supabaseAdmin
                    .from("perfis")
                    .select("id, tipo")
                    .eq("id", professorId)
                    .maybeSingle();

            if (professorErro) {
                throw professorErro;
            }

            if (!professor || professor.tipo !== "professor") {
                return res.status(403).json({
                    success: false,
                    message: "Perfil de professor não autorizado."
                });
            }

            // Confirma que a disciplina pertence a uma turma permitida.
            const { data: disciplina, error: disciplinaErro } =
                await supabaseAdmin
                    .from("disciplinas")
                    .select("id, nome, turma, ativa")
                    .eq("id", disciplinaId)
                    .maybeSingle();

            if (disciplinaErro) {
                throw disciplinaErro;
            }

            if (
                !disciplina ||
                !TURMAS_PERMITIDAS.includes(disciplina.turma)
            ) {
                return res.status(404).json({
                    success: false,
                    message: "Disciplina não encontrada ou não permitida."
                });
            }

            const { data: aulas, error } = await supabaseAdmin
    .from("aulas")
    .select("id, disciplina_id, data_aula, conteudo, professor_id, criado_em")
    .eq("disciplina_id", disciplinaId)
    .eq("professor_id", professorId)
    .order("data_aula", { ascending: false });

            if (error) {
                throw error;
            }

            return res.json({
                success: true,
                disciplina,
                total: aulas?.length || 0,
                aulas: aulas || []
            });

        } catch (error) {
            console.error("Erro ao consultar aulas:", error);

            return res.status(500).json({
                success: false,
                message: "Não foi possível consultar as aulas."
            });
        }
    }
);

// POST — Cadastrar uma aula.
app.post(
    "/api/professor/aulas",
    exigirAutenticacao,
    exigirProfessor,
    async (req, res) => {
        try {
            const professorId = req.sessao.usuarioId;

            const disciplinaId = String(
                req.body.disciplinaId || ""
            ).trim();

            const dataAula = String(
                req.body.data_aula || ""
            ).trim();

            const conteudo = String(
                req.body.conteudo || ""
            ).trim();

            if (!validarUUID(professorId)) {
                return res.status(401).json({
                    success: false,
                    message: "Sessão de professor inválida."
                });
            }

            if (!validarUUID(disciplinaId)) {
                return res.status(400).json({
                    success: false,
                    message: "Selecione uma disciplina válida."
                });
            }

            if (!validarDataISO(dataAula)) {
                return res.status(400).json({
                    success: false,
                    message: "Informe uma data de aula válida."
                });
            }

            if (conteudo.length > 5000) {
                return res.status(400).json({
                    success: false,
                    message: "O conteúdo da aula deve ter até 5.000 caracteres."
                });
            }

            // Confirma novamente o perfil do professor no banco.
            const { data: professor, error: professorErro } =
                await supabaseAdmin
                    .from("perfis")
                    .select("id, tipo")
                    .eq("id", professorId)
                    .maybeSingle();

            if (professorErro) {
                throw professorErro;
            }

            if (!professor || professor.tipo !== "professor") {
                return res.status(403).json({
                    success: false,
                    message: "Perfil de professor não autorizado."
                });
            }

            // Verifica a disciplina e sua turma.
            const { data: disciplina, error: disciplinaErro } =
                await supabaseAdmin
                    .from("disciplinas")
                    .select("id, nome, turma, ativa")
                    .eq("id", disciplinaId)
                    .maybeSingle();

            if (disciplinaErro) {
                throw disciplinaErro;
            }

            if (
                !disciplina ||
                !TURMAS_PERMITIDAS.includes(disciplina.turma)
            ) {
                return res.status(404).json({
                    success: false,
                    message: "Disciplina não encontrada ou não permitida."
                });
            }

            if (!disciplina.ativa) {
                return res.status(400).json({
                    success: false,
                    message: "Não é possível cadastrar aulas em uma disciplina inativa."
                });
            }

            // O professor é identificado pela sessão.
            // O Front-End não escolhe o professor_id.
            const novaAula = {
                disciplina_id: disciplina.id,
                data_aula: dataAula,
                conteudo: conteudo || null,
                professor_id: professorId
            };

            const { data: aula, error } = await supabaseAdmin
                .from("aulas")
                .insert(novaAula)
                .select(
                    "id, disciplina_id, data_aula, conteudo, professor_id, criado_em"
                )
                .single();

            if (error) {
                throw error;
            }

            return res.status(201).json({
                success: true,
                message: "Aula cadastrada com sucesso.",
                aula
            });

        } catch (error) {
            console.error("Erro ao cadastrar aula:", error);

            return res.status(500).json({
                success: false,
                message: "Não foi possível cadastrar a aula."
            });
        }
    }
);

// ======================================================
// ENCERRAR SESSÃO
// ======================================================

app.post("/api/logout", (req, res) => {
    const token = lerCookie(req, COOKIE_SESSAO);

    if (token) {
        sessoes.delete(token);
    }

    apagarCookie(res);

    return res.json({
        success: true,
        message: "Sessão encerrada."
    });
});

// ======================================================
// PÁGINAS DOS PAINÉIS
// ======================================================

app.get("/professor.html", (req, res) => {
    res.sendFile(
        path.join(pastaProfessor, "professor.html")
    );
});

app.get("/aluno.html", (req, res) => {
    res.sendFile(
        path.join(pastaAluno, "aluno.html")
    );
});

// Atalho para abrir o painel do professor.
app.get("/professor", (req, res) => {
    res.redirect("/professor.html");
});

// ======================================================
// INICIAR SERVIDOR
// ======================================================

app.listen(port, () => {
    console.log("----------------------------------------------");
    console.log("Motor Golden-Path ativo!");
    console.log(`Acesse: http://localhost:${port}`);
    console.log("----------------------------------------------");
});
