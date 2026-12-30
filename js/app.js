import { CONFIG } from './config.js';
import { calcular, lerNumero, limparEntrada, LIMITE_MOEDA } from './calculo.js';

const $ = (id) => document.getElementById(id);
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const form = $('formulario');
const CAMPOS = ['bruto', 'percentualSplit', 'icmsIss', 'compras', 'cbs', 'ibs'];

$('cbs').value = String(CONFIG.cbsPercentual).replace('.', ',');
$('ibs').value = String(CONFIG.ibsPercentual).replace('.', ',');
$('data-referencia').textContent = CONFIG.dataReferencia;

function marcarErro(id, mensagem) {
  $(`erro-${id}`).textContent = mensagem;
  $(id).setAttribute('aria-invalid', String(Boolean(mensagem)));
}

/** Lê e valida os campos. Devolve null se algo impedir o cálculo. */
function lerCampos() {
  const v = {};
  let valido = true;
  for (const id of CAMPOS) {
    const campo = $(id);
    const texto = campo.value.trim();
    const ehMoeda = campo.dataset.tipo === 'moeda';
    const numero = texto === '' && 'opcional' in campo.dataset ? 0 : lerNumero(texto);
    let erro = '';
    if (id === 'bruto' && texto === '') valido = false;
    else if (Number.isNaN(numero)) erro = ehMoeda ? 'Digite um valor, como 100.000,00.' : 'Digite um percentual de 0 a 100.';
    else if (ehMoeda && numero > LIMITE_MOEDA) erro = 'O valor máximo é R$ 1 bilhão.';
    else if (!ehMoeda && numero > 100) erro = 'Digite um percentual de 0 a 100.';
    else if (id === 'icmsIss' && numero > v.bruto) erro = 'Não pode ser maior que o faturamento.';
    marcarErro(id, erro);
    if (erro) valido = false;
    v[id] = numero;
  }
  return valido ? v : null;
}

const escrever = (id, valor) => { $(id).textContent = moeda.format(valor); };

function mostrarLinha(id, valor) {
  $(`l-${id}`).hidden = valor < 0.005;
  escrever(`r-${id}`, valor);
}

function atualizar() {
  const regime = $('regime').value;
  const semCalculo = regime === 'simples' || regime === 'mei';
  $('campos-calculo').hidden = semCalculo;
  $('fora-do-calculo').hidden = !semCalculo;
  $('texto-simples').hidden = regime !== 'simples';
  $('texto-mei').hidden = regime !== 'mei';

  const campos = semCalculo ? null : lerCampos();
  $('resultado').hidden = !campos;
  $('vazio').hidden = semCalculo || Boolean(campos);
  $('vazio').textContent = $('bruto').value.trim() === ''
    ? 'Digite o faturamento bruto mensal para ver a estimativa.'
    : 'Corrija os campos indicados para ver a estimativa.';
  if (!campos) return;

  const r = calcular({
    ...campos,
    impostoIncluido: form.elements.modo.value === 'incluido',
    reducao: Number($('reducao').value),
  });

  escrever('r-retido', r.retido);
  escrever('r-recebe', r.recebe);
  escrever('r-total', r.totalPago);
  escrever('r-cbs', r.retidoCbs);
  escrever('r-ibs', r.retidoIbs);
  escrever('r-ano', r.retido * 12);
  $('r-percentual').textContent = `${decimal.format(r.percentualRetido)}%`;
  $('barra-retido').style.width = `${r.percentualRetido}%`;
  $('barra-recebe').style.width = `${100 - r.percentualRetido}%`;

  $('acerto').hidden = campos.compras === 0 && r.pagarDepois < 0.005;
  $('nota-credito').hidden = campos.compras === 0;
  escrever('r-imposto', r.imposto);
  escrever('r-credito', r.credito);
  mostrarLinha('pagar', r.pagarDepois);
  mostrarLinha('recuperar', r.recuperar);
  mostrarLinha('saldo', r.saldoCredito);
}

// Tema: claro por padrão; o escuro só entra se a pessoa escolher.
const raiz = document.documentElement;
const outroTema = () => (raiz.dataset.tema === 'escuro' ? 'claro' : 'escuro');

function rotularTema() {
  $('tema').textContent = `Usar modo ${outroTema()}`;
}

$('tema').addEventListener('click', () => {
  raiz.dataset.tema = outroTema();
  try {
    localStorage.setItem('tema', raiz.dataset.tema);
  } catch {
    // Sem armazenamento, a escolha vale só para esta visita.
  }
  rotularTema();
});
rotularTema();
$('tema').hidden = false;

// Data em que o servidor publicou esta página. Muda sozinha a cada publicação.
const publicadoEm = new Date(document.lastModified);
if (!Number.isNaN(publicadoEm.getTime())) {
  $('data-atualizacao').textContent = publicadoEm.toLocaleDateString('pt-BR');
  $('atualizacao').hidden = false;
}

form.addEventListener('submit', (e) => e.preventDefault());
// Guarda o último texto válido de cada campo, para desfazer entradas recusadas.
const ultimoValido = new Map(CAMPOS.map((id) => [id, $(id).value]));

/** Aplica a limpeza ao campo. Devolve uma mensagem se a entrada foi recusada. */
function filtrar(campo) {
  const ehMoeda = campo.dataset.tipo === 'moeda';
  const limpo = limparEntrada(campo.value, ehMoeda ? 'moeda' : 'percentual');
  const aceito = limpo ?? ultimoValido.get(campo.id);
  if (campo.value !== aceito) {
    const doFim = campo.value.length - campo.selectionEnd;
    campo.value = aceito;
    const cursor = Math.max(0, aceito.length - doFim);
    campo.setSelectionRange(cursor, cursor);
  }
  ultimoValido.set(campo.id, aceito);
  if (limpo !== null) return '';
  return ehMoeda
    ? 'Use só números, com até 2 casas decimais. O máximo é R$ 1 bilhão.'
    : 'Use só números de 0 a 100, com até 4 casas decimais.';
}

form.addEventListener('input', (e) => {
  const recusa = CAMPOS.includes(e.target.id) ? filtrar(e.target) : '';
  atualizar();
  if (recusa) marcarErro(e.target.id, recusa);
});
form.addEventListener('change', (e) => {
  if (e.target.dataset.tipo === 'moeda') {
    const n = lerNumero(e.target.value);
    if (!Number.isNaN(n) && n <= LIMITE_MOEDA) {
      e.target.value = decimal.format(n);
      ultimoValido.set(e.target.id, e.target.value);
    }
  }
  atualizar();
});

atualizar();
