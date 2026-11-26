
require("dotenv").config();

async function testarConexao() {
    const url = process.env.SUPABASE_URL;
    const chave = process.env.SUPABASE_PUBLISHABLE_KEY;

    if (!url || !chave) {
        console.log("ERRO: confira as variáveis do arquivo .env.");
        return;
    }

    try {
        const resposta = await fetch(`${url}/auth/v1/health`, {
            headers: {
                apikey: chave
            }
        });

        console.log("Status HTTP:", resposta.status);

        if (resposta.ok) {
            console.log("Conexão com o serviço de autenticação confirmada!");
        } else {
            console.log("O serviço respondeu, mas precisamos verificar o resultado.");
            console.log((await resposta.text()).slice(0, 300));
        }
    } catch (erro) {
        console.log("Não foi possível conectar:", erro.message);
    }
}

testarConexao();
