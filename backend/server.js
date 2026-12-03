const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORTA = 3001;

const pastaFrontend = path.join(__dirname, "..", "frontend");

const tipos = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".webp": "image/webp",
};

const entregas = [
  {
    id: 501,
    numero: "101",
    cliente: "Cliente exemplo",
    endereco: "Rua Exemplo, 101",
    status: "aguardando_coleta",
  },
];

let proximoId = 502;

const statusPermitidos = ["aguardando_coleta", "em_transporte", "entregue"];

function enviarJson(res, status, dados) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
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

  if (caminho === "/api/entregas") {
    if (req.method === "GET") {
      return enviarJson(res, 200, entregas);
    }

    if (req.method === "POST") {
      try {
        const dados = await lerCorpo(req);
        const numero = String(dados.numero || "").trim();
        const cliente = String(dados.cliente || "").trim();
        const endereco = String(dados.endereco || "").trim();

        if (!/^\d{1,12}$/.test(numero)) {
          return enviarJson(res, 400, {
            erro: "Informe um número de pedido válido.",
          });
        }

        if (!cliente || !endereco) {
          return enviarJson(res, 400, {
            erro: "Cliente e endereço são obrigatórios.",
          });
        }

        const entrega = {
          id: proximoId++,
          numero,
          cliente,
          endereco,
          status: "aguardando_coleta",
        };

        entregas.unshift(entrega);
        return enviarJson(res, 201, entrega);
      } catch (erro) {
        return enviarJson(res, 400, { erro: erro.message });
      }
    }

    res.writeHead(405, { Allow: "GET, POST" });
    return res.end("Método não permitido");
  }

  if (caminho.startsWith("/api/entregas/")) {
    const id = Number(caminho.split("/").pop());

    if (req.method === "GET") {
      const entrega = entregas.find((e) => e.id === id);

      if (!entrega) {
        return enviarJson(res, 404, { erro: "Entrega não encontrada." });
      }

      return enviarJson(res, 200, entrega);
    }

    if (req.method === "PATCH") {
      const entrega = entregas.find((e) => e.id === id);

      if (!entrega) {
        return enviarJson(res, 404, { erro: "Entrega não encontrada." });
      }

      try {
        const dados = await lerCorpo(req);

        if (dados.status && !statusPermitidos.includes(dados.status)) {
          return enviarJson(res, 400, {
            erro:
              "Status inválido. Valores permitidos: " +
              statusPermitidos.join(", "),
          });
        }

        Object.assign(entrega, dados);

        return enviarJson(res, 200, entrega);
      } catch (erro) {
        return enviarJson(res, 400, { erro: erro.message });
      }
    }

    res.writeHead(405, { Allow: "GET, PATCH" });
    return res.end("Método não permitido");
  }

  const caminhoArquivo = caminho === "/" ? "/index.html" : caminho;
  const arquivo = path.resolve(pastaFrontend, "." + caminhoArquivo);

  if (!arquivo.startsWith(pastaFrontend + path.sep)) {
    res.writeHead(403);
    return res.end("Acesso negado");
  }

  fs.readFile(arquivo, (erro, conteudo) => {
    if (erro) {
      res.writeHead(404);
      return res.end("Arquivo não encontrado");
    }

    const extensao = path.extname(arquivo);

    res.writeHead(200, {
      "Content-Type": tipos[extensao] || "application/octet-stream",
    });

    res.end(conteudo);
  });
});

servidor.listen(PORTA, "0.0.0.0", () => {
  console.log(`Lanchonete rodando em http://0.0.0.0:${PORTA}`);
});
