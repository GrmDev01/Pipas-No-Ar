// Interface do MVP Pipas no Ar. Todo texto vindo de pessoas entra na página como texto (nunca como HTML),
// o que impede a execução de scripts digitados nos campos.
import { criarServico, ErroApp } from './servico.js';

const servico = criarServico({ storage: window.localStorage });
const raiz = document.getElementById('app');
let aviso = null; // mensagem exibida uma vez na próxima tela
let filtro = { de: '', ate: '' };

const SIMBOLO = { sucesso: '✔', erro: '✖' };

function h(tag, props = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [chave, valor] of Object.entries(props)) {
    if (valor === false || valor == null) continue;
    if (chave === 'class') el.className = valor;
    else if (chave === 'for') el.htmlFor = valor;
    else if (chave.startsWith('on')) el.addEventListener(chave.slice(2), valor);
    else el.setAttribute(chave, valor === true ? '' : valor);
  }
  for (const f of filhos.flat()) {
    if (f == null || f === false) continue;
    el.append(f.nodeType ? f : document.createTextNode(String(f)));
  }
  return el;
}

// Vai para a rota e desenha a tela uma única vez (o evento hashchange cuida disso quando a rota muda).
function navegar(rota) {
  if ((window.location.hash || '#/') === rota) render();
  else window.location.hash = rota;
}
const alerta = (tipo, texto) =>
  h('div', { class: `alert ${tipo === 'sucesso' ? 's' : 'e'}`, role: tipo === 'sucesso' ? 'status' : 'alert' },
    h('span', { class: 'ic', 'aria-hidden': 'true' }, SIMBOLO[tipo]), h('span', {}, texto));
const rotuloStatus = (status) => (status === 'confirmado' ? '✔ Confirmado' : '⚠ Cancelado');
const badge = (status) => h('span', { class: `badge ${status === 'confirmado' ? 'ok' : 'cancel'}` }, rotuloStatus(status));
const dataBR = (d) => d.split('-').reverse().join('/');
const mensagemGenerica = 'Não foi possível concluir. Tente de novo.';

function cabecalho(usuario) {
  const nav = h('nav', { 'aria-label': 'Principal' });
  if (!usuario) {
    nav.append(h('a', { class: 'btn', href: '#/entrar' }, 'Entrar'), h('a', { class: 'btn light', href: '#/criar-conta' }, 'Criar conta'));
  } else {
    if (usuario.papel === 'administrador') nav.append(h('a', { class: 'btn', href: '#/permissoes' }, 'Permissões'));
    if (usuario.papel === 'lider_equipe') nav.append(h('a', { class: 'btn', href: '#/meus' }, 'Meus festivais'));
    nav.append(h('button', { class: 'btn light', type: 'button', onclick: () => { servico.sair(); navegar('#/'); } }, 'Sair'));
  }
  return h('header', {}, h('a', { class: 'marca', href: '#/' }, h('span', { 'aria-hidden': 'true' }, '🪁'), 'Pipas no Ar'), nav);
}

function cartao(f, acoes) {
  return h('article', { class: 'card' },
    badge(f.status),
    h('h3', {}, f.nome),
    f.apelido && h('p', { class: 'meta' }, h('b', {}, 'Apelido: '), f.apelido),
    h('p', { class: 'meta' }, h('b', {}, 'Equipe: '), f.equipe),
    f.parceiros && h('p', { class: 'meta' }, h('b', {}, 'Parceiros: '), f.parceiros),
    h('p', { class: 'meta' }, h('b', {}, 'Data e horário: '), `${dataBR(f.data)}, ${f.hora}`),
    h('p', { class: 'meta' }, h('b', {}, 'Endereço: '), f.endereco),
    f.mapa && f.mapa.startsWith('https://') && h('p', { class: 'meta' }, h('a', { href: f.mapa, target: '_blank', rel: 'noopener noreferrer' }, 'Ver no Google Maps')),
    f.aviso && h('div', { class: 'notice' }, h('b', {}, 'Aviso: '), f.aviso),
    h('details', {}, h('summary', { class: 'btn outline' }, 'Ver regras'), h('p', {}, f.regras)),
    acoes && h('div', { class: 'acoes' }, acoes));
}

function campoTexto({ id, rotulo, tipo = 'text', valor = '', obrigatorio = false, erro, readonly = false, autocomplete }) {
  const idErro = `${id}-erro`;
  const entrada = h('input', { id, name: id, type: tipo, value: valor, readonly, autocomplete, 'aria-invalid': erro ? 'true' : false, 'aria-describedby': erro ? idErro : false });
  return h('div', { class: 'campo' }, h('label', { for: id }, rotulo, obrigatorio ? h('span', { class: 'dica' }, ' (obrigatório)') : null),
    entrada, erro && h('div', { class: 'erro', id: idErro }, h('span', { 'aria-hidden': 'true' }, '⚠'), h('span', {}, erro)));
}

// ---------- Telas ----------

function telaLista(usuario) {
  const festivais = servico.listarFestivais(filtro);
  let convite;
  if (usuario?.papel === 'lider_equipe') {
    convite = h('div', { class: 'card destaque' }, h('h2', {}, `Equipe ${usuario.equipe}`), h('p', { class: 'meta' }, 'Divulgue o seu próximo festival.'),
      h('div', { class: 'acoes' }, h('a', { class: 'btn primary', href: '#/cadastrar' }, 'Cadastrar festival')));
  } else if (usuario?.papel === 'publico') {
    convite = h('div', { class: 'card destaque' }, h('h2', {}, 'É líder de equipe?'), h('p', { class: 'meta' }, 'Peça ao administrador a permissão para cadastrar festivais.'));
  } else if (!usuario) {
    convite = h('div', { class: 'card destaque' }, h('h2', {}, 'É líder de equipe?'), h('p', { class: 'meta' }, 'Entre com a sua conta para divulgar o seu festival.'),
      h('div', { class: 'acoes' }, h('a', { class: 'btn primary', href: '#/entrar' }, 'Cadastrar festival')));
  }
  const formFiltro = h('form', { class: 'card', 'aria-label': 'Filtrar por período', onsubmit: (e) => {
    e.preventDefault();
    filtro = { de: e.target.de.value, ate: e.target.ate.value };
    render();
  } },
    h('div', { class: 'linha' },
      h('div', { class: 'campo' }, h('label', { for: 'de' }, 'Data inicial'), h('input', { id: 'de', name: 'de', type: 'date', value: filtro.de })),
      h('div', { class: 'campo' }, h('label', { for: 'ate' }, 'Data final'), h('input', { id: 'ate', name: 'ate', type: 'date', value: filtro.ate }))),
    h('div', { class: 'acoes' }, h('button', { class: 'btn primary', type: 'submit' }, 'Filtrar'),
      (filtro.de || filtro.ate) && h('button', { class: 'btn outline', type: 'button', onclick: () => { filtro = { de: '', ate: '' }; render(); } }, 'Limpar filtro')));
  return [
    h('h1', { tabindex: '-1' }, 'Próximos festivais de pipa'),
    h('p', { class: 'sub' }, 'Veja onde e quando vão acontecer. Não precisa de conta.'),
    aviso && alerta(aviso.tipo, aviso.texto), convite, formFiltro,
    festivais.length
      ? h('ul', { class: 'lista' }, festivais.map((f) => h('li', {}, cartao(f))))
      : h('p', { class: 'vazio' }, filtro.de || filtro.ate ? 'Nenhum festival nesse período.' : 'Ainda não há festivais cadastrados.'),
  ];
}

function telaEntrar() {
  return [h('h1', { tabindex: '-1' }, 'Entrar'), aviso && alerta(aviso.tipo, aviso.texto), formEntrar()];
}
function formEntrar(erroGeral = '') {
  return h('form', { novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    try {
      await servico.entrar(e.target.email.value, e.target.senha.value);
      aviso = null;
      navegar('#/');
    } catch (err) {
      aviso = { tipo: 'erro', texto: err instanceof ErroApp ? err.message : mensagemGenerica };
      render();
    }
  } },
    campoTexto({ id: 'email', rotulo: 'E-mail', tipo: 'email', autocomplete: 'email', obrigatorio: true }),
    h('div', { class: 'campo' }, h('label', { for: 'senha' }, 'Senha'), h('input', { id: 'senha', name: 'senha', type: 'password', autocomplete: 'current-password' })),
    h('div', { class: 'acoes' }, h('button', { class: 'btn primary', type: 'submit' }, 'Entrar'), h('a', { class: 'btn outline', href: '#/criar-conta' }, 'Criar conta')));
}

function telaCriarConta(erros = {}, valores = {}) {
  const primeira = !servico.temUsuarios();
  return [
    h('h1', { tabindex: '-1' }, 'Criar conta'),
    primeira && h('p', { class: 'notice' }, 'Esta é a primeira conta do sistema e ela será a do administrador.'),
    h('form', { novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      const dados = { nome: e.target.nome.value, email: e.target.email.value, senha: e.target.senha.value };
      try {
        await servico.registrar(dados);
        await servico.entrar(dados.email, dados.senha);
        aviso = { tipo: 'sucesso', texto: 'Conta criada com sucesso.' };
        navegar('#/');
      } catch (err) {
        if (err instanceof ErroApp && err.codigo !== 'credenciais') mostrar(telaCriarConta(err.detalhes, { nome: dados.nome, email: dados.email }));
        else mostrar([alerta('erro', mensagemGenerica)]);
      }
    } },
      campoTexto({ id: 'nome', rotulo: 'Nome', valor: valores.nome, obrigatorio: true, erro: erros.nome, autocomplete: 'name' }),
      campoTexto({ id: 'email', rotulo: 'E-mail', tipo: 'email', valor: valores.email, obrigatorio: true, erro: erros.email, autocomplete: 'email' }),
      h('div', { class: 'campo' },
        h('label', { for: 'senha' }, 'Senha ', h('span', { class: 'dica' }, '(obrigatório, mínimo de 8 caracteres)')),
        h('input', { id: 'senha', name: 'senha', type: 'password', autocomplete: 'new-password', 'aria-invalid': erros.senha ? 'true' : false, 'aria-describedby': erros.senha ? 'senha-erro' : false }),
        erros.senha && h('div', { class: 'erro', id: 'senha-erro' }, h('span', { 'aria-hidden': 'true' }, '⚠'), h('span', {}, erros.senha))),
      h('div', { class: 'acoes' }, h('button', { class: 'btn primary', type: 'submit' }, 'Criar conta'), h('a', { class: 'btn outline', href: '#/' }, 'Cancelar'))),
  ];
}

function telaFormulario(usuario, festival = null, erros = {}, valores = null) {
  const v = valores || festival || { status: 'confirmado' };
  const editar = Boolean(festival);
  const campo = (id, rotulo, extra = {}) => campoTexto({ id, rotulo, valor: v[id] || '', erro: erros[id], ...extra });
  return [
    h('h1', { tabindex: '-1' }, editar ? 'Editar festival' : 'Cadastrar festival'),
    h('p', { class: 'sub' }, 'Preencha os campos. Os rótulos ficam sempre visíveis.'),
    Object.keys(erros).length > 0 && alerta('erro', 'Corrija os campos indicados e tente salvar de novo.'),
    h('form', { novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      const f = e.target;
      const dados = Object.fromEntries(['nome', 'apelido', 'parceiros', 'data', 'hora', 'endereco', 'mapa', 'regras', 'status', 'aviso'].map((k) => [k, f[k].value]));
      try {
        const salvo = editar ? servico.editarFestival(usuario.id, festival.id, dados) : servico.criarFestival(usuario.id, dados);
        aviso = { tipo: 'sucesso', texto: editar ? 'Festival atualizado com sucesso.' : 'Festival cadastrado com sucesso.' };
        navegar(`#/resultado/${salvo.id}`);
      } catch (err) {
        if (err instanceof ErroApp && err.codigo === 'invalido') {
          mostrar(telaFormulario(usuario, festival, err.detalhes, dados));
          const primeiro = raiz.querySelector('[aria-invalid="true"]');
          if (primeiro) primeiro.focus();
        } else if (err instanceof ErroApp) mostrar([alerta('erro', err.message)]);
        else mostrar([alerta('erro', mensagemGenerica)]);
      }
    } },
      campo('nome', 'Nome do festival', { obrigatorio: true }),
      campo('apelido', 'Apelido'),
      campoTexto({ id: 'equipe', rotulo: 'Equipe', valor: usuario.equipe, readonly: true }),
      campo('parceiros', 'Parceiros'),
      h('div', { class: 'linha' }, campo('data', 'Data', { tipo: 'date', obrigatorio: true }), campo('hora', 'Horário', { tipo: 'time', obrigatorio: true })),
      campo('endereco', 'Endereço', { obrigatorio: true }),
      campo('mapa', 'Link do endereço no Google Maps (opcional)', { tipo: 'url' }),
      h('div', { class: 'campo' }, h('label', { for: 'regras' }, 'Regras ', h('span', { class: 'dica' }, '(obrigatório)')),
        h('textarea', { id: 'regras', name: 'regras', 'aria-invalid': erros.regras ? 'true' : false, 'aria-describedby': erros.regras ? 'regras-erro' : false }, v.regras || ''),
        erros.regras && h('div', { class: 'erro', id: 'regras-erro' }, h('span', { 'aria-hidden': 'true' }, '⚠'), h('span', {}, erros.regras))),
      h('div', { class: 'campo' }, h('label', { for: 'status' }, 'Status'),
        h('select', { id: 'status', name: 'status' }, [['confirmado', 'Confirmado'], ['cancelado', 'Cancelado']].map(([val, nome]) => h('option', { value: val, selected: v.status === val }, nome)))),
      campo('aviso', 'Aviso'),
      h('div', { class: 'acoes' }, h('button', { class: 'btn primary', type: 'submit' }, 'Salvar'), h('a', { class: 'btn outline', href: '#/meus' }, 'Cancelar'))),
  ];
}

function telaResultado(usuario, id, erroCancelar = '') {
  const f = servico.obterFestival(id);
  if (!f) return [alerta('erro', 'Festival não encontrado.'), h('a', { class: 'btn primary', href: '#/' }, 'Voltar à lista')];
  const minha = usuario?.papel === 'lider_equipe' && usuario.equipe === f.equipe;
  const acoes = minha && [
    h('a', { class: 'btn outline', href: `#/editar/${f.id}` }, 'Editar festival'),
  ];
  const cancelar = minha && f.status !== 'cancelado' && h('form', { class: 'card', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    try {
      servico.cancelarFestival(usuario.id, f.id, e.target.motivo.value);
      aviso = { tipo: 'sucesso', texto: 'Festival cancelado. Ele continua na lista, com o status Cancelado.' };
      render();
    } catch (err) {
      mostrar(telaResultado(usuario, id, err instanceof ErroApp ? (err.detalhes.aviso || err.message) : mensagemGenerica));
    }
  } },
    h('h2', {}, 'Cancelar festival'),
    campoTexto({ id: 'motivo', rotulo: 'Motivo do cancelamento (aparece no aviso)', erro: erroCancelar }),
    h('button', { class: 'btn perigo', type: 'submit' }, 'Confirmar cancelamento'));
  return [
    h('h1', { tabindex: '-1' }, 'Resultado'),
    aviso && alerta(aviso.tipo, aviso.texto),
    cartao(f, acoes), cancelar,
    h('div', { class: 'acoes' }, h('a', { class: 'btn primary', href: '#/' }, 'Voltar à lista')),
  ];
}

function telaMeus(usuario) {
  const lista = servico.listarDaEquipe(usuario.id);
  return [
    h('h1', { tabindex: '-1' }, `Festivais da equipe ${usuario.equipe}`),
    aviso && alerta(aviso.tipo, aviso.texto),
    h('div', { class: 'acoes' }, h('a', { class: 'btn primary', href: '#/cadastrar' }, 'Cadastrar festival')),
    lista.length
      ? h('ul', { class: 'lista' }, lista.map((f) => h('li', {}, cartao(f, [h('a', { class: 'btn outline', href: `#/resultado/${f.id}` }, 'Abrir'), h('a', { class: 'btn outline', href: `#/editar/${f.id}` }, 'Editar festival')]))))
      : h('p', { class: 'vazio' }, 'A sua equipe ainda não cadastrou festivais.'),
  ];
}

function telaPermissoes(usuario, erro = null) {
  const usuarios = servico.listarUsuarios(usuario.id).filter((u) => u.papel !== 'administrador');
  const nomePapel = { publico: 'Sem permissão de cadastro', lider_equipe: 'Líder de equipe' };
  return [
    h('h1', { tabindex: '-1' }, 'Permissões de cadastro'),
    h('p', { class: 'sub' }, 'Conceda a permissão de líder às pessoas que podem cadastrar festivais.'),
    aviso && alerta(aviso.tipo, aviso.texto),
    usuarios.length
      ? h('ul', { class: 'lista' }, usuarios.map((u) => h('li', {}, h('form', { class: 'card', novalidate: true, onsubmit: (e) => {
          e.preventDefault();
          try {
            if (u.papel === 'lider_equipe') { servico.retirarLider(usuario.id, u.id); aviso = { tipo: 'sucesso', texto: `Permissão retirada de ${u.nome}.` }; }
            else { servico.concederLider(usuario.id, u.id, e.target.elements[`equipe-${u.id}`].value); aviso = { tipo: 'sucesso', texto: `Permissão concedida a ${u.nome}.` }; }
            render();
          } catch (err) {
            aviso = { tipo: 'erro', texto: err instanceof ErroApp ? (err.detalhes.equipe || err.message) : mensagemGenerica };
            render();
          }
        } },
          h('h3', {}, u.nome), h('p', { class: 'meta' }, u.email), h('p', { class: 'meta' }, h('b', {}, 'Situação: '), nomePapel[u.papel]),
          u.papel === 'lider_equipe'
            ? [h('p', { class: 'meta' }, h('b', {}, 'Equipe: '), u.equipe), h('div', { class: 'acoes' }, h('button', { class: 'btn perigo', type: 'submit' }, 'Retirar permissão'))]
            : [campoTexto({ id: `equipe-${u.id}`, rotulo: `Equipe de ${u.nome}` }), h('div', { class: 'acoes' }, h('button', { class: 'btn primary', type: 'submit' }, 'Conceder permissão'))]))))
      : h('p', { class: 'vazio' }, 'Ainda não há outras contas. Peça às equipes que criem a conta e volte aqui.'),
  ];
}

// ---------- Roteamento ----------

function mostrar(conteudo) {
  const usuario = servico.usuarioAtual();
  raiz.replaceChildren(cabecalho(usuario), h('main', { id: 'principal', tabindex: '-1' }, conteudo), h('footer', {}, 'Pipas no Ar'));
  const titulo = raiz.querySelector('h1');
  if (titulo && !raiz.querySelector('[aria-invalid="true"]')) titulo.focus({ preventScroll: true });
}

function render() {
  const usuario = servico.usuarioAtual();
  const [, rota = '', param = ''] = window.location.hash.split('/');
  const exigirPapel = (papel, fazer) => (usuario?.papel === papel ? fazer() : [alerta('erro', 'Você não tem acesso a esta tela.'), h('a', { class: 'btn primary', href: '#/' }, 'Voltar à lista')]);
  let conteudo;
  try {
    switch (rota) {
      case 'entrar': conteudo = telaEntrar(); break;
      case 'criar-conta': conteudo = telaCriarConta(); break;
      case 'cadastrar': conteudo = exigirPapel('lider_equipe', () => telaFormulario(usuario)); break;
      case 'editar': conteudo = exigirPapel('lider_equipe', () => {
        const f = servico.obterFestival(param);
        return f && f.equipe === usuario.equipe ? telaFormulario(usuario, f) : [alerta('erro', 'Você só pode alterar festivais da sua equipe.'), h('a', { class: 'btn primary', href: '#/' }, 'Voltar à lista')];
      }); break;
      case 'resultado': conteudo = telaResultado(usuario, param); break;
      case 'meus': conteudo = exigirPapel('lider_equipe', () => telaMeus(usuario)); break;
      case 'permissoes': conteudo = exigirPapel('administrador', () => telaPermissoes(usuario)); break;
      default: conteudo = telaLista(usuario);
    }
  } catch {
    conteudo = [alerta('erro', mensagemGenerica)];
  }
  aviso = null;
  mostrar(conteudo);
}

window.addEventListener('hashchange', render);
render();
