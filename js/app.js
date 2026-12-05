// Validação de dados (RNF02). No MVP ela roda no serviço, que é a camada que grava os dados.
export const STATUS = ['confirmado', 'cancelado'];
const MARCAS = /[<>]/;

const texto = (v) => (typeof v === 'string' ? v.trim() : '');

function dataReal(valor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [a, m, d] = valor.split('-').map(Number);
  const dt = new Date(a, m - 1, d);
  return dt.getFullYear() === a && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function campoTexto(erros, nome, valor, rotulo, { obrigatorio = false, max, campo }) {
  if (!valor) {
    if (obrigatorio) erros[nome] = `Preencha ${rotulo}.`;
    return;
  }
  if (valor.length > max) erros[nome] = `O campo ${campo} pode ter no máximo ${max} caracteres.`;
  else if (MARCAS.test(valor)) erros[nome] = `Retire os símbolos < e > do campo ${campo}.`;
}

// Link do Google Maps (opcional). Só aceita endereços https de domínios do Google Maps,
// para que ninguém cadastre um link para outro site ou um endereço perigoso (como javascript:).
const HOSTS_MAPS = ['maps.google.com', 'maps.app.goo.gl'];
const HOSTS_COM_CAMINHO_MAPS = ['www.google.com', 'google.com', 'goo.gl'];

export function linkMapsValido(valor) {
  if (valor.length > 300 || /\s/.test(valor) || MARCAS.test(valor)) return false;
  let url;
  try {
    url = new URL(valor);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return false;
  if (HOSTS_MAPS.includes(url.hostname)) return true;
  return HOSTS_COM_CAMINHO_MAPS.includes(url.hostname) && url.pathname.startsWith('/maps');
}

export function validarFestival(entrada = {}) {
  const d = {
    nome: texto(entrada.nome),
    apelido: texto(entrada.apelido),
    parceiros: texto(entrada.parceiros),
    data: texto(entrada.data),
    hora: texto(entrada.hora),
    endereco: texto(entrada.endereco),
    mapa: texto(entrada.mapa),
    regras: texto(entrada.regras),
    status: texto(entrada.status),
    aviso: texto(entrada.aviso),
  };
  const erros = {};
  campoTexto(erros, 'nome', d.nome, 'o nome do festival', { obrigatorio: true, max: 80, campo: 'Nome do festival' });
  campoTexto(erros, 'apelido', d.apelido, 'o apelido', { max: 40, campo: 'Apelido' });
  campoTexto(erros, 'parceiros', d.parceiros, 'os parceiros', { max: 120, campo: 'Parceiros' });
  campoTexto(erros, 'endereco', d.endereco, 'o endereço', { obrigatorio: true, max: 120, campo: 'Endereço' });
  if (d.mapa && !linkMapsValido(d.mapa)) {
    erros.mapa = 'Cole um link do Google Maps que comece com https://, por exemplo https://maps.app.goo.gl/...';
  }
  campoTexto(erros, 'regras', d.regras, 'as regras', { obrigatorio: true, max: 500, campo: 'Regras' });
  campoTexto(erros, 'aviso', d.aviso, 'o aviso', { max: 200, campo: 'Aviso' });
  if (!d.data) erros.data = 'Preencha a data, por exemplo 12/12/2026.';
  else if (!dataReal(d.data)) erros.data = 'A data não é válida. Use o formato dia/mês/ano.';
  if (!d.hora) erros.hora = 'Preencha o horário, por exemplo 14:00.';
  else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.hora)) erros.hora = 'O horário não é válido. Use o formato 14:00.';
  if (!STATUS.includes(d.status)) erros.status = 'Escolha Confirmado ou Cancelado.';
  return { valido: Object.keys(erros).length === 0, erros, dados: d };
}

export function validarCadastro(entrada = {}) {
  const d = {
    nome: texto(entrada.nome),
    email: texto(entrada.email).toLowerCase(),
    senha: typeof entrada.senha === 'string' ? entrada.senha : '',
  };
  const erros = {};
  campoTexto(erros, 'nome', d.nome, 'o seu nome', { obrigatorio: true, max: 80, campo: 'Nome' });
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(d.email) || d.email.length > 120) {
    erros.email = 'Informe um e-mail válido, por exemplo nome@exemplo.com.';
  }
  if (d.senha.length < 8) erros.senha = 'A senha precisa ter pelo menos 8 caracteres.';
  else if (d.senha.length > 128) erros.senha = 'A senha pode ter no máximo 128 caracteres.';
  return { valido: Object.keys(erros).length === 0, erros, dados: d };
}

export function validarEquipe(valor) {
  const nome = texto(valor);
  if (nome.length < 2) return { valido: false, erro: 'Informe o nome da equipe.', nome };
  if (nome.length > 60) return { valido: false, erro: 'O nome da equipe pode ter no máximo 60 caracteres.', nome };
  if (MARCAS.test(nome)) return { valido: false, erro: 'Retire os símbolos < e > do campo Equipe.', nome };
  return { valido: true, nome };
}

export function validarAviso(valor) {
  const aviso = texto(valor);
  const erros = {};
  campoTexto(erros, 'aviso', aviso, 'o aviso', { max: 200, campo: 'Aviso' });
  return { valido: !erros.aviso, erro: erros.aviso, aviso };
}
