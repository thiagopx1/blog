# sumasu 澄ます

Blog pessoal do Thiago, publicado na Vercel com banco Neon (Postgres).

## Páginas

| Endereço | O que é |
| --- | --- |
| `/` | Home (sumasu · 澄ます · lista · sumaseba) |
| `/lista` | Todos os conteúdos publicados (`/lista?tag=…` filtra por hashtag) |
| `/sumaseba` | Um sussurro aleatório: luzes que levam a posts surpresa |
| `/bio` | Página 澄ます, com texto editável no admin |
| `/p/<slug>` | Um post |
| `/admin` | Painel: posts (editor em blocos), hashtags e bio |
| `/treino.html`, `/dicionario_comandos.html`, `/exercicios_desafios.html`, `/meal_prep_domingo.html`, `/resumo_conjunto_nascimentos.html` | Ferramentas pessoais, servidas como antes |

## Variáveis de ambiente (Vercel → Settings → Environment Variables)

| Nome | Valor |
| --- | --- |
| `DATABASE_URL` | Criada automaticamente pela integração Neon |
| `ADMIN_USER` | Usuário do admin |
| `ADMIN_PASSWORD_HASH` | Hash scrypt da senha (gere com `npm run hash-password -- 'sua senha'`) |
| `SESSION_SECRET` | Opcional. Qualquer texto longo e aleatório; trocar desloga todas as sessões |

A senha nunca fica no repositório: só o hash, e apenas nas variáveis da Vercel.
As tabelas do banco são criadas sozinhas na primeira requisição.

## Rodar localmente

```bash
npm install
DATABASE_URL=postgres://... ADMIN_USER=... ADMIN_PASSWORD_HASH='scrypt$...' npm run dev
# http://localhost:3000
```

## Estrutura

- `index.html`, `lista.html`, `sumaseba.html`, `bio.html`, `post.html`: páginas públicas (HTML + CSS + JS puro)
- `assets/`: estilos, fundo em gradiente (extraído do layout), granulado, scripts do blog e do admin
- `api/`: funções serverless da Vercel (`posts`, `tags`, `bio`, `images`, `auth`)
- `vercel.json`: rotas amigáveis (`/lista`, `/p/:slug`, `/img/:id`, `/admin`)
