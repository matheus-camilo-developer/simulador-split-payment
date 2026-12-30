import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calcular, lerNumero, limparEntrada, mascararMoeda, LIMITE_MOEDA } from '../js/calculo.js';

const perto = (real, esperado) =>
  assert.ok(Math.abs(real - esperado) < 0.005, `${real} deveria ser ${esperado}`);
const caso = (extra = {}) => calcular({ bruto: 100000, cbs: 10.4, ibs: 0.1, ...extra });

test('imposto incluído', () => {
  const r = caso();
  perto(r.retido, 9502.26);
  perto(r.recebe, 90497.74);
  perto(r.totalPago, 100000);
  perto(r.retidoCbs + r.retidoIbs, r.retido);
});

test('imposto somado por cima', () => {
  const r = caso({ impostoIncluido: false });
  perto(r.totalPago, 110500);
  perto(r.retido, 10500);
  perto(r.recebe, 100000);
});

test('metade das vendas no split retém metade e deixa o resto a pagar', () => {
  const r = caso({ percentualSplit: 50 });
  perto(r.retido, 4751.13);
  perto(r.pagarDepois, 4751.13);
});

test('redução de alíquota', () => {
  perto(caso({ impostoIncluido: false, reducao: 60 }).retido, 4200);
  const zero = caso({ reducao: 100 });
  assert.equal(zero.retido, 0);
  perto(zero.recebe, 100000);
});

test('crédito menor que o imposto gera valor a recuperar', () => {
  const r = caso({ impostoIncluido: false, compras: 55250 });
  perto(r.credito, 5250);
  perto(r.recuperar, 5250);
  assert.equal(r.pagarDepois, 0);
  assert.equal(r.saldoCredito, 0);
});

test('crédito maior que o imposto', () => {
  const r = caso({ impostoIncluido: false, compras: 221000 });
  perto(r.credito, 21000);
  perto(r.recuperar, 10500);
  perto(r.saldoCredito, 10500);
});

test('ICMS/ISS sai da base, mas continua no total pago', () => {
  const r = caso({ icmsIss: 18000 });
  perto(r.retido, 7791.86);
  perto(r.totalPago, 100000);
});

test('zero e entradas inválidas', () => {
  const r = calcular({ bruto: 0, cbs: 10.4, ibs: 0.1 });
  assert.equal(r.retido, 0);
  assert.equal(r.percentualRetido, 0);
  for (const ruim of [{ bruto: -1 }, { bruto: NaN }, { icmsIss: 100001 }, { percentualSplit: 101 }, { compras: -5 }, { bruto: Infinity }, { bruto: LIMITE_MOEDA + 1 }, { compras: 1e15 }]) {
    assert.throws(() => caso(ruim), RangeError);
  }
});

test('leitura de números em pt-BR', () => {
  assert.equal(lerNumero('R$ 100.000,50'), 100000.5);
  assert.equal(lerNumero('100.000'), 100000);
  assert.equal(lerNumero('100000'), 100000);
  assert.equal(lerNumero('10,4'), 10.4);
  assert.equal(lerNumero('10.4'), 10.4);
  for (const ruim of ['', 'abc', '-5', '1,2,3', '1.23,4']) assert.ok(Number.isNaN(lerNumero(ruim)), ruim);
});

test('campos aceitam só números e têm limite de tamanho', () => {
  assert.equal(limparEntrada(' R$ 100.000,50 ', 'moeda'), '100.000,50');
  for (const ok of ['1.000.000.000,00', '1000000000', '999.999.999,99']) assert.equal(limparEntrada(ok, 'moeda'), ok);
  assert.equal(LIMITE_MOEDA, 1e9);
  perto(caso({ bruto: LIMITE_MOEDA }).retido, 95022624.43);
  assert.equal(limparEntrada('', 'moeda'), '');
  assert.equal(limparEntrada('10,4%', 'percentual'), '10,4');
  const ruins = ['abc', '-5', '1e9', '1a', '<b>1</b>', '10,555', '1,2,3', '1.000.000.000,01', '1000000001', '2000000000', '9'.repeat(400), '.'.repeat(30), '１２'];
  for (const ruim of ruins) assert.equal(limparEntrada(ruim, 'moeda'), null, ruim);
  for (const ruim of ['abc', '-1', '1000', '1,23456', 'R$1']) assert.equal(limparEntrada(ruim, 'percentual'), null, ruim);
});

test('página e módulos usam a mesma versão de arquivos', () => {
  const ler = (arquivo) => readFileSync(new URL(`../${arquivo}`, import.meta.url), 'utf8');
  const texto = ler('index.html') + ler('js/app.js');
  const locais = texto.match(/(?:css|js|\.)\/[a-z]+\.(?:css|js)[^"']*/g);
  assert.equal(locais.length, 5);
  const versoes = new Set(locais.map((c) => c.split('?v=')[1]));
  assert.equal(versoes.size, 1);
  assert.ok(!versoes.has(undefined));
});

test('máscara de reais durante a digitação', () => {
  let campo = '';
  const passos = [];
  for (const tecla of '10000000') passos.push(campo = mascararMoeda(campo + tecla));
  assert.deepEqual(passos, ['0,01', '0,10', '1,00', '10,00', '100,00', '1.000,00', '10.000,00', '100.000,00']);
  assert.equal(mascararMoeda('100.000,00,'), '100.000,00');
  assert.equal(mascararMoeda('0'), '0,00');
  assert.equal(mascararMoeda('0,0', true), '');
  assert.equal(mascararMoeda(''), '');
  assert.equal(mascararMoeda('100000000000'), '1.000.000.000,00');
  for (const ruim of ['100000000001', '1a', '-5', '9'.repeat(400)]) assert.equal(mascararMoeda(ruim), null, ruim);
});
