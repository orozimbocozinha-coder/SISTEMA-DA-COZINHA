import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarRegistroImportacao } from '../services/stockService.js';

test('modern table quantity is stored as units and kg stays zero', () => {
  const row = normalizarRegistroImportacao({
    Produto: 'AÇÚCAR CRISTAL - AMPLA',
    Lote: '22602',
    Validade: '06/02/2028',
    Quantidade: '2'
  });

  assert.equal(row.quantidade, 0);
  assert.equal(row.qtdUn, 2);
  assert.equal(row.lote, '22602');
});

test('legacy table quantity available kg remains kg and units remain separate', () => {
  const row = normalizarRegistroImportacao({
    'Nome do Produto': 'ÓLEO DE SOJA',
    Lote: '526000122',
    Validade: '11/05/2027',
    'Quantidade Disponível em Kg': '31,464',
    'Quantidade de Unidades': '12'
  });

  assert.equal(row.quantidade, 31.464);
  assert.equal(row.qtdUn, 12);
});

test('legacy plain quantity remains kg when unit column is not present', () => {
  const row = normalizarRegistroImportacao({
    item: 'ARROZ TESTE',
    lote: 'A1',
    validade: '01/01/2030',
    quantidade: '10,5',
    qtd_unidades: 20
  });

  assert.equal(row.quantidade, 10.5);
  assert.equal(row.qtdUn, 20);
});
