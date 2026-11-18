import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarServico, ErroApp } from '../js/servico.js';
import { MemoriaStorage } from './memoria.js';

const festival = (extra = {}) => ({
  nome: 'Festival Céu Aberto', apelido: 'Céu Aberto', parceiros: '', data: '2026-12-12', hora: '14:00',
  endereco: 'Praça Exemplo, 100', regras: 'Levar a própria pipa e linha, sem cerol.', status: 'confirmado', aviso: '', ...extra,
});

// Prepara um cenário: administrador, um líder da equipe Linha Viva, um líder da equipe Rabiola e um visitante com conta.
async function cenario() {
  const storage = new MemoriaStorage();
  const s = criarServico({ storage, iteracoes: 1000 });
  const admin = await s.registrar({ nome: 'Admin Teste', email: 'admin@exemplo.com', senha: 'senha-admin-1' });
  const ana = await s.registrar({ nome: 'Ana Teste', email: 'ana@exemplo.com', senha: 'senha-ana-123' });
  const beto = await s.registrar({ nome: 'Beto Teste', email: 'beto@exemplo.com', senha: 'senha-beto-12' });
  const visitante = await s.registrar({ nome: 'Vi Teste', email: 'vi@exemplo.com', senha: 'senha-vi-1234' });
  s.concederLider(admin.id, ana.id, 'Linha Viva');
  s.concederLider(admin.id, beto.id, 'Rabiola');
  return { storage, s, admin, ana, beto, visitante };
}

test('a primeira conta vira administrador e as seguintes são do público', async () => {
  const { admin, visitante } = await cenario();
  assert.equal(admin.papel, 'administrador');
  assert.equal(visitante.papel, 'publico');
});

test('a senha nunca é guardada em texto legível', async () => {
  const { storage } = await cenario();
  const tudo = storage.todo();
  for (const senha of ['senha-admin-1', 'senha-ana-123', 'senha-beto-12', 'senha-vi-1234']) assert.ok(!tudo.includes(senha));
});

test('login com senha errada ou e-mail inexistente dá a mesma mensagem genérica', async () => {
  const { s } = await cenario();
  const erroSenha = await s.entrar('ana@exemplo.com', 'errada-errada').catch((e) => e);
  const erroEmail = await s.entrar('ninguem@exemplo.com', 'qualquer-coisa').catch((e) => e);
  assert.ok(erroSenha instanceof ErroApp && erroEmail instanceof ErroApp);
  assert.equal(erroSenha.message, erroEmail.message);
});

test('conta com senha curta é recusada', async () => {
  const s = criarServico({ storage: new MemoriaStorage(), iteracoes: 1000 });
  await assert.rejects(s.registrar({ nome: 'Ana', email: 'ana@exemplo.com', senha: '1234567' }), (e) => e.codigo === 'invalido' && Boolean(e.detalhes.senha));
});

test('entrar, consultar a sessão e sair', async () => {
  const { s } = await cenario();
  assert.equal(s.usuarioAtual(), null);
  await s.entrar('ana@exemplo.com', 'senha-ana-123');
  assert.equal(s.usuarioAtual().papel, 'lider_equipe');
  s.sair();
  assert.equal(s.usuarioAtual(), null);
});

test('usuário sem papel de líder não consegue cadastrar festival', async () => {
  const { s, visitante } = await cenario();
  assert.throws(() => s.criarFestival(visitante.id, festival()), (e) => e.codigo === 'nao_autorizado');
  assert.equal(s.listarFestivais().length, 0);
});

test('só o administrador concede permissão de líder', async () => {
  const { s, ana, visitante } = await cenario();
  assert.throws(() => s.concederLider(ana.id, visitante.id, 'Linha Viva'), (e) => e.codigo === 'nao_autorizado');
  assert.throws(() => s.listarUsuarios(visitante.id), (e) => e.codigo === 'nao_autorizado');
});

test('líder cadastra festival e ele aparece na lista pública, ordenado por data', async () => {
  const { s, ana } = await cenario();
  s.criarFestival(ana.id, festival({ nome: 'Segundo', data: '2026-12-19', hora: '09:00' }));
  s.criarFestival(ana.id, festival({ nome: 'Primeiro', data: '2026-12-12' }));
  const lista = s.listarFestivais();
  assert.deepEqual(lista.map((f) => f.nome), ['Primeiro', 'Segundo']);
  assert.equal(lista[0].equipe, 'Linha Viva');
});

test('filtro por período mostra só os festivais do intervalo', async () => {
  const { s, ana } = await cenario();
  s.criarFestival(ana.id, festival({ nome: 'A', data: '2026-12-05' }));
  s.criarFestival(ana.id, festival({ nome: 'B', data: '2026-12-12' }));
  s.criarFestival(ana.id, festival({ nome: 'C', data: '2026-12-26' }));
  assert.deepEqual(s.listarFestivais({ de: '2026-12-10', ate: '2026-12-20' }).map((f) => f.nome), ['B']);
});

test('líder só edita festival da própria equipe', async () => {
  const { s, ana, beto } = await cenario();
  const f = s.criarFestival(ana.id, festival());
  assert.throws(() => s.editarFestival(beto.id, f.id, festival({ nome: 'Invadido' })), (e) => e.codigo === 'nao_autorizado');
  assert.equal(s.obterFestival(f.id).nome, 'Festival Céu Aberto');
  s.editarFestival(ana.id, f.id, festival({ nome: 'Nome corrigido' }));
  assert.equal(s.obterFestival(f.id).nome, 'Nome corrigido');
  assert.equal(s.obterFestival(f.id).equipe, 'Linha Viva');
});

test('cancelar mantém o festival na lista, com status cancelado e aviso', async () => {
  const { s, ana } = await cenario();
  const f = s.criarFestival(ana.id, festival());
  s.cancelarFestival(ana.id, f.id, 'Cancelado por causa da chuva.');
  const salvo = s.listarFestivais()[0];
  assert.equal(salvo.status, 'cancelado');
  assert.equal(salvo.aviso, 'Cancelado por causa da chuva.');
});

test('outra equipe não consegue cancelar o festival', async () => {
  const { s, ana, beto } = await cenario();
  const f = s.criarFestival(ana.id, festival());
  assert.throws(() => s.cancelarFestival(beto.id, f.id, ''), (e) => e.codigo === 'nao_autorizado');
  assert.equal(s.obterFestival(f.id).status, 'confirmado');
});

test('conteúdo com script é recusado, e aspas e símbolos são gravados como texto comum', async () => {
  const { s, ana } = await cenario();
  assert.throws(() => s.criarFestival(ana.id, festival({ regras: '<script>alert(1)</script>' })), (e) => e.codigo === 'invalido' && Boolean(e.detalhes.regras));
  const texto = `Festival "D'Ouro"; DROP TABLE festivais; --`;
  const f = s.criarFestival(ana.id, festival({ nome: texto }));
  assert.equal(s.obterFestival(f.id).nome, texto);
});

test('status inválido e campo obrigatório vazio são recusados no serviço, mesmo sem passar pela tela', async () => {
  const { s, ana } = await cenario();
  assert.throws(() => s.criarFestival(ana.id, festival({ status: 'adiado' })), (e) => Boolean(e.detalhes.status));
  assert.throws(() => s.criarFestival(ana.id, festival({ data: '' })), (e) => Boolean(e.detalhes.data));
});

test('ao retirar a permissão, o líder deixa de cadastrar', async () => {
  const { s, admin, ana } = await cenario();
  s.retirarLider(admin.id, ana.id);
  assert.throws(() => s.criarFestival(ana.id, festival()), (e) => e.codigo === 'nao_autorizado');
});

test('um identificador falso não ganha permissão', async () => {
  const { s } = await cenario();
  assert.throws(() => s.criarFestival('id-inventado', festival()), (e) => e.codigo === 'nao_autorizado');
});

test('lista da equipe mostra só os festivais do próprio líder', async () => {
  const { s, ana, beto } = await cenario();
  s.criarFestival(ana.id, festival({ nome: 'Da Linha Viva' }));
  s.criarFestival(beto.id, festival({ nome: 'Da Rabiola' }));
  assert.deepEqual(s.listarDaEquipe(ana.id).map((f) => f.nome), ['Da Linha Viva']);
});
