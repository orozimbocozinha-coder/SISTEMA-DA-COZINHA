import { createLog, getAllLogs, deleteLog } from '../models/consumoLogModel.js';
import { getAllStock, getStockById, getStockByItemLote, addOrUpdateStock, upsertStock, updateStock, deleteStock } from '../models/stockModel.js';
import { getUserByCpf, getUserByName, createUser, getAnyUser } from '../models/userModel.js';

export async function listStock() {
  return getAllStock();
}

export async function processBaixa({ itens, usuarioCpf, usuarioNome, prato, periodo }) {
  let user = usuarioCpf ? await getUserByCpf(usuarioCpf) : null;
  if (!user && usuarioNome) {
    user = await getUserByName(usuarioNome);
  }
  if (!user) throw new Error('Usuário não encontrado para baixa');

  const now = new Date();
  const data = now.toISOString().split('T')[0];
  const hora = now.toTimeString().slice(0,5);
  const timestamp = now.toISOString();

  for (const item of itens) {
    const estoqueAtual = await getStockById(item.id);
    if (!estoqueAtual) throw new Error(`Item não encontrado: ${item.id}`);
    const quantidade = Number(item.quantidade) || 0;
    const unidadesInformadas = Number(item.unidadesSaida || 0) || 0;

    let unidades = unidadesInformadas;
    let novaQuantidade;
    let novasUnidades;

    if (quantidade > 0) {
      if (estoqueAtual.quantidade <= 0) throw new Error(`Peso indisponível para ${estoqueAtual.item}; confirme a quantidade em unidades.`);
      if (quantidade > estoqueAtual.quantidade) throw new Error(`Estoque insuficiente para ${estoqueAtual.item}`);

      const packWeight = estoqueAtual.qtd_unidades > 0 ? estoqueAtual.quantidade / estoqueAtual.qtd_unidades : 0;
      unidades = unidadesInformadas > 0 ? unidadesInformadas : (packWeight > 0 ? Math.floor(quantidade / packWeight) : 0);
      novaQuantidade = Math.max(0, estoqueAtual.quantidade - quantidade);
      novasUnidades = unidades > 0 ? Math.max(0, estoqueAtual.qtd_unidades - unidades) : estoqueAtual.qtd_unidades;
    } else {
      if (unidadesInformadas <= 0) throw new Error('Informe quantidade em kg ou em unidades');
      if (unidadesInformadas > estoqueAtual.qtd_unidades) throw new Error(`Estoque insuficiente em unidades para ${estoqueAtual.item}`);
      unidades = unidadesInformadas;
      novaQuantidade = 0;
      novasUnidades = Math.max(0, estoqueAtual.qtd_unidades - unidadesInformadas);
    }

    await updateStock({ id: item.id, quantidade: novaQuantidade, qtd_unidades: novasUnidades, updated_at: timestamp });

    await createLog({
      item_id: item.id,
      usuario_id: user.id,
      quantidade,
      unidades,
      data,
      hora,
      tipo: 'SAIDA',
      lote: item.lote || estoqueAtual.lote,
      prato: prato || '',
      periodo: periodo || '',
      timestamp,
    });
  }
}

export async function addManual({ item, lote, quantidade, qtd_unidades, validade }) {
  const now = new Date();
  const data = now.toISOString().split('T')[0];
  const hora = now.toTimeString().slice(0,5);
  const timestamp = now.toISOString();

  const created_at = now.toISOString();
  const updated_at = created_at;

  await addOrUpdateStock({ item, quantidade: Number(quantidade), qtd_unidades: Number(qtd_unidades || 0), lote: lote || 'S/L', validade: validade || '-', created_at, updated_at });
  const estoque = await getStockByItemLote(item, lote || 'S/L');
  let usuario = await getAnyUser();
  if (!usuario) {
    // cria um usuário sistema mínimo para referenciar nos logs
    await createUser({ nome: 'Sistema', sobrenome: '', email: 'sistema@local', cpf: '00000000000', senha_hash: '', cargo: 'Sistema', created_at: now.toISOString(), updated_at: now.toISOString() });
    usuario = await getAnyUser();
  }

  const usuario_id = usuario ? usuario.id : null;
  await createLog({ item_id: estoque.id, usuario_id, quantidade: Number(quantidade), unidades: Number(qtd_unidades || 0), data, hora, tipo: 'ENTRADA', lote: lote || 'S/L', prato: null, periodo: null, timestamp });
  return estoque;
}

export function normalizarRegistroImportacao(i) {
  const nome = i.item || i['Produto'] || i['Nome do Produto'] || i.nome;
  const possuiColunaKg = i['Quantidade Disponível em Kg'] !== undefined
    || i['Quantidade Disponível'] !== undefined
    || i['Quantidade kg'] !== undefined
    || i['Quantidade (kg)'] !== undefined;
  const valorQuantidade = i.quantidade !== undefined && i.quantidade !== ''
    ? i.quantidade
    : (i['Quantidade Disponível em Kg'] ?? i['Quantidade Disponível'] ?? i['Quantidade kg'] ?? i['Quantidade (kg)'] ?? 0);
  const textoQuantidade = String(valorQuantidade).replace(/[^\d,.-]/g, '').trim();
  let qtdKg = 0;
  if (textoQuantidade) {
    if (textoQuantidade.includes(',')) {
      qtdKg = Number(textoQuantidade.replace(/\./g, '').replace(',', '.')) || 0;
    } else {
      qtdKg = Number(textoQuantidade.replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.')) || 0;
    }
  }
  const qtdUnBruta = i.qtd_unidades !== undefined
    ? i.qtd_unidades
    : (i['Quantidade de Unidades'] ?? (!possuiColunaKg ? i['Quantidade'] : 0));
  const qtdUn = Number(String(qtdUnBruta ?? 0).replace(/[^\d]/g, '')) || 0;
  const lote = String(i.lote || i['Lote'] || 'S/L').trim();

  if (!nome || String(nome).trim() === '' || (lote === 'S/L' && i['Lote'] == null && i.lote == null)) return null;
  return {
    nome: String(nome).trim(),
    quantidade: possuiColunaKg || i.quantidade !== undefined && i.quantidade !== '' ? qtdKg : 0,
    qtdUn,
    lote,
    validade: i.validade || i['Validade'] || '-'
  };
}

export async function importExcel({ dados }) {
  const now = new Date();
  const data = now.toISOString().split('T')[0];
  const hora = now.toTimeString().slice(0,5);
  const timestamp = now.toISOString();
  const created_at = timestamp;
  const updated_at = timestamp;

  const registrosPorProdutoLote = new Map();
  for (const i of dados) {
    const normalizado = normalizarRegistroImportacao(i);
    if (!normalizado) continue;
    const chave = `${normalizado.nome.toLocaleUpperCase('pt-BR')}|${normalizado.lote}`;
    const existente = registrosPorProdutoLote.get(chave);
    registrosPorProdutoLote.set(chave, {
      nome: normalizado.nome,
      quantidade: (existente?.quantidade || 0) + normalizado.quantidade,
      qtdUn: (existente?.qtdUn || 0) + normalizado.qtdUn,
      lote: normalizado.lote,
      validade: normalizado.validade
    });
  }

  for (const registro of registrosPorProdutoLote.values()) {
    await upsertStock({ item: registro.nome, quantidade: registro.quantidade, qtd_unidades: registro.qtdUn, lote: registro.lote, validade: registro.validade, created_at, updated_at });
    const estoque = await getStockByItemLote(registro.nome, registro.lote);
    let usuario = await getAnyUser();
    if (!usuario) {
      await createUser({ nome: 'Sistema', sobrenome: '', email: 'sistema@local', cpf: '00000000000', senha_hash: '', cargo: 'Sistema', created_at: now.toISOString(), updated_at: now.toISOString() });
      usuario = await getAnyUser();
    }
    const usuario_id = usuario ? usuario.id : null;
    await createLog({ item_id: estoque.id, usuario_id, quantidade: registro.quantidade, unidades: registro.qtdUn, data, hora, tipo: 'ENTRADA', lote: registro.lote, prato: null, periodo: null, timestamp });
  }
}

export async function editStock({ id, quantidade, qtd_unidades, updated_at }) {
  const now = updated_at || new Date().toISOString();
  return updateStock({ id, quantidade: Number(quantidade), qtd_unidades: Number(qtd_unidades || 0), updated_at: now });
}

export async function listLogs() {
  return getAllLogs();
}

export async function removeLog(id) {
  return deleteLog(id);
}

export async function removeStockItem(id) {
  return deleteStock(id);
}
