# Simulador de split payment

Página estática que estima quanto do faturamento mensal de uma empresa será retido de IBS e CBS pelo split payment, e quanto cai na conta.

> **Esta ferramenta não substitui um contador.** Os valores são estimativas.

## Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie estes arquivos para a branch `main`.
2. Abra **Settings → Pages**.
3. Em **Source**, escolha **Deploy from a branch**; depois, `main` e `/ (root)`.
4. Salve. O endereço será `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

Não há etapa de build.

## Rodar no computador

Abrir o `index.html` com dois cliques não funciona, porque o navegador bloqueia módulos JavaScript em `file://`. Use um servidor local:

```
npx http-server
```

Testes (Node 22 ou mais novo): `npm test`

## Atualizar as alíquotas

Edite `js/config.js`, incluindo a data de referência. Revise também os textos "O que ainda é incerto" e "Fontes" em `index.html`.

## Antes de publicar uma mudança

Troque o número depois de `?v=` em `index.html` e `js/app.js`, usando o mesmo nos dois. Sem isso, o navegador pode misturar arquivos novos com antigos por até 10 minutos.

## Limites da estimativa

- Não calcula Simples Nacional com tudo no DAS nem MEI.
- Não cobre setores com regime específico.
- Supõe compras com alíquota cheia e que nenhum crédito foi compensado antes do pagamento.
