// Camada de regras e de dados do MVP. Toda permissão é conferida aqui, a cada operação (RNF01 e RNF02).
// Os dados ficam no armazenamento do navegador. A interface de armazenamento é simples (getItem/setItem),
// para poder ser trocada por um banco em nuvem, como o Cloud Firestore, sem mudar as regras.
import { validarFestival, validarCadastro, validarEquipe, validarAviso } from './validacao.js';
import { gerarSal, hashSenha, iguais } from './seguranca.js';

export class ErroApp extends Error {
  constructor(codigo, mensagem, detalhes = {}) {
    super(mensagem);
    this.name = 'ErroApp';
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}

const CHAVES = { usuarios: 'pipas.usuarios', festivais: 'pipas.festivais', sessao: 'pipas.sessao' };
const SAL_FALSO = '00000000000000000000000000000000';

export function criarServico({ storage, agora = () => new Date(), iteracoes = 100000 }) {
  function ler(chave, padrao) {
    try {
      const bruto = storage.getItem(chave);
      return bruto ? JSON.parse(bruto) : padrao;
    } catch {
      return padrao;
    }
  }
  const gravar = (chave, valor) => storage.setItem(chave, JSON.stringify(valor));

  const publico = (u) => (u ? { id: u.id, nome: u.nome, email: u.email, papel: u.papel, equipe: u.equipe ?? null } : null);

  function exigir(atorId, papeis, mensagem) {
    // O papel vem sempre do armazenamento, nunca de dados enviados pela tela.
    const usuario = ler(CHAVES.usuarios, []).find((u) => u.id === atorId);
    if (!usuario || !papeis.includes(usuario.papel)) {
      throw new ErroApp('nao_autorizado', mensagem || 'É preciso autorização do administrador para fazer isso.');
    }
    return usuario;
  }

  return {
    temUsuarios: () => ler(CHAVES.usuarios, []).length > 0,

    async registrar(entrada) {
      const { valido, erros, dados } = validarCadastro(entrada);
      if (!valido) throw new ErroApp('invalido', 'Corrija os campos indicados.', erros);
      const usuarios = ler(CHAVES.usuarios, []);
      if (usuarios.some((u) => u.email === dados.email)) {
        throw new ErroApp('duplicado', 'Corrija os campos indicados.', { email: 'Este e-mail já está em uso. Tente entrar.' });
      }
      const sal = gerarSal();
      const usuario = {
        id: crypto.randomUUID(),
        nome: dados.nome,
        email: dados.email,
        papel: usuarios.length === 0 ? 'administrador' : 'publico',
        equipe: null,
        sal,
        iteracoes,
        senhaHash: await hashSenha(dados.senha, sal, iteracoes),
        criadoEm: agora().toISOString(),
      };
      usuarios.push(usuario);
      gravar(CHAVES.usuarios, usuarios);
      return publico(usuario);
    },

    async entrar(email, senha) {
      const usuario = ler(CHAVES.usuarios, []).find((u) => u.email === String(email || '').trim().toLowerCase());
      // Mesmo quando o e-mail não existe, calcula um hash, para o tempo de resposta não revelar isso.
      const calculado = await hashSenha(String(senha || ''), usuario ? usuario.sal : SAL_FALSO, usuario ? usuario.iteracoes : iteracoes);
      if (!usuario || !iguais(calculado, usuario.senhaHash)) {
        throw new ErroApp('credenciais', 'E-mail ou senha incorretos.');
      }
      gravar(CHAVES.sessao, { usuarioId: usuario.id });
      return publico(usuario);
    },

    sair: () => storage.removeItem(CHAVES.sessao),

    usuarioAtual() {
      const sessao = ler(CHAVES.sessao, null);
      if (!sessao) return null;
      return publico(ler(CHAVES.usuarios, []).find((u) => u.id === sessao.usuarioId));
    },

    listarUsuarios(atorId) {
      exigir(atorId, ['administrador']);
      return ler(CHAVES.usuarios, []).map(publico);
    },

    concederLider(atorId, usuarioId, equipe) {
      exigir(atorId, ['administrador']);
      const v = validarEquipe(equipe);
      if (!v.valido) throw new ErroApp('invalido', v.erro, { equipe: v.erro });
      const usuarios = ler(CHAVES.usuarios, []);
      const alvo = usuarios.find((u) => u.id === usuarioId);
      if (!alvo) throw new ErroApp('nao_encontrado', 'Usuário não encontrado.');
      if (alvo.papel === 'administrador') throw new ErroApp('invalido', 'O administrador não precisa dessa permissão.');
      alvo.papel = 'lider_equipe';
      alvo.equipe = v.nome;
      gravar(CHAVES.usuarios, usuarios);
      return publico(alvo);
    },

    retirarLider(atorId, usuarioId) {
      exigir(atorId, ['administrador']);
      const usuarios = ler(CHAVES.usuarios, []);
      const alvo = usuarios.find((u) => u.id === usuarioId);
      if (!alvo) throw new ErroApp('nao_encontrado', 'Usuário não encontrado.');
      if (alvo.papel === 'administrador') throw new ErroApp('invalido', 'Não é possível retirar a permissão do administrador.');
      alvo.papel = 'publico';
      alvo.equipe = null;
      gravar(CHAVES.usuarios, usuarios);
      return publico(alvo);
    },

    criarFestival(atorId, entrada) {
      const ator = exigir(atorId, ['lider_equipe'], 'É preciso autorização do administrador para cadastrar festivais.');
      const { valido, erros, dados } = validarFestival(entrada);
      if (!valido) throw new ErroApp('invalido', 'Corrija os campos indicados.', erros);
      const festivais = ler(CHAVES.festivais, []);
      const festival = { id: crypto.randomUUID(), ...dados, equipe: ator.equipe, idCriador: ator.id, criadoEm: agora().toISOString() };
      festivais.push(festival);
      gravar(CHAVES.festivais, festivais);
      return festival;
    },

    editarFestival(atorId, id, entrada) {
      const ator = exigir(atorId, ['lider_equipe'], 'É preciso autorização do administrador para alterar festivais.');
      const festivais = ler(CHAVES.festivais, []);
      const atual = festivais.find((f) => f.id === id);
      if (!atual) throw new ErroApp('nao_encontrado', 'Festival não encontrado.');
      if (atual.equipe !== ator.equipe) throw new ErroApp('nao_autorizado', 'Você só pode alterar festivais da sua equipe.');
      const { valido, erros, dados } = validarFestival(entrada);
      if (!valido) throw new ErroApp('invalido', 'Corrija os campos indicados.', erros);
      Object.assign(atual, dados);
      gravar(CHAVES.festivais, festivais);
      return atual;
    },

    // O festival cancelado não é apagado: continua na lista, com o status escrito e o aviso.
    cancelarFestival(atorId, id, avisoEntrada) {
      const ator = exigir(atorId, ['lider_equipe'], 'É preciso autorização do administrador para alterar festivais.');
      const festivais = ler(CHAVES.festivais, []);
      const atual = festivais.find((f) => f.id === id);
      if (!atual) throw new ErroApp('nao_encontrado', 'Festival não encontrado.');
      if (atual.equipe !== ator.equipe) throw new ErroApp('nao_autorizado', 'Você só pode alterar festivais da sua equipe.');
      const v = validarAviso(avisoEntrada);
      if (!v.valido) throw new ErroApp('invalido', v.erro, { aviso: v.erro });
      atual.status = 'cancelado';
      if (v.aviso) atual.aviso = v.aviso;
      gravar(CHAVES.festivais, festivais);
      return atual;
    },

    obterFestival: (id) => ler(CHAVES.festivais, []).find((f) => f.id === id) || null,

    // Lista pública: não exige login. Ordenada por data e horário, com filtro opcional por período (RF06).
    listarFestivais({ de = '', ate = '' } = {}) {
      return ler(CHAVES.festivais, [])
        .filter((f) => (!de || f.data >= de) && (!ate || f.data <= ate))
        .sort((a, b) => `${a.data} ${a.hora}`.localeCompare(`${b.data} ${b.hora}`));
    },

    listarDaEquipe(atorId) {
      const ator = exigir(atorId, ['lider_equipe']);
      return this.listarFestivais().filter((f) => f.equipe === ator.equipe);
    },
  };
}
