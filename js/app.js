import { CONFIG } from './config.js';
import { calcular, lerNumero } from './calculo.js';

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

form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('input', atualizar);
form.addEventListener('change', (e) => {
  if (e.target.dataset.tipo === 'moeda') {
    const n = lerNumero(e.target.value);
    if (!Number.isNaN(n)) e.target.value = decimal.format(n);
  }
  atualizar();
});

atualizar();
