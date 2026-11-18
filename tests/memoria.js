// Armazenamento em memória, com a mesma interface do localStorage, para os testes.
export class MemoriaStorage {
  #dados = new Map();
  getItem(chave) { return this.#dados.has(chave) ? this.#dados.get(chave) : null; }
  setItem(chave, valor) { this.#dados.set(chave, String(valor)); }
  removeItem(chave) { this.#dados.delete(chave); }
  todo() { return [...this.#dados.values()].join('\n'); }
}
