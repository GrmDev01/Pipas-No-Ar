// Funções de segurança de senha. Usa a Web Crypto API (disponível no navegador e no Node).
const codificador = new TextEncoder();

export function paraHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function gerarSal() {
  return paraHex(crypto.getRandomValues(new Uint8Array(16)).buffer);
}

// PBKDF2 com SHA-256: guarda só o hash, nunca a senha em texto legível.
export async function hashSenha(senha, sal, iteracoes = 100000) {
  const chave = await crypto.subtle.importKey('raw', codificador.encode(senha), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: codificador.encode(sal), iterations: iteracoes, hash: 'SHA-256' },
    chave,
    256
  );
  return paraHex(bits);
}

// Comparação em tempo constante, para não revelar onde o hash difere.
export function iguais(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
