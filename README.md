# Gerador de Propostas Solturi

Site para montar propostas comerciais da Solturi Energia Solar (recarga veicular, instalação de estação do cliente e analisador de potência) no padrão visual da marca.

**Abrir:** https://viniciusmorsch-eng.github.io/gerador-propostas-solturi/

## Acesso (login e senha)
- O site pede **usuário e senha**. Sem login, a planilha não entrega nem grava nenhuma proposta nem a tabela de preços.
- A sessão vale 7 dias no mesmo navegador. **Sair** (no topo) encerra na hora.
- **Criar usuário:** na planilha "Propostas Solturi", aba **Usuarios**, preencha uma linha nova com Login, Nome, Senha e Ativo = Sim. A senha digitada vira um código (hash) e some da planilha. Isso acontece na hora, se o script estiver dentro da planilha, ou no primeiro acesso ao site.
- **Trocar senha:** apague o código da coluna Senha e digite a senha nova.
- **Bloquear alguém:** mude Ativo para Não. A pessoa sai na próxima ação no site.
- **Função** (coluna E da aba Usuarios, lista suspensa):
  - **ADMIN**: acesso a tudo, inclusive o Ajuste de valores (tabela de preços) e todos os campos em R$.
  - **SUPERVISOR**: monta, salva e gera propostas com os preços já definidos na tabela. Não abre o Ajuste de valores e não altera campos em R$ (infraestrutura e serviços, valor total digitado, valores do padrão de entrada e do transformador, valores dos itens orçados, nem desmarca o cálculo automático). Ao editar uma proposta existente, mantém os valores que já estavam nela. A trava vale também no servidor: um salvamento que mude esses valores é recusado.
  - Função em branco vale como SUPERVISOR. Usuários que já existiam quando a coluna foi criada viraram ADMIN.
- Depois de 5 senhas erradas, o usuário fica bloqueado por 15 minutos.
- Cada proposta guarda **quem a criou** (coluna Criado por, gravada no primeiro salvamento e que não muda mais) e **quem a alterou por último** (coluna Atualizado por). Na lista de propostas salvas aparece "por Nome" de quem criou; a busca também acha pelo autor. Propostas salvas antes do login ficam sem autor registrado.
- **Gerar proposta, Baixar PDF e Baixar HTML salvam a proposta** na lista (com cliente preenchido e alterações ainda não salvas), para que toda proposta gerada apareça para os outros logins. A lista de propostas salvas mostra as de todos os usuários; ela se atualiza a cada 30 segundos e ao voltar para a guia.
- **Ver uma proposta pelo endereço:** `…/gerador-propostas-solturi/?ver=290` abre a proposta Nº 290 pronta (com Imprimir e Salvar PDF), depois do login, sem mexer no rascunho de quem está usando. "Abrir no gerador" carrega a proposta no formulário. O botão **Ver ↗** da aba Propostas do Portal Elettra usa esse endereço.
- **Portal Elettra (vendas):** a página de vendas do portal lê a lista de propostas com o login do próprio portal (Supabase). O Apps Script confere esse login no Supabase e só entrega a lista (não grava nada). Usa o acesso externo do Apps Script: depois de colar uma versão nova, rode `autorizarPortal` uma vez e aceite a autorização.
- O código do site fica público no GitHub (o repositório é público). O que fica protegido pelo login são os dados da planilha: propostas salvas e tabela de preços.

## Como usar
- Preencha os dados no formulário à esquerda; a prévia das páginas A4 atualiza na hora.
- **Cidade do cliente** (em Cliente): aparece na capa, abaixo do nome do cliente. Ao preencher, o site calcula a distância por estrada a partir de Jaraguá do Sul/SC (mapas do OpenStreetMap); a distância pode ser ajustada à mão. Até 50 km não há custo de deslocamento; acima disso, cada km adicional custa R$ 1,50 (distância de ida). O deslocamento entra no valor total, aparece como linha no investimento e nas condições gerais. Com valor total digitado (ou no analisador), digite o valor sem o deslocamento: a proposta soma.
- **Tipo de proposta:** recarga veicular, instalação (a estação é do cliente e aparece como "fornecida pelo cliente") ou analisador de potência.
- **Adicionar estação** (em Estação e plataforma) inclui modelos diferentes na mesma proposta, até 6. Requisitos do local, padrão de entrada e transformador somam todas as estações.
- **Opcionais** (totem, Smart Charging, padrão de entrada e transformador): só aparecem na proposta quando marcados, e aparecem como inclusos no valor.
- **Transformador**: ao marcar, escolha a potência ao lado (autotransformadores monofásicos de 4 a 12 kVA e trifásicos de 15 a 90 kVA, instalação interna ou externa). O site já sugere a potência pelas estações. O valor vem da tabela de autotransformadores em Ajuste de valores (preços iniciais da tabela com validade até 30/09) e pode ser substituído na proposta.
- O texto do **padrão de entrada** é calculado pela potência e pela quantidade de estações, e pode ser substituído. O valor do padrão é opcional: em branco, a proposta não mostra valor.
- **Gerar proposta** abre a proposta pronta em outra guia, com os botões **Imprimir** e **Salvar PDF**. Se o navegador bloquear a guia, permita pop-ups para o site.
- **Baixar PDF** gera o arquivo direto no navegador. **Baixar HTML** gera um arquivo para abrir e imprimir (Ctrl+P › Salvar como PDF).
- **Ajuste de valores** abre a tabela de preços: valor por unidade de cada estação WEMOB, dos totens (pequeno: 7,4 a 46 kW CA; médio: 30 e 40 kW CC; grande: 60 e 80 kW CC), dos autotransformadores e dos padrões de entrada. A tabela fica salva na planilha como o registro Nº 1, do tipo "precos" (não apagar).
- Com **Calcular pelo ajuste de valores** marcado (padrão nas propostas novas), o valor total é a soma de estações + um totem por estação + padrão escolhido + transformador + infraestrutura e serviços. Cada proposta guarda os preços da época: mudar a tabela não altera propostas já salvas.
- **Salvar proposta** grava a proposta na planilha Google "Propostas Solturi" (uma linha por proposta). Qualquer navegador ou computador que abrir o site vê a mesma lista, que atualiza a cada 30 segundos.
- Se dois usuários tentarem salvar o mesmo número ao mesmo tempo, a segunda proposta é salva automaticamente com o próximo número livre.
- A numeração começa em 203 e segue a partir da maior proposta salva.

## Arquivos
- `index.html`: o site inteiro. O link da planilha fica na constante `API_URL`.
- `apps-script/Code.gs`: código do Apps Script publicado como App da Web (Executar como: Eu, Quem pode acessar: Qualquer pessoa). Se mudar o código, publique em Implantar › Gerenciar implantações › Editar › Nova versão, para manter o mesmo link. Depois de colar uma versão nova, rode a função `configurar` uma vez pelo editor (cria a aba Usuarios e codifica as senhas já digitadas).
