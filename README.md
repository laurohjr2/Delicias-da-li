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

Abra http://localhost:3001 e crie a primeira conta administradora. Depois do login, a aba **Usuários** permite cadastrar, inativar e reativar administradores e operadores. Inativar uma conta encerra suas sessões. Em **Configurações**, cadastre o nome fantasia, a razão social, o CNPJ e a chave Pix. Você pode enviar a imagem do QR Code Pix emitido pelo seu banco e exibi-la nas fichas individuais e consolidadas. A chave em texto é opcional. A logo e o QR Code aceitam PNG, JPG ou WebP de até 500 KB.

## Abrir o sistema sem usar o PowerShell

No Docker Desktop, habilite **Settings → General → Start Docker Desktop when you sign in to your computer**. Após iniciar o contêiner pela primeira vez com o Compose, ele volta a subir automaticamente quando o Docker Desktop inicia, inclusive após entrar no Windows. Aguarde o motor do Docker ficar pronto e abra http://localhost:3001/login.

Use o PowerShell para instalar ou atualizar. Se parar ou remover o contêiner manualmente, inicie-o novamente antes de acessar o sistema. Ao migrar de uma execução direta com Node.js para o Docker, use **Configurações → Backup e restauração** para levar os dados da pasta local ao volume do Docker.

## Acesso por celular, tablet e internet

A interface se adapta ao navegador do celular e do tablet. Em telas menores, use o botão **Menu** depois de entrar. Quando hospedado, abra o endereço HTTPS do sistema no navegador do dispositivo. No PC que roda a instalação local, continue usando http://localhost:3001/login.

Para publicar, use Node.js 24 ou superior com `node:sqlite`, uma pasta de dados persistente e um proxy que termine o HTTPS e encaminhe ao servidor Node. O Compose atual publica a porta na interface local do servidor, para que apenas o proxy no mesmo host a exponha pelo subdomínio. Defina estas variáveis no ambiente do processo ou em um `.env` privado ao lado de `compose.yaml`:

```dotenv
PUBLIC_ORIGIN=https://pedidos.exemplo.com.br
ADMIN_SETUP_CODE=<código-aleatório-privado-com-pelo-menos-16-caracteres>
```

Use o subdomínio real em `PUBLIC_ORIGIN`, sem caminho. Essa variável ativa cookies de sessão com `Secure`, HSTS e validação de origem dos formulários. Gere um código de ativação aleatório e use-o para criar a primeira conta administradora antes de divulgar o endereço. Remova o código da configuração depois que a conta existir. Para migrar uma instalação, restaure o backup pelo painel e entre com uma conta do backup.

## Atualizar e operar

Execute os comandos dentro da mesma pasta do projeto para conservar o volume de dados.

```powershell
git pull --ff-only
docker compose up --build -d
docker compose ps
docker compose logs --tail 80 app
```

Use `docker compose down` para parar. O volume `delicias-data` conserva os dados entre reinícios e atualizações. O comando `docker compose down -v` apaga o banco. Se a porta 3001 estiver ocupada, defina `$env:APP_PORT = "3002"` antes de iniciar e acesse http://localhost:3002.

## Fluxo de trabalho

1. Em **Clientes**, cadastre o telefone com DDD e um endereço completo por linha. Marque **Cliente fidelidade** quando aplicável. A aba **Fidelidade** mostra os clientes marcados, com a quantidade e o valor dos pedidos concluídos.
2. Em **Kits e produtos**, pesquise por nome ou composição, filtre por categoria e disponibilidade, ajuste os preços e cadastre salgadinhos e ornamentos conforme o cardápio. Os kits 1 a 5, bolos redondos, docinhos, cupcake e tortas das imagens já vêm cadastrados.
3. Em **Pedidos**, escolha o cliente, os produtos e a data de entrega ou retirada. Registre tema, cores, fatias, dedicatória, recheio, acréscimos, taxa e desconto. Escolha a forma de pagamento combinada. Use **Registrar pagamento** para guardar a data, a forma e o valor de cada sinal, parcela ou quitação recebida. Edite o status conforme o pedido avança. O cartão **Concluídos no mês** conta as conclusões do mês corrente, pelo horário de Brasília. O **Histórico** abre no mês corrente. Para consultar meses anteriores, use a busca ou o filtro de datas. Para concluídos antigos sem data registrada, o sistema usa a data agendada como referência.
4. Use **Ficha** para imprimir um pedido ou salvá-lo em PDF. **Consolidado** reúne os pedidos do cliente, exceto os cancelados. Valores dos itens são preservados no pedido quando o preço do catálogo muda. Os acréscimos dos recheios e decorações sob consulta são informados no pedido.

## Dashboard e relatórios

- O **Dashboard** usa o mês selecionado. O faturamento líquido soma os pedidos registrados no mês, após descontos e excluindo cancelados. O recebimento do mês segue a data real de cada pagamento, inclusive de pedidos registrados em outros meses. **A receber** mostra o saldo atual das vendas daquele mês.
- Em **Relatórios**, selecione vendas por data de registro, pedidos por data agendada ou de conclusão, ou recebimentos por data do pagamento. Combine período, cliente, pedido, produto, status, modalidade e forma de pagamento. Use **Baixar CSV** para planilhas ou **Imprimir / PDF** para salvar uma cópia do relatório.
- Pedidos antigos sem data de registro usam a data agendada. Sinais antigos sem data e forma continuam no saldo do pedido e aparecem no relatório de recebimentos sem filtro de período. Se você souber os dados do sinal, use a opção de substituição na edição do pedido para registrar o pagamento completo.
- O botão **Modo escuro** ou **Modo claro** salva a preferência no navegador.

## Desenvolvimento sem Docker

Use Node.js 24 ou superior. Execute `npm start` e abra http://localhost:3001. O Node fornece o SQLite e o projeto não requer instalação de pacotes npm. Nesse modo, o banco é criado em `data/`.

## Agenda e operação

- Em **Agenda**, selecione um dia no calendário ou abra **Ver semana**. Os números nos dias representam pedidos agendados, exceto cancelados. O resumo de produção soma os itens dos pedidos em aberto. Um pedido é considerado atrasado após o horário final informado, ou após o horário inicial quando não há horário final.
- Use **Ativar alertas** na Agenda e autorize as notificações no navegador. O sistema verifica os pedidos de hoje e atrasos periodicamente enquanto uma aba do sistema está aberta. A agenda funciona mesmo em navegadores que só mostram os indicadores dentro do sistema.
- Em **Orçamentos**, cadastre a cotação e use **Enviar orçamento** para abrir uma mensagem pronta no WhatsApp. Após aprovação, use **Converter em pedido**. Os preços cotados e os detalhes da festa são reaproveitados. Em **Pedidos**, os atalhos **Enviar confirmação** e **Cobrar saldo** abrem mensagens para revisão no WhatsApp.
- Em **Kits e produtos**, os custos por unidade podem incluir ingredientes, embalagem e mão de obra. Novos itens de pedidos e orçamentos guardam o custo cadastrado naquele momento. Informe o custo da entrega no pedido para calcular a margem estimada em pedidos de entrega. Preencha zero quando a entrega não tiver custo. O relatório identifica os pedidos com custos completos e a margem é uma estimativa.
- Na edição do pedido ou do orçamento, use **Referências e aprovação do tema** para guardar até duas imagens e registrar a aprovação informada pelo cliente.
- Em **Configurações**, defina quantas compras concluídas valem um benefício de fidelidade. No cartão do cliente, abra **Fidelidade** e registre o benefício utilizado e consulte o histórico de resgates. Alterar a meta recalcula os benefícios disponíveis. Descontos são lançados no pedido.
- Em **Usuários**, o administrador pode ajustar, por operador, a edição do catálogo, o registro de pagamentos e o acesso ao dashboard financeiro e aos relatórios.

## Backup e transferência para outro computador

Em **Configurações → Backup e restauração**, use **Baixar backup**. Guarde o JSON em um local privado, pois contém os dados cadastrados e as contas de acesso. Para transferir, suba o sistema na outra máquina, crie uma conta administradora local, abra **Configurações** e selecione o arquivo em **Restaurar backup**. Digite a senha do administrador atual e confirme. A restauração aceita arquivos de até 63 MB, substitui os dados da instalação e encerra as sessões. Em seguida, entre com uma conta administradora que estava no backup. Uma cópia dos dados anteriores à última restauração fica disponível na mesma tela.

## Lista de compras e vendas

- Em **Insumos e compras → Estoque de insumos**, cadastre cada ingrediente na unidade que será usada nas receitas e informe o estoque disponível. Em **Kits e produtos**, edite o produto e cadastre o rendimento do lote em unidades de venda e os ingredientes usados nesse lote. Em **Planejar lista de compras**, a lista soma o que os pedidos ativos da semana exigem, desconta o estoque informado e mostra os itens que ainda precisam de receita. Atualize o estoque manualmente.
- Em **Orçamentos → Monte seu kit**, escolha os itens e quantidades do catálogo, informe o recheio e confira o total. A conversão conserva a composição, as personalizações e os preços do orçamento.
- Para registrar uma perda, edite o orçamento, marque **Recusado** e selecione o motivo. Em **Relatórios → Orçamentos perdidos**, filtre por data de criação, status ou motivo e exporte CSV ou PDF. A taxa de conversão compara os convertidos aos decididos, que são os convertidos e recusados.
- Em **Pedidos** ou **Agenda**, use **Registrar recebimento** e informe quem recebeu, a data e o horário reais. O registro conclui o pedido e gera um comprovante que pode ser impresso ou salvo em PDF.
- Em **Kits e produtos → Cardápio compartilhável**, gere um PDF com a logo e os produtos ativos agrupados por categoria. A foto de cada item pode ser cadastrada na edição do produto. Salve o PDF pelo diálogo de impressão e compartilhe o arquivo.

Administradores podem usar **Excluir pedido** na lista, na edição ou na ficha. A confirmação retira o pedido e seus pagamentos do histórico, da agenda, da lista de compras e dos totais. O registro de exclusão permanece no backup administrativo.

Em **Kits e produtos**, administradores podem confirmar a exclusão de um item. Ele sai do catálogo e do cardápio, mantendo o histórico e as receitas dos itens já usados em pedidos.

Na ficha de um pedido, use **Impressão A5** para uma ficha compacta em papel A5, no layout Paisagem. Em **2 fichas em A4**, escolha um segundo pedido ou repita o primeiro, atualize a prévia e imprima em A4, no layout Retrato, com uma página por folha. Desative os cabeçalhos e rodapés do navegador. Fichas extensas podem ocupar páginas adicionais.

Em **Pedidos**, marque os pedidos desejados e use **Imprimir selecionados em A4**. A prévia agrupa dois pedidos diferentes por folha, com uma ficha na última folha se a quantidade for ímpar. Em **Clientes → Histórico de pedidos**, consulte os pedidos de todos os meses daquele cliente, filtre por data agendada ou status e imprima a seleção em A4.

Em **Insumos e compras → Registrar compra**, informe data, mercado, quantidade e o valor pago por insumo. Depois de salvar, use **Anexar / ver notas** para arquivar as notas da compra em PDF, PNG, JPG ou WebP de até 2 MB cada. Administradores podem excluir uma compra com confirmação. Ela sai dos totais, e as notas vinculadas ficam no backup. Registre o estoque manualmente à medida que receber ou consumir insumos.

Em **Relatórios → Gastos com insumos**, filtre as compras por período ou fornecedor e exporte em CSV ou PDF. Os valores exibidos correspondem aos gastos registrados. No **Dashboard**, o gráfico mostra os cinco insumos de maior gasto no mês e reúne os demais em **Outros insumos**. As compras e as notas estão incluídas no backup.

Em **Pedidos** ou **Orçamentos**, use **Adicionar recheio** para incluir mais de um recheio e informe o acréscimo de cada linha. Esses valores entram no total e nas fichas. Use **Outros acréscimos** para cobranças adicionais, como decoração.
