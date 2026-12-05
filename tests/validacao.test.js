import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarFestival, validarCadastro, validarEquipe } from '../js/validacao.js';

const festivalOk = {
  nome: 'Festival Céu Aberto', apelido: 'Céu Aberto', parceiros: 'Equipe Rabiola', data: '2026-12-12', hora: '14:00',
  endereco: 'Praça Exemplo, 100', regras: 'Levar a própria pipa e linha, sem cerol.', status: 'confirmado', aviso: 'Em caso de chuva, será cancelado.',
};

test('festival válido é aceito', () => {
  const r = validarFestival(festivalOk);
  assert.equal(r.valido, true);
  assert.deepEqual(r.erros, {});
});

test('campos obrigatórios vazios geram mensagem que diz o que corrigir', () => {
  const r = validarFestival({ ...festivalOk, nome: '', data: '', hora: '', endereco: '', regras: '' });
  assert.equal(r.valido, false);
  assert.match(r.erros.data, /Preencha a data/);
  assert.match(r.erros.hora, /Preencha o horário/);
  assert.ok(r.erros.nome && r.erros.endereco && r.erros.regras);
});

test('apelido, parceiros e aviso são opcionais', () => {
  const r = validarFestival({ ...festivalOk, apelido: '', parceiros: '', aviso: '' });
  assert.equal(r.valido, true);
});

test('status diferente de confirmado ou cancelado é recusado', () => {
  assert.ok(validarFestival({ ...festivalOk, status: 'adiado' }).erros.status);
});

test('data inexistente é recusada', () => {
  assert.ok(validarFestival({ ...festivalOk, data: '2026-02-30' }).erros.data);
});

test('texto acima do tamanho máximo é recusado', () => {
  assert.ok(validarFestival({ ...festivalOk, nome: 'a'.repeat(81) }).erros.nome);
  assert.ok(validarFestival({ ...festivalOk, regras: 'a'.repeat(501) }).erros.regras);
});

test('marcas de HTML são rejeitadas, mas aspas e símbolos comuns são aceitos', () => {
  assert.ok(validarFestival({ ...festivalOk, nome: '<script>alert(1)</script>' }).erros.nome);
  assert.equal(validarFestival({ ...festivalOk, nome: `Festival "D'Ouro" & Cia; --` }).valido, true);
});

test('cadastro exige e-mail válido e senha de 8 caracteres ou mais', () => {
  assert.ok(validarCadastro({ nome: 'Ana', email: 'sem-arroba', senha: '12345678' }).erros.email);
  assert.ok(validarCadastro({ nome: 'Ana', email: 'ana@exemplo.com', senha: '1234567' }).erros.senha);
  assert.equal(validarCadastro({ nome: 'Ana', email: 'ANA@exemplo.com', senha: '12345678' }).dados.email, 'ana@exemplo.com');
});

test('nome da equipe é validado', () => {

  test('valores exatamente no limite de tamanho são aceitos', () => {
  assert.equal(validarFestival({ ...festivalOk, nome: 'a'.repeat(80) }).valido, true);
  assert.equal(validarFestival({ ...festivalOk, regras: 'a'.repeat(500) }).valido, true);
});

test('senha com exatamente 8 caracteres é aceita', () => {
  const r = validarCadastro({ nome: 'Ana', email: 'ana@exemplo.com', senha: '12345678' });
  assert.equal(r.erros.senha, undefined);
});
  assert.equal(validarEquipe('Linha Viva').valido, true);
  assert.equal(validarEquipe('').valido, false);
  assert.equal(validarEquipe('<b>x</b>').valido, false);
});
