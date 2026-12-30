/** Maior valor mensal aceito nos campos em reais: R$ 1 bilhão. */
export const LIMITE_MOEDA = 1_000_000_000;

/**
 * Limpa o texto digitado ou colado e devolve só o número, ou null se ele não servir.
 * Recusa em vez de apagar caracteres, para "-5" não virar "5" nem "1e9" virar "19".
 */
export function limparEntrada(texto, tipo) {
  const t = String(texto).replace(/\s/g, '').replace(tipo === 'moeda' ? /^R\$/ : /%$/, '');
  if (tipo !== 'moeda') return /^\d{0,3}([.,]\d{0,4})?$/.test(t) ? t : null;
  if (!/^[\d.]*(,\d{0,2})?$/.test(t)) return null;
  // 16 é o tamanho de "1.000.000.000,00".
  return t.length <= 16 && !(lerNumero(t) > LIMITE_MOEDA) ? t : null;
}

/**
 * Máscara de reais para a digitação: os números entram pelos centavos, e os
 * pontos e a vírgula são colocados sozinhos ("12345" vira "123,45").
 * Devolve null se houver outro caractere ou se passar do limite.
 */
export function mascararMoeda(texto, apagando = false) {
  const t = String(texto).replace(/[\s.,]/g, '');
  if (!/^\d*$/.test(t)) return null;
  const centavos = t.replace(/^0+/, '');
  if (centavos === '') return t === '' || apagando ? '' : '0,00';
  if (centavos.length > 12 || Number(centavos) > LIMITE_MOEDA * 100) return null;
  const c = centavos.padStart(3, '0');
  return `${c.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, '.')},${c.slice(-2)}`;
}

/** Converte texto em pt-BR ("R$ 100.000,50") em número. Vazio ou inválido vira NaN. */
export function lerNumero(texto) {
  let t = String(texto).replace(/R\$|%|\s/g, '');
  if (t.includes(',')) {
    if (!/^(\d+|\d{1,3}(\.\d{3})+),\d*$/.test(t)) return NaN;
    t = t.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    t = t.replace(/\./g, '');
  }
  return /^\d+(\.\d*)?$/.test(t) ? Number(t) : NaN;
}

const entre = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;

/**
 * Estima a retenção mensal do split payment. Percentuais vão de 0 a 100.
 * Não arredonda: o arredondamento fica para a exibição.
 */
export function calcular({
  bruto,
  impostoIncluido = true,
  cbs,
  ibs,
  reducao = 0,
  percentualSplit = 100,
  compras = 0,
  icmsIss = 0,
}) {
  if (!entre(bruto, 0, LIMITE_MOEDA)) throw new RangeError('Faturamento inválido');
  if (!entre(compras, 0, LIMITE_MOEDA)) throw new RangeError('Compras inválidas');
  if (!entre(icmsIss, 0, bruto)) throw new RangeError('ICMS/ISS inválido');
  for (const p of [cbs, ibs, reducao, percentualSplit]) {
    if (!entre(p, 0, 100)) throw new RangeError('Percentual inválido');
  }

  const fator = 1 - reducao / 100;
  const taxaCbs = (cbs / 100) * fator;
  const taxaIbs = (ibs / 100) * fator;
  const taxa = taxaCbs + taxaIbs;

  const semIcmsIss = bruto - icmsIss;
  const base = impostoIncluido ? semIcmsIss / (1 + taxa) : semIcmsIss;
  const imposto = base * taxa;
  const totalPago = base + imposto + icmsIss;

  const parte = percentualSplit / 100;
  const retido = imposto * parte;

  const taxaCheia = (cbs + ibs) / 100;
  const credito = (compras * taxaCheia) / (1 + taxaCheia);
  const saldo = imposto - credito;
  const devido = Math.max(0, saldo);

  return {
    base,
    imposto,
    totalPago,
    retido,
    retidoCbs: base * taxaCbs * parte,
    retidoIbs: base * taxaIbs * parte,
    recebe: totalPago - retido,
    percentualRetido: totalPago > 0 ? (retido / totalPago) * 100 : 0,
    credito,
    devido,
    pagarDepois: Math.max(0, devido - retido),
    recuperar: Math.max(0, retido - devido),
    saldoCredito: Math.max(0, -saldo),
  };
}
