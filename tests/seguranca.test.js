import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarSal, hashSenha, iguais } from '../js/seguranca.js';

test('o hash é determinístico para a mesma senha e o mesmo sal', async () => {
  const sal = gerarSal();
  assert.equal(await hashSenha('senha-segura-1', sal, 1000), await hashSenha('senha-segura-1', sal, 1000));
});

test('sais diferentes geram hashes diferentes para a mesma senha', async () => {
  assert.notEqual(await hashSenha('senha-segura-1', gerarSal(), 1000), await hashSenha('senha-segura-1', gerarSal(), 1000));
});

test('o hash não contém a senha e tem 64 caracteres hexadecimais', async () => {
  const h = await hashSenha('senha-segura-1', gerarSal(), 1000);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.ok(!h.includes('senha'));
});

test('comparação em tempo constante', () => {
  assert.equal(iguais('abc', 'abc'), true);
  assert.equal(iguais('abc', 'abd'), false);
  assert.equal(iguais('abc', 'abcd'), false);
});
