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
  if (!entre(bruto, 0, Infinity)) throw new RangeError('Faturamento inválido');
  if (!entre(compras, 0, Infinity)) throw new RangeError('Compras inválidas');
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
