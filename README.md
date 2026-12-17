# Landing page com captação de contatos (demonstração)

> **Projeto demonstrativo de portfólio.** A "Conta Clara Contabilidade", os preços e os serviços são **fictícios**.
> Não é um trabalho feito para cliente. A página bloqueia buscadores (`noindex` + `robots.txt`).

**Demonstração online:** https://landing-contabilidade-demo.vercel.app

![Página no computador](docs/capturas/01-computador-topo.png)

Página de vendas de um escritório de contabilidade online, com formulário de pedido de proposta que grava os contatos.
HTML, CSS e JavaScript puros (9 KB no total, sem fontes nem bibliotecas externas) e um servidor Node sem dependências.

## O que tem

- Seções: chamada principal, para quem é, como funciona, planos com preço, dúvidas frequentes, formulário.
- Formulário: validação acessível (mensagem por campo, `aria-invalid`, foco no 1º erro sem esconder o rótulo), máscara de
  telefone, botões "Escolher plano" que já preenchem o plano, número de pedido na confirmação.
- Servidor: revalida tudo, grava em SQLite, limita 5 envios por IP a cada 10 min, campo-isca e tempo mínimo contra robôs,
  limite de tamanho, cabeçalhos de segurança (CSP, nosniff, frame-ancestors), compressão brotli/gzip, bloqueio de `../`.
- SEO: título, descrição, Open Graph, `canonical`, dados estruturados (schema.org `AccountingService`).
- Contatos recebidos: `node scripts/contatos.mjs`.

## Como rodar

```bash
npm install          # só ferramentas de teste (Lighthouse e Playwright); a página não usa nenhuma
npm start            # http://localhost:4300
INDEXAVEL=1 npm start   # como ficaria num cliente real, sem o bloqueio de buscadores
```

## Publicar na Vercel

Já configurado (`vercel.json` + `api/contato.mjs`): a página é servida como arquivos estáticos e o formulário vira uma
função da Vercel com **a mesma validação, o mesmo limite por IP e a mesma proteção contra robôs** do servidor local
(regras em `lib/contato.mjs`). Na versão online o pedido **não é gravado** (é uma demonstração e ninguém deve deixar
dados reais nela): a confirmação mostra um número `DEMO-…` e avisa que nada foi gravado.

Importe o repositório em [vercel.com/new](https://vercel.com/new) (framework: "Other") e publique; nenhuma variável
de ambiente é necessária. Os cabeçalhos de segurança (CSP, nosniff, frame-ancestors) vêm do `vercel.json`.

## Testes e medições (16/12/2026)

```bash
npm run teste        # 12 testes ponta a ponta no Chrome (formulário, servidor, robôs, celular, teclado, console)
npm run lighthouse   # com o servidor no ar; relatórios em .lighthouse/
```

| Lighthouse | Celular (4G lento simulado) | Computador |
|---|---|---|
| Desempenho | 100 (LCP 0,8 s, CLS 0) | 100 (LCP 0,2 s) |
| Acessibilidade | 100 | 100 |
| Boas práticas | 100 | 100 |
| SEO | 66 com o bloqueio da demo · **100** com `INDEXAVEL=1` | idem |

Notas máximas são mais fáceis numa página leve, sem fotos e sem fontes externas. Num cliente real, fotos, vídeo, pixel de
anúncio e chat de terceiros derrubam esses números; o trabalho passa a ser mantê-los altos.

## Limites (o que um projeto real ainda pediria)

- Num cliente real, o formulário online gravaria num banco ou planilha e avisaria o dono (e-mail/WhatsApp).
- Aviso do contato por e-mail/WhatsApp para o dono: não incluído aqui (o projeto `automacao-solicitacoes` faz isso com n8n).
- Textos e preços criados para a demonstração; um cliente real traz os dele (e fotos, depoimentos reais, CNPJ, política de privacidade).
- Sem painel de contatos; só o script de listagem.
