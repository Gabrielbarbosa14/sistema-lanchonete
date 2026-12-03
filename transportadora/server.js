const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORTA = 3002;
const pasta = __dirname;
const tipos = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
};

const servidor = http.createServer((req, res) => {
  const caminho = decodeURIComponent(req.url.split("?")[0]);
  const arquivo = path.resolve(
    pasta,
    "." + (caminho === "/" ? "/index.html" : caminho),
  );

  if (!arquivo.startsWith(pasta + path.sep)) {
    res.writeHead(403);
    return res.end("Acesso negado");
  }

  fs.readFile(arquivo, (erro, conteudo) => {
    if (erro) {
      res.writeHead(404);
      return res.end("Arquivo não encontrado");
    }
    res.writeHead(200, {
      "Content-Type":
        tipos[path.extname(arquivo)] || "application/octet-stream",
    });
    res.end(conteudo);
  });
});

servidor.listen(PORTA, "0.0.0.0", () => {
  console.log(`Transportadora rodando em http://0.0.0.0:${PORTA}`);
});
    