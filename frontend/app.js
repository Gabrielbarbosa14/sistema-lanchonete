const form = document.querySelector("#pedido");
const list = document.querySelector("#listaentregas");
const refresh = document.querySelector("#atualizar");
const feedback = document.querySelector("#feedback");
const result = document.querySelector("#resultado");

const statusLabels = {
  aguardando_coleta: "Aguardando coleta",
  em_transporte: "Em transporte",
  entregue: "Entregue",
};

function message(text, error = false) {
  feedback.textContent = text;
  feedback.classList.toggle("error", error);
}

async function api(options = {}, route = "/api/entregas") {
  const apiUrl =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
      ? "http://localhost:3000"
      : `http://${window.location.hostname}:3000`;
  const response = await fetch(`${apiUrl}${route}`, options);
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.erro || "Não foi possível concluir a operação.");
  return data;
}

async function load() {
  refresh.disabled = true;
  try {
    const data = await api();
    list.replaceChildren();
    if (!data.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 4;
      cell.textContent = "Nenhuma entrega solicitada.";
      row.append(cell);
      list.append(row);
    } else {
      data.forEach((item) => {
        const row = document.createElement("tr");
        const delivery = document.createElement("td");
        delivery.textContent = String(item.id);
        const order = document.createElement("td");
        order.textContent = item.numero;
        const customer = document.createElement("td");
        customer.textContent = item.cliente;
        const address = document.createElement("td");
        address.textContent = item.endereco;
        row.append(delivery, order, customer, address);
        list.append(row);
      });
    }
    result.textContent = "GET /api/entregas — consulta realizada com sucesso.";
    return true;
  } catch (error) {
    message(error.message, true);
    result.textContent = `Erro: ${error.message}`;
    return false;
  } finally {
    refresh.disabled = false;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  button.disabled = true;
  message("Enviando solicitação…");
  result.textContent = "Aguardando resposta da API…";
  try {
    const entrega = await api({
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Sistema": "lanchonete",
      },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    form.reset();
    if (await load()) {
      message("Entrega solicitada com sucesso!");
      result.textContent = `POST /api/entregas — entrega ${entrega.id} cadastrada.`;
    }
  } catch (error) {
    message(error.message, true);
    result.textContent = `Erro: ${error.message}`;
  } finally {
    button.disabled = false;
  }
});

refresh.addEventListener("click", async () => {
  if (await load()) message("Lista atualizada.");
});

const cepInput = document.querySelector("#cep");
const enderecoInput = document.querySelector("#endereco");

cepInput?.addEventListener("change", async () => {
  const cep = cepInput.value.replace(/\D/g, "");
  if (!/^\d{8}$/.test(cep)) {
    message("Informe um CEP com 8 números.", true);
    return;
  }

  try {
    const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
    const dados = await response.json();

    if (dados.erro) {
      message("CEP não encontrado.", true);
      return;
    }

    enderecoInput.value = `${dados.logradouro}, ${dados.bairro}, ${dados.localidade} - ${dados.uf}`;
    message("Endereço preenchido pelo ViaCEP.");
  } catch {
    message("Não foi possível consultar o ViaCEP.", true);
  }
});

load();
