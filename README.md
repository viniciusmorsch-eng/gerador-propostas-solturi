# Gerador de Propostas Solturi

Site para montar propostas comerciais da Solturi Energia Solar (recarga veicular, instalação de estação do cliente e analisador de potência) no padrão visual da marca.

**Abrir:** https://viniciusmorsch-eng.github.io/gerador-propostas-solturi/

## Como usar
- Preencha os dados no formulário à esquerda; a prévia das páginas A4 atualiza na hora.
- **Tipo de proposta:** recarga veicular, instalação (a estação é do cliente e aparece como "fornecida pelo cliente") ou analisador de potência.
- **Adicionar estação** (em Estação e plataforma) inclui modelos diferentes na mesma proposta, até 6. Requisitos do local, padrão de entrada e transformador somam todas as estações.
- **Opcionais** (totem, Smart Charging e padrão de entrada): só aparecem na proposta quando marcados, e aparecem como inclusos no valor.
- O texto do **padrão de entrada** é calculado pela potência e pela quantidade de estações, e pode ser substituído. O valor do padrão é opcional: em branco, a proposta não mostra valor.
- **Gerar proposta** abre a proposta pronta em outra guia, com os botões **Imprimir** e **Salvar PDF**. Se o navegador bloquear a guia, permita pop-ups para o site.
- **Baixar PDF** gera o arquivo direto no navegador. **Baixar HTML** gera um arquivo para abrir e imprimir (Ctrl+P › Salvar como PDF).
- **Salvar proposta** grava a proposta na planilha Google "Propostas Solturi" (uma linha por proposta). Qualquer navegador ou computador que abrir o site vê a mesma lista, que atualiza a cada 30 segundos.
- Se dois usuários tentarem salvar o mesmo número ao mesmo tempo, a segunda proposta é salva automaticamente com o próximo número livre.
- A numeração começa em 203 e segue a partir da maior proposta salva.

## Arquivos
- `index.html`: o site inteiro. O link da planilha fica na constante `API_URL`.
- `apps-script/Code.gs`: código do Apps Script publicado como App da Web (Executar como: Eu, Quem pode acessar: Qualquer pessoa). Se mudar o código, publique em Implantar › Gerenciar implantações › Editar › Nova versão, para manter o mesmo link.
