const lista = document.querySelector("#lista");
const atualizar = document.querySelector("#atualizar");
const feedback = document.querySelector("#feedback");
const apiInput = document.querySelector("#apiUrl");
const mensagem = document.querySelector("#mensagem");

const labels = {
  aguardando_coleta: "Aguardando coleta",
  em_transporte: "Em transporte",
  entregue: "Entregue",
};

function apiUrl() {
  const digitada = apiInput.value.trim().replace(/\/$/, "");
  if (digitada) return digitada;
  return `http://${location.hostname}:3000`;
}

async function api(route, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(`${apiUrl()}${route}`, {
      ...options,
      signal: controller.signal,
    });
    const data = await response.json();

    if (!response.ok)
      throw new Error(data.erro || "Falha na comunicação com a API.");

    return data;
  } catch (erro) {
    if (erro.name === "AbortError") {
      throw new Error(
        "Tempo limite excedido: a API não respondeu em 5 segundos.",
      );
    }
    throw erro;
  } finally {
    clearTimeout(timeout);
  }
}

async function avancar(entrega) {
  const proximo =
    entrega.status === "aguardando_coleta"
      ? "em_transporte"
      : entrega.status === "em_transporte"
        ? "entregue"
        : null;

  if (!proximo) return;

  atualizar.disabled = true;
  try {
    await api(`/api/entregas/${entrega.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-Sistema": "transportadora",
      },
      body: JSON.stringify({ status: proximo }),
    });
    feedback.className = "";
    feedback.textContent = `Entrega ${entrega.id} atualizada para ${labels[proximo]}.`;
    mostrarMensagem(`Entrega ${entrega.id} atualizada com sucesso.`, false);
    await carregar();
  } catch (erro) {
    mostrarMensagem(erro.message, true);
  } finally {
    atualizar.disabled = false;
  }
}

function mostrarMensagem(texto, erro = false) {
  mensagem.textContent = texto;
  mensagem.className = `mensagem${erro ? " erro" : ""}`;
}

async function consultarClima(entrega, celula) {
  if (!entrega.cep) {
    celula.textContent = "CEP não informado";
    return;
  }

  try {
    const cepResponse = await fetch(
      `https://viacep.com.br/ws/${entrega.cep}/json/`,
    );
    const cepDados = await cepResponse.json();

    if (cepDados.erro) {
      celula.textContent = "CEP inválido";
      return;
    }

    const geoResponse = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cepDados.localidade)}&count=1&countryCode=BR&language=pt&format=json`,
    );
    const geoDados = await geoResponse.json();

    if (!geoDados.results?.length) {
      celula.textContent = "Local não encontrado";
      return;
    }

    const local = geoDados.results[0];
    const tempoResponse = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${local.latitude}&longitude=${local.longitude}&current=temperature_2m,rain&timezone=auto`,
    );
    const tempoDados = await tempoResponse.json();
    const chuva = tempoDados.current?.rain || 0;
    celula.textContent = `${Math.round(tempoDados.current.temperature_2m)}°C — ${chuva > 0 ? "Chuva" : "Sem chuva"}`;
  } catch {
    celula.textContent = "Clima indisponível";
  }
}

async function carregar() {
  atualizar.disabled = true;
  try {
    const entregas = await api("/api/entregas");
    lista.replaceChildren();

    if (!entregas.length) {
      const row = document.querySelector("tbody").insertRow();
      const cell = row.insertCell();
      cell.colSpan = 7;
      cell.textContent = "Nenhuma entrega disponível.";
    }

    entregas.forEach((entrega) => {
      const row = lista.insertRow();
      row.insertCell().textContent = entrega.id;
      row.insertCell().textContent = entrega.numero;
      row.insertCell().textContent = entrega.cliente;
      row.insertCell().textContent = entrega.endereco;

      const situacao = row.insertCell();
      situacao.innerHTML = `<span class="status ${entrega.status}">${labels[entrega.status] || entrega.status}</span>`;

      const acao = row.insertCell();
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "status-button";
      botao.textContent =
        entrega.status === "aguardando_coleta"
          ? "Coletar"
          : entrega.status === "em_transporte"
            ? "Concluir"
            : "Concluída";
      botao.disabled = entrega.status === "entregue";
      botao.addEventListener("click", () => avancar(entrega));
      acao.append(botao);

      const climaCelula = row.insertCell();
      consultarClima(entrega, climaCelula);
    });

    feedback.className = "";
    feedback.textContent = `API conectada em ${apiUrl()} — ${entregas.length} entrega(s).`;
    mostrarMensagem("Entregas carregadas com sucesso.");
  } catch (erro) {
    feedback.textContent = `Não foi possível conectar à API: ${erro.message}`;
    mostrarMensagem(erro.message, true);
  } finally {
    atualizar.disabled = false;
  }
}

atualizar.addEventListener("click", carregar);
apiInput.addEventListener("change", carregar);
apiInput.value = `http://${location.hostname}:3000`;
carregar();
