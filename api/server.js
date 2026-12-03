const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORTA = 3000;
const pastaPublica = path.join(__dirname, "public");
const arquivoOpenApi = path.join(__dirname, "openapi.json");

const entregas = [];
let proximoId = 501;
const statusPermitidos = ["aguardando_coleta", "em_transporte", "entregue"];

function responder(res, status, dados) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Sistema",
  });
  res.end(JSON.stringify(dados));
}

function lerCorpo(req) {
  return new Promise((resolve, reject) => {
    let corpo = "";
    req.on("data", (parte) => {
      corpo += parte;
      if (corpo.length > 1_000_000) {
        reject(new Error("Requisição muito grande."));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(corpo ? JSON.parse(corpo) : {});
      } catch {
        reject(new Error("Corpo da requisição inválido."));
      }
    });
    req.on("error", reject);
  });
}

const servidor = http.createServer(async (req, res) => {
  const caminho = decodeURIComponent(req.url.split("?")[0]);
  const sistema = String(req.headers["x-sistema"] || "").toLowerCase();

  if (req.method === "OPTIONS") return responder(res, 204, {});

  if (req.method === "GET" && (caminho === "/docs" || caminho === "/swagger")) {
    fs.readFile(path.join(pastaPublica, "index.html"), (erro, conteudo) => {
      if (erro)
        return responder(res, 500, { erro: "Falha ao carregar o Swagger." });
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(conteudo);
    });
    return;
  }

  if (req.method === "GET" && caminho === "/openapi.json") {
    fs.readFile(arquivoOpenApi, (erro, conteudo) => {
      if (erro)
        return responder(res, 500, {
          erro: "Falha ao carregar o contrato OpenAPI.",
        });
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(conteudo);
    });
    return;
  }

  if (caminho === "/api/entregas") {
    if (req.method === "GET") return responder(res, 200, entregas);

    if (req.method === "POST") {
      if (sistema !== "lanchonete") {
        return responder(res, 403, {
          erro: "Somente o sistema da lanchonete pode solicitar entregas.",
        });
      }
      try {
        const dados = await lerCorpo(req);
        const numero = String(dados.numero || "").trim();
        const cliente = String(dados.cliente || "").trim();
        const endereco = String(dados.endereco || "").trim();
        const cep = String(dados.cep || "").replace(/\D/g, "");

        if (!/^\d{1,12}$/.test(numero)) {
          return responder(res, 400, {
            erro: "Informe um número de pedido válido.",
          });
        }
        if (!cliente || !endereco) {
          return responder(res, 400, {
            erro: "Cliente e endereço são obrigatórios.",
          });
        }

        const entrega = {
          id: proximoId++,
          numero,
          cliente,
          endereco,
          cep,
          status: "aguardando_coleta",
          criadaEm: new Date().toISOString(),
        };
        entregas.unshift(entrega);
        return responder(res, 201, entrega);
      } catch (erro) {
        return responder(res, 400, { erro: erro.message });
      }
    }

    res.writeHead(405, {
      Allow: "GET, POST",
      "Access-Control-Allow-Origin": "*",
    });
    return res.end("Método não permitido");
  }

  if (caminho.startsWith("/api/entregas/")) {
    const id = Number(caminho.split("/").pop());
    const entrega = entregas.find((item) => item.id === id);

    if (!entrega)
      return responder(res, 404, { erro: "Entrega não encontrada." });

    if (req.method === "GET") return responder(res, 200, entrega);

    if (req.method === "PATCH") {
      if (sistema !== "transportadora") {
        return responder(res, 403, {
          erro: "Somente o sistema da transportadora pode atualizar o status da entrega.",
        });
      }
      try {
        const dados = await lerCorpo(req);
        if (!dados.status || !statusPermitidos.includes(dados.status)) {
          return responder(res, 400, {
            erro: "Status inválido. Use aguardando_coleta, em_transporte ou entregue.",
          });
        }
        entrega.status = dados.status;
        entrega.atualizadaEm = new Date().toISOString();
        return responder(res, 200, entrega);
      } catch (erro) {
        return responder(res, 400, { erro: erro.message });
      }
    }

    res.writeHead(405, {
      Allow: "GET, PATCH",
      "Access-Control-Allow-Origin": "*",
    });
    return res.end("Método não permitido");
  }

  responder(res, 404, { erro: "Rota não encontrada." });
});

servidor.listen(PORTA, "0.0.0.0", () => {
  console.log(`API rodando em http://0.0.0.0:${PORTA}`);
});
