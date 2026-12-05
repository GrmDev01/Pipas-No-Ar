# Pipas no Ar

![CI](https://github.com/GrmDev01/Pipas-No-Ar/actions/workflows/ci.yml/badge.svg)

Site publicado: https://grmdev01.github.io/Pipas-No-Ar/

Plataforma web para divulgar festivais de pipa. Qualquer pessoa consulta a lista pública, sem conta. Líderes de equipe, com permissão do administrador, cadastram, editam e cancelam os festivais da própria equipe.

Projeto da disciplina Projeto de Software (Experiências Práticas). ODS 11, Cidades e Comunidades Sustentáveis. Todos os dados de exemplo são fictícios.

## Funções (requisitos)

| Código | Função | Onde está |
| --- | --- | --- |
| RF01 | Criar conta e entrar | `js/servico.js` (`registrar`, `entrar`) |
| RF02 | Lista pública de festivais, sem login | `js/app.js` (`telaLista`) |
| RF03 | Administrador concede e retira a permissão de líder | tela Permissões |
| RF04 | Líder cadastra festival | tela Cadastrar festival |
| RF05 | Líder edita e cancela festival da própria equipe | telas Editar e Resultado |
| RF06 | Filtro por período (desejável) | filtro na lista pública |

A primeira conta criada no sistema vira a do administrador. As seguintes são do público até receberem a permissão.

## Como rodar

Precisa só de um navegador atual e do Python (ou qualquer servidor de arquivos). Não há dependências para instalar.

```bash
python3 -m http.server 8080
# abra http://localhost:8080
```

Não abra o `index.html` direto pelo arquivo: o navegador bloqueia módulos e a criptografia da senha fora de `http://localhost` ou `https`.

## Testes

Precisam do Node.js 20 ou mais novo.

```bash
npm test
```

- Testes unitários: `tests/validacao.test.js` e `tests/seguranca.test.js`.
- Testes de integração: `tests/integracao.test.js` (conta, permissão, cadastro, edição, cancelamento, lista e filtro).

## Integração contínua (CI)

O arquivo `.github/workflows/ci.yml` roda a cada push e a cada Pull Request para a `main`: confere os arquivos principais, a sintaxe do JavaScript e executa `npm test`.

## Segurança (RNF01 e RNF02)

- Senha com mínimo de 8 caracteres, guardada só como hash PBKDF2-SHA-256 com sal individual, nunca em texto legível.
- Mensagem única para e-mail ou senha incorretos.
- Permissão conferida no serviço a cada operação, a partir do papel guardado, e não de dados enviados pela tela.
- Validação de tipo, tamanho e valores no serviço, que recusa campos vazios, status inválido e as marcas `<` e `>`.
- Texto digitado entra na página como texto (`textContent`), nunca como HTML, e a página tem uma política de segurança de conteúdo.
- Mensagens de erro genéricas, sem detalhes técnicos.
- Nenhuma chave ou senha administrativa no código.

## Limitações conhecidas

- **Os dados ficam no navegador de cada pessoa** (`localStorage`). Por isso, esta versão não compartilha festivais entre aparelhos: a lista que o público vê é a do navegador em que ela foi cadastrada. É uma versão para demonstrar o fluxo e as regras. Para uso real entre várias pessoas, a camada de dados (`js/servico.js`) deve ser trocada por um banco em nuvem, como o Cloud Firestore previsto no projeto, mantendo as mesmas regras.
- Sem um servidor, não há proteção real contra tentativas repetidas de login, nem regras de acesso no banco. Essas proteções dependem da troca acima.
- O prazo e o escopo deixaram de fora: aviso automático ao público e edição em lote.

## Estrutura

```
index.html          página única
css/estilo.css      estilos (contraste, áreas de toque de 44 px, foco visível)
js/app.js           interface e rotas
js/servico.js       regras, permissões e dados
js/validacao.js     validação dos campos
js/seguranca.js     hash de senha
tests/              testes automatizados
.github/workflows/  integração contínua
```
