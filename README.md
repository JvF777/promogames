# PromoGames

Compara o preço em reais de jogos e gift cards nas lojas brasileiras e mostra onde está mais barato hoje.

- **PC:** Steam, GOG e Microsoft Store direto das lojas; Epic, EA, Nuuvem, Ubisoft Store e Battle.net pela API do [IsThereAnyDeal](https://isthereanydeal.com).
- **PlayStation, Xbox e Nintendo Switch:** as lojas oficiais brasileiras, mais a Nuuvem.
- **Gift cards:** Hype Games, GCM Games e Nuuvem.

Só entram lojas que cobram em real. Nenhum preço é convertido de dólar.

## Rodar no computador

Precisa do Node.js 20 ou mais novo.

```bash
npm install
cp .env.example .env.local   # e coloque sua chave do IsThereAnyDeal
npm run dev
```

Abra http://localhost:3000.

A chave do IsThereAnyDeal é gratuita: crie um app em https://isthereanydeal.com/apps/my/. Sem ela, o PC mostra só Steam, GOG e Microsoft Store.

## Publicar na Vercel

1. Importe o repositório em https://vercel.com/new.
2. Em **Environment Variables**, cadastre `ITAD_API_KEY`.
3. Clique em **Deploy**.

## Como funciona

- Os preços são lidos no servidor e guardados por uma hora (`"use cache"`), para não pedir a mesma coisa às lojas a cada visita.
- As páginas da Nuuvem, Hype Games e GCM Games são lidas aos poucos, com pausa entre os pedidos. Se uma loja recusar o acesso, a leitura para e só tenta de novo mais tarde.
- Buscas e comparações têm limite por pessoa, para o site não sobrecarregar as lojas.

Feito com Next.js, Tailwind CSS, GSAP e Motion.

## Licença

O código está sob a [licença MIT](LICENSE). O nome, a logo e o mascote do PromoGames não fazem parte dela.

Site independente, sem vínculo com as lojas. Confira o preço final na loja antes de comprar.
