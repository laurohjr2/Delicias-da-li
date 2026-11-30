# Delícias da Li

Sistema local para registrar encomendas de bolos, kits, doces, salgados e ornamentos. Inclui cadastro de clientes e endereços, atalhos para WhatsApp e Google Maps, fidelidade, catálogo e controle de acesso.

## Instalar no Windows

Abra o Docker Desktop e, no PowerShell, execute:

```powershell
git clone https://github.com/laurohjr2/Delicias-da-li.git
Set-Location Delicias-da-li
git switch --track origin/feat/sistema-delicias-da-li
docker compose up --build -d
```

Os comandos pressupõem que a branch `feat/sistema-delicias-da-li` foi publicada no GitHub. Se a versão já estiver em `main`, use `git switch main`. Se o projeto já estiver clonado, execute `git fetch origin` antes de trocar para uma branch recém-publicada.

Abra http://localhost:3000 e crie a primeira conta administradora. Depois do login, a aba **Usuários** permite cadastrar administradores e operadores. Em **Identidade visual**, selecione e salve o arquivo da logo em PNG, JPG ou WebP de até 500 KB.

## Atualizar e operar

Execute os comandos dentro da mesma pasta do projeto para conservar o volume de dados.

```powershell
git pull --ff-only
docker compose up --build -d
docker compose ps
docker compose logs --tail 80 app
```

Use `docker compose down` para parar. O volume `delicias-data` conserva os dados entre reinícios e atualizações. O comando `docker compose down -v` apaga o banco. Se a porta 3000 estiver ocupada, defina `$env:APP_PORT = "3001"` antes de iniciar e acesse http://localhost:3001.

## Fluxo de trabalho

1. Em **Clientes**, cadastre o telefone com DDD e um endereço completo por linha. Marque **Cliente fidelidade** quando aplicável. A aba **Fidelidade** mostra os clientes marcados, com a quantidade e o valor dos pedidos concluídos.
2. Em **Kits e produtos**, ajuste os preços e cadastre salgadinhos e ornamentos conforme o cardápio. Os kits 1 a 5, bolos redondos, docinhos, cupcake e tortas das imagens já vêm cadastrados.
3. Em **Pedidos**, escolha o cliente, os produtos e a data de entrega ou retirada. Registre tema, cores, fatias, dedicatória, recheio, acréscimos, taxa, desconto e sinal. Edite o status conforme o pedido avança. Pedidos concluídos e cancelados aparecem no histórico.
4. Use **Ficha** para imprimir um pedido ou salvá-lo em PDF. **Consolidado** reúne os pedidos do cliente, exceto os cancelados. Valores dos itens são preservados no pedido quando o preço do catálogo muda. Os acréscimos dos recheios e decorações sob consulta são informados no pedido.

## Desenvolvimento sem Docker

Use Node.js 24 ou superior. Execute `npm start` e abra http://localhost:3000. O Node fornece o SQLite e o projeto não requer instalação de pacotes npm. Nesse modo, o banco é criado em `data/`.
