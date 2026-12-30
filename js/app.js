import { CONFIG } from './config.js?v=20261230-4';
import { calcular, lerNumero, limparEntrada, mascararMoeda, LIMITE_MOEDA } from './calculo.js?v=20261230-4';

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
  document.body.classList.toggle('com-resultado', Boolean(campos));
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
  listarDados(campos);
}

/** Resumo dos dados informados, que só aparece na versão impressa. */
function listarDados(campos) {
  const escolhido = (id) => $(id).selectedOptions[0].text;
  const percentual = (n) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 4 })}%`;
  const incluido = form.elements.modo.value === 'incluido';
  const linhas = [
    ['Regime tributário', escolhido('regime')],
    ['Redução de alíquota do setor', escolhido('reducao')],
    ['Faturamento bruto mensal', moeda.format(campos.bruto)],
    ['IBS e CBS no faturamento', incluido ? 'Já incluídos' : 'Somados por cima'],
    ['Vendas sujeitas ao split', percentual(campos.percentualSplit)],
    ['ICMS e ISS embutidos', moeda.format(campos.icmsIss)],
    ['Compras que geram crédito', moeda.format(campos.compras)],
    ['Alíquotas usadas', `CBS ${percentual(campos.cbs)} e IBS ${percentual(campos.ibs)}`],
  ];
  $('dados-usados').replaceChildren(...linhas.map(([nome, valor]) => {
    const linha = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = nome;
    dd.textContent = valor;
    linha.append(dt, dd);
    return linha;
  }));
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

$('imprimir').addEventListener('click', () => window.print());
window.addEventListener('beforeprint', () => {
  $('gerado-em').textContent = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
});

form.addEventListener('submit', (e) => e.preventDefault());
// Guarda o último texto válido de cada campo, para desfazer entradas recusadas.
const ultimoValido = new Map(CAMPOS.map((id) => [id, $(id).value]));

const soDigitos = (texto) => texto.replace(/\D/g, '');

/** Digitação em campo de reais: devolve o texto com máscara, ou null se recusado. */
function mascararDigitacao(campo, tipo, anterior) {
  let texto = campo.value;
  const apagando = tipo.startsWith('delete');
  // Apagar só um ponto ou vírgula não muda o número: apaga o dígito vizinho.
  if (apagando && texto !== '' && soDigitos(texto) === soDigitos(anterior)) {
    const cursor = campo.selectionEnd;
    const antes = texto.slice(0, cursor);
    const depois = texto.slice(cursor);
    if (tipo === 'deleteContentForward') {
      texto = antes + depois.replace(/\d/, '');
      campo.value = texto;
      campo.setSelectionRange(cursor, cursor);
    } else {
      texto = antes.replace(/\d(\D*)$/, '$1') + depois;
    }
  }
  return mascararMoeda(texto, apagando);
}

/** Texto colado ou preenchido de uma vez: vale o número como está escrito. */
function formatarColado(texto) {
  const limpo = limparEntrada(texto, 'moeda');
  if (!limpo) return limpo;
  const n = lerNumero(limpo);
  return Number.isNaN(n) ? null : decimal.format(n);
}

/** Limpa e formata o campo. Devolve uma mensagem se a entrada foi recusada. */
function filtrar(campo, evento) {
  const ehMoeda = campo.dataset.tipo === 'moeda';
  const anterior = ultimoValido.get(campo.id);
  const tipo = evento.inputType ?? '';
  const digitou = tipo.startsWith('delete') || tipo === 'insertCompositionText'
    || (tipo === 'insertText' && evento.data?.length === 1);
  let novo;
  if (!ehMoeda) novo = limparEntrada(campo.value, 'percentual');
  else if (digitou) novo = mascararDigitacao(campo, tipo, anterior);
  else novo = formatarColado(campo.value);

  const aceito = novo ?? anterior;
  if (campo.value !== aceito) {
    const doFim = campo.value.length - campo.selectionEnd;
    campo.value = aceito;
    const cursor = Math.max(0, aceito.length - doFim);
    campo.setSelectionRange(cursor, cursor);
  }
  ultimoValido.set(campo.id, aceito);
  if (novo !== null) return '';
  return ehMoeda
    ? 'Use só números. O máximo é R$ 1 bilhão.'
    : 'Use só números de 0 a 100, com até 4 casas decimais.';
}

form.addEventListener('input', (e) => {
  const recusa = CAMPOS.includes(e.target.id) ? filtrar(e.target, e) : '';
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
