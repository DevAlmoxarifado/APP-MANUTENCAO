# Controle de Manutenção (PWA)

Aplicativo de ordens de serviço, calendário, estoque e compras da equipe de manutenção.
Roda como site/PWA instalável e sincroniza pelo Supabase.

## Arquivos

- `index.html` — telas (login, início, OS, calendário, perfil, estoque, compras).
- `style.css` — aparência.
- `script.js` — toda a lógica do app (carregado por último).
- `dev.js` — **tudo do DEV** (super menu, Portão do DEV, contas DEV, ferramentas).
  Carregado **depois** do `script.js`.
- `supabase.js` — sincronização com o banco (carregado antes do `script.js`).
- `licenca.js` — **licença de uso**: geração/leitura dos códigos, bloqueio do app,
  cartão do cliente e painel do DEV. Carregado **depois** do `dev.js`.
- `pwa.js` — cartão de instalação e registro do service worker.
- `sw.js` — cache offline.
- `supabase.sql` — tabelas e políticas a colar no Supabase.

## Regras de trabalho neste projeto

- O `script.js` tem cerca de 4.500 linhas. **Nunca reescrever o arquivo inteiro**:
  usar edições pontuais (substituir um trecho exato) e conferir o trecho depois.
- Depois de qualquer edição, checar a sintaxe antes de entregar.
- Uma função com nome repetido no mesmo arquivo sobrescreve a anterior. Já houve
  esse problema com `estBaixo`/`estAbaixo` (nomes diferentes, regras diferentes).
- Não há Git no computador: não existe desfazer automático. Fazer cópia do
  arquivo antes de mudanças grandes.
- **Nunca editar arquivos via PowerShell** (`Get-Content`/`Set-Content` com
  `-replace` em massa). Isso já esvaziou o `script.js` uma vez. Usar sempre
  `edit_file` (trecho exato) e conferir o resultado com `read_file`.
- O histórico da conversa guarda o texto original dos arquivos lidos; em caso de
  perda, o `script.js` pode ser recuperado dele.

## Erros já corrigidos (não repetir)

- `kpi` existia duas vezes (assinaturas diferentes): a segunda apagava a primeira e
  os números dos relatórios de OS/estoque saíam trocados. A versão do relatório de
  estoque agora se chama `kpiCard` (local, dentro de `abrirRelEstoque`).
- `kvGet` e `abrirDB` podiam nunca responder (IndexedDB com erro/`onblocked`), o que
  deixava a inicialização parada na tela de login. Agora sempre caem no plano B
  (localStorage) ou devolvem vazio.
- Ajuste de contagem de inventário (`t: "ajuste"`) aparecia como entrada no relatório
  de movimentação e com o sinal invertido: `movimentosEstoque` e `movimentosDe`
  tratam o ajuste com o sinal gravado. O motivo vazio agora vira texto
  (`motivoMov`), não "undefined".
- `resumoCompras()` passou a devolver `aguardando` (o perfil usava `r.caminho`, que
  não existia na contagem "A comprar").
- Aviso "Nova OS para você" não depende mais do prazo (antes, uma OS designada para
  daqui a mais de 2 dias não avisava o técnico).

## Regras da conexão com o banco (supabase.js)

- **Nada é enviado antes de uma leitura bem-sucedida** (`sbOnline`). Sem isso, um
  aparelho sem internet podia subir dados velhos por cima dos de outro aparelho.
- Leitura paginada de 1000 em 1000 (`sbLerTabela`): o Supabase corta a resposta em
  1000 linhas; sem paginar, dados sumiam quando a lista crescia.
- `sbLerTabela` e todas as listas vindas do servidor passam por `sbLista()`
  (garante array), e `sbMapa` ignora registro sem `id`.
- Falha de rede é silenciosa (só liga o ícone de nuvem vermelha) e tenta de novo;
  falha de permissão/schema mostra o motivo em `sbMotivoErro`.
- Cada lote enviado é marcado em `sbSnap` logo após o `upsert`; se o envio falhar no
  meio, o que já subiu não é reenviado.
- Erro de bucket de fotos é avisado **uma vez** (`sbAvisouBucket`) e não impede a
  sincronização do resto.
- `sbAtualizar` não sobrescreve a tela quando o servidor devolve equipe vazia
  (`if (!usuarios.length) return`).
- Evento `online` do navegador dispara `sbAtualizar()` na hora.
- **Não há indicador de conexão no topo** (removido a pedido do usuário: poluía a
  tela inicial). `atualizarSinc()` existe só para manter o antigo `#sinc` escondido.
  O diagnóstico fica em **Perfil > Dados e backup > Conexão com o banco**
  (`abrirDadosConexao`), com o botão **Testar agora** (`testarConexao`), que lê uma
  linha de cada tabela e mostra o motivo de qualquer falha.
- Avisos de conexão continuam aparecendo como `toast` quando algo dá errado (falha
  de permissão/schema e bucket de fotos ausente, este último uma vez só).
- Em telas estreitas o topo fica apertado: o `.topo-textos` tem `flex:1` e espremia
  os botões. Por isso nada de ícone extra no meio — só o sino (42x42) e o avatar.
- Ao publicar mudanças em `supabase.js` (ou em qualquer arquivo em cache), subir
  `VERSAO` no `sw.js` (atual: v47), senão o app instalado continua com o arquivo antigo.

## Trocar o banco de dados pelo próprio app (v34)

- **Perfil > Dados > Trocar o banco de dados** (cartão só para líder): `abrirTrocarBanco()`
 abre uma folha com **Project URL** e **Chave** (publishable / anon), mostra antes o banco
 em uso (`renderBancoAtual`, chamado em `renderSub` quando `viewAtual === "p-dados"`) e
 salva com `salvarTrocaBanco()`.
- A escolha fica **no aparelho** em `localStorage "mc_banco"` (`{url, key, em}`), lida no
 topo do `supabase.js`: se existir, substitui `SB_URL`/`SB_KEY` **antes** do `createClient`.
 Sem ela, valem os valores do arquivo. `sbBancoEsquecer()` volta ao banco do `supabase.js`
 (botão "Voltar ao banco do arquivo", `voltarBancoArquivo()`); depois sempre recarrega.
- `sbBancoNormalizar()` limpa o que a pessoa cola: aceita sem `https://`, aceita o endereço
 do painel (`supabase.com/dashboard/project/xxxx`) e tira `/rest/v1`, `/auth/v1` e barras.
- Validações: endereço precisa virar `https://algo.algo`, chave com 20+ caracteres e a chave
 **service_role é recusada** (não pode ficar no app). Campos com erro usam `.campo.invalido`.
- Trocar o banco **não apaga** os dados do aparelho (poderia ser o mesmo cliente). Para
 cliente novo, o passo seguinte continua sendo **Recomeçar com outro cliente**; por isso o
 texto desse cartão e o `RECOME.html` agora citam a tela nova. O `RECOME.html` mostra o
 endereço do banco configurado no aparelho.
- `sbMotivoErro` de chave/endereço inválido aponta para a tela nova, não mais para o arquivo.

## Cliente novo / banco novo (recomeço)

- `RECOME.html`: passo 1 apaga os dados deste aparelho (`mc_limpo = 1`) e **reabre o app
  na mesma aba** (`./?recome=1`); passo 2 liga `empresa.sai = 1` e zera `sbSnap`.
- "Modo limpo" (`empresa.sai === 1`) **nunca** cria a equipe/OS de exemplo. A trava
  também fica no localStorage (`mc_limpo`), porque o app abre algumas vezes durante o
  recomeço e em alguma delas o `sai` ainda não foi lido do banco.
- `iniciarApp` decidiu o modo antes do `normalizar()`: lista vazia vinda do servidor
  (`r.length` com zeros) liga o modo limpo, em vez de chamar `dadosIniciais()`.
  Antes, `!usuarios` era falso para `[]` — a equipe de exemplo aparecia no app novo
  e subia para o banco do cliente (o banco antigo voltava a receber registros).
- `salvar()` grava `empresa.sai` **sempre como número** (1 ou 0): um `false` no lugar
  do valor fazia as OS de exemplo voltarem.
- Com a equipe vazia, a tela de login mostra **"Bem-vindo! A equipe ainda não foi
  cadastrada"** e o botão **Criar o primeiro líder** (`primeiroAcesso`, usa a janela
  `pedirValor` com campo de digitação: nome e senha de 4 números).
- **A janela `pedirValor`/`pedirConfirmacao` (`#dlgConf`) tem `z-index: 10001`**
  (era 5000). Com 5000 ela abria **atrás** da tela de licença (`#licBloqueio`, 9999)
  e do login por cima dela (10000): no app bloqueado, "Criar o primeiro líder"
  parecia não fazer nada (o botão só respondia ao Enter, que ia para o campo
  escondido).
- `pedirValor` **não fecha mais a janela antes** de chamar o `ok(v)`; quem fecha é o
  próprio `ok` (com `fecharDlg()`), depois de validar. Assim o erro aparece na
  janela (`.dlg-erro-primeiro`, campo `.invalido`) — o `toast` fica atrás da tela de
  bloqueio — e o botão de confirmar não fica morto quando a validação falha.
  Quem usa `pedirValor` (primeiro líder, código do DEV, conta DEV, licença) chama
  `fecharDlg()` no caminho de sucesso.
- Ao criar o primeiro líder, `localStorage.mc_limpo` é removido: sem isso o app
  voltava com a equipe vazia ao reabrir e pedia o primeiro líder de novo.


- Projeto: `llmwmqmkqhwjvilkpseq`. Tabelas `ordens`, `usuarios`, `eventos`,
  `avisos`, `estoque`, `compras` e `config` existem e respondem.
- **O bucket `fotos` NÃO existe**: as fotos ficam em base64 neste aparelho até o
  `supabase.sql` ser rodado no SQL Editor (a parte do Storage cria o bucket).
- Avisos que apontavam para OS apagadas foram removidos do banco.

## Observações conhecidas

- A pasta `icons/` **existe** e já tem `icon-192.png`, `icon-512.png`,
  `icon-maskable-512.png`, `apple-touch-icon.png` e `favicon-32.png` (o app instala
  com o ícone certo).

## Compartilhar OS

- WhatsApp (texto): `compartilharOS`/`resumoOS`; PDF: `pdfOS`/`pdfMontarOS` (jsPDF 2.5.1 via cdnjs, carregado no `index.html`).
- Quem pode compartilhar: líder em qualquer OS, técnico nas suas (`podeCompartilharOS`), em qualquer status.
- Botão de compartilhar: só PDF (`pdfOS`); o texto para WhatsApp (`compartilharOS`) ficou sem botão.
- Assinatura do técnico: campo `assinatura` da OS (JPEG pequeno em base64). Quadro no formulário (`sigForm`, só técnico) e na tela da OS (`sigSheet`); funções `sigIniciar`/`sigLimpar`. Sai na caixa "Fim do Trabalho" do PDF.
- Fotos no PDF (celular): `pdfCarregarImagem` tentava desenhar a foto no canvas e, se o
  navegador bloqueasse (arquivo vindo do cache do service worker ou foto ainda não baixada),
  entrava uma caixa vazia sem avisar. Agora **toda foto que é link é baixada e lida como
  base64** (`pdfFotoBase64`, fetch com `cache: "no-store"`) antes de ser desenhada; só depois
  tenta o link direto. Se ainda falhar, a caixa mostra "foto nao carregou" e um aviso
  (`toast`) conta quantas ficaram fora. Era o caso do celular: o link do Supabase desenhava
  no canvas, mas o `toDataURL` estourava ("Tainted canvases may not be exported") em silêncio
  e o PDF saía sem as fotos. A tela da OS avisa que as fotos vão no botão **Compartilhar PDF**.
- Bibliotecas de fora (jsPDF e supabase-js) no `index.html` usam `defer`: se uma delas
  demorar ou falhar, o `script.js` roda do mesmo jeito (antes um erro ali parava tudo).
- Hora da OS: campo `concluidaHora` ("HH:MM"), gravado ao finalizar (`finalizarOS`) e ao registrar serviço de campo. OS antigas não têm hora; o PDF mostra só a data nelas (`fmtDataHoraOS`).

## OS aberta pelo técnico (revisão de 11/11)

- **"Minhas" voltava ligado**: `iniciarSessao` e `salvarOS` deixam `soMinhas = false`,
  então a lista mostra as OS dos colegas (somente leitura). `passa()` continua
  escondendo as dos outros quando o chip "Minhas" está ligado.
- **OS do técnico nasce EM ANDAMENTO** (decisão de 11/11, substitui a caixinha
  "Abrir esta OS agora"): `salvarOS` grava `status: "andamento"` + `aberta`/`abertaHora`
  e `data` = hoje; `concluida`/`concluidaHora` só entram em `finalizarOS`. O botão do
  formulário diz **Abrir OS** e a descrição do problema é opcional (o serviço realizado
  é cobrado depois, ao finalizar, na tela da OS). O bloco "Registrar serviço feito /
  Designar a outro técnico" (`#cModo`, `#segModo`, `setModoDesig`) saiu da tela do
  técnico; `modoDesig` continua existindo (falso) para o código do líder. O cartão
  `#cAndamento` agora é só explicativo (sem checkbox).
- **Fluxo**: técnico abre a OS → fica em "Em andamento" → entra em **Minhas** → abre a
  OS → confere fotos/materiais/assinatura → **Finalizar OS**.
- **Aviso ao líder**: `avisarLideres(acao, o, op)` avisa todo `papel === "admin"`
  (menos quem fez a ação) ao criar/designar/finalizar OS. Na **exclusão** o líder
  também é avisado mesmo quando foi ele quem apagou (`excluirOS` chama com
  `{ semExcluir: false }`). O aviso entra em `avisos` (sino, notificação e lista).
  Aviso de OS excluída usa `tipo: "av"` em `alertas()` (a OS já não existe, então
  não deve chamar `abrirOS`).
- **Designar a outro técnico continua no formulário do técnico** (`#cModo`, `#segModo`,
  `setModoDesig`): botão "Abrir OS para mim" (padrão, fica em andamento) e
  "Designar a outro técnico" (modo do líder: origem `designada`, `status aguardando`,
  avisa líder e técnico). Em `rotulosForm` o botão diz "Designar OS" nesse modo.
- `notificarSistema` guarda em `mc_n_<sessao>_<dia>_os` as OS já notificadas no dia,
  para o pop-up de abrir/finalizar/excluir não repetir a cada sincronização.
- **Técnico edita e exclui a própria OS de campo em andamento**: `podeEditar`,
  `excluirOS` (técnico só apaga `origem === "campo"` e `tecId === sessao`; OS
  finalizada com assinatura só o líder apaga). Botões **Editar OS**, **Finalizar OS**
  e **Excluir** na tela da OS; fotos, materiais e assinatura liberados no "andamento".
- `finalizarOS` não sobrescreve `concluida`/`concluidaHora` se já existirem.
- Ao criar OS o app agora avisa: o líder (OS de campo) e o técnico escolhido (designada).
- **Exclusão não chegava ao servidor**: `sbCarregar` só salvava o retrato (`sbSnap`)
  no fim; quando caía no plano B ele ficava vazio e o app reenviava tudo, nunca
  apagando no banco. Agora o retrato é montado em `sbCarregarDeVerdade` e no
  `iniciarApp` do `script.js` (logo após `normalizar()`), e `sbEnviar` espera a
  leitura terminar (`sbTravaLida`).
- **Tela de carregamento travada**: `sbCarregar` desiste da espera em 9 s e abre com
  os dados do aparelho (`sbLento`; se a leitura terminar depois, atualiza a tela).
  `iniciarApp(r)` no `script.js` concentra a abertura e tem plano B em caso de erro.
- `sw.js` está na **v34** (v33 → v34: troca do banco de dados pelo próprio app, em
  Perfil > Dados). Antes: v32 → v33 (recomeço com outro cliente à prova de falhas e botão
  "Criar o primeiro líder" no login vazio). Ver seções próprias.
- Versão anterior: **v31** (v30 → v31: no perfil do colega só aparecem as conquistas ganhas,
  sem progresso e sem "Próximos objetivos"; o nível das conquistas virou selo `conq-selo-nivel`).
  Antes: v29 → v30 (perfil do colega com foto e nível); v28 → v29 (barra de EXP e nível
  do perfil); v27 → v28 (Ranking do mês com meses passados); v26 → v27 (Acesso no perfil).
  Cópias antigas (`script.backup-*.js`, `supabase.backup-*.js`) foram apagadas da pasta;
  guardadas fora do projeto em `Desktop\Backup-Controle-de-OS`.

## Aviso de app desatualizado (janela "Atualização do aplicativo", v32)

- Quando a versão publicada (`VERSAO` do `sw.js`) é diferente da que o aparelho está
  rodando (`mc_versao_rodando`), o app mostra **duas coisas** em `pwa.js`:
  a faixa fina `#avisoVersao` (topo, sempre que houver versão nova) e a **janela
  `#upd`** (cartão central, `pwaAbrirAviso`) com o botão **Atualizar agora**
  (`pwaAtualizarAgora`).
- A janela aparece **ao abrir o app** (e quando volta para a tela), uma vez por
  abertura. Não abre com a senha aberta no login (`#loginPin` visível) nem em
  `viewAtual === "nova"` — nesses casos ficam a faixa do topo e o cartão do Perfil.
- **Decisão do usuário (v34): a janela não tem "Agora não".** Um botão só,
  **Atualizar agora** (`pwaAtualizarAgora`), que baixa e recarrega. Tocar fora da
  janela balança o cartão (`upd-tremi`) em vez de fechar.
- Conferência: `pwaVerificarAtualizacao()` → `pwaConferirVersao()` lê `sw.js` com
  `cache:"no-store"`, tenta de novo em 15 s/60 s, a cada 15 min, ao voltar `online`
  e ao ficar visível (`document.onvisibilitychange`, não `addEventListener`, para não
  duplicar ouvintes). Sem internet, a janela não abre.
- Texto muda conforme o caso (`pwaPreencherJanela`): app instalado com service worker,
  navegador com 1ª visita (`pwaSemServiceWorker`) ou navegador sem service worker.
- CSS: `.upd`, `.upd-card`, `.upd-ico`, `.upd-txt`, `.upd-dica`, `.upd-depois`
  (z-index 4000, acima do login 3000).
- "Atualizações e conexão" (Perfil) mostra o mesmo estado e tem o mesmo botão.

## Perfil do colega (toque no nome/ranking)

- `abrirConquistas(id)` (toque no ranking, no pódio ou em "Ver todas as conquistas")
  abre uma folha com: **foto** (`avatarHTML` com a classe `perfil-aberto-av`; sem foto
  mostra a inicial), nome, função, **selo "Nível N"**, a **barra de EXP** do perfil
  (`expDe`), os 3 números, o selo do nível de conquistas e **só as conquistas já
  ganhas** (agrupadas por categoria; categoria sem conquista não aparece).
- **Não mostrar progresso** nessa folha: nada de "12 de 25", barra de conquista nem
  "Próximos objetivos" (aquele progresso fica só no próprio perfil do técnico).
- Só abre para `papel === "tecnico"` (líder e compras não têm conquistas/EXP).
- Classes CSS: `.perfil-aberto`, `.perfil-nivel-badge`, `.perfil-exp` e `.conq-selo-nivel`.


## Nível do perfil (barra de EXP)

- **Não confundir**: `conqNivel`/`CONQ_NIVEIS` é o nível das CONQUISTAS (soma dos XP
  das conquistas, nomes "Aprendiz...Imortal", com teto). O nível do PERFIL é outro:
  `nivelExp`/`expDe`, sem teto, mostrado no cartão `#expCard` do Perfil.
- EXP por OS finalizada (`expOS`): 10 + 4 no prazo + 3 fotos antes/depois + 2 relatório
  (designada) = 10 a 19. `expTotal(tecId)` soma `osDoTec` (ignora OS com `zerada`).
- Escala (`expDoNivel`): `EXP_BASE = 100` e `EXP_FATOR = 1.45` → 100, 145, 210, 305,
  442, 641, 929, 1.348... O nível não tem limite. Com ~140 EXP/mês: nível 5 em ~9
  meses, nível 10 em ~5 anos, nível 15 em décadas (bem "hard" de propósito).
- `renderExpCard()` só aparece para `papel === "tecnico"` (líder e compras não têm).
  Chamado em `renderPerfil()`.
- `avisarSubiuNivel(tecId, nivelAntes, xpAntes)` abre o modal `#expModal` na tela do
  próprio técnico quando `finalizarOS` faz o nível subir (usa `confeteHTML`).
- "Zerar conquistas e ranking" (`zerarConquistas`) também zera a EXP, porque usa
  `o.zerada` nas OS antigas.
- O cartão de conquistas agora escreve "Conquistas: nível N" para não confundir com o
  nível do perfil.


## Ranking do mês (meses passados)

- Aba **Mês** do ranking (`renderRanking`): setas ← → e uma lista (`rank-mes-nav`)
  para escolher o mês. `rankMes` guarda a escolha ("" = mês atual); `setRankMes(ym)`
  valida e bloqueia mês futuro; `rankMesSel()` cai no mês atual se a escolha for
  inválida. `todosOsMeses()` monta a lista do mês atual até o mês mais antigo com OS
  finalizada (máx. 120). `mesAdd(ym, n)` anda meses; `mesValid` confere "AAAA-MM".
- Faixa `rank-campeao`: `vencedoresMes(mes)` mostra o campeão do mês escolhido
  (empate em pontos e OS divide o título); no mês atual mostra "(até agora)".
- As conquistas "Técnico do mês"/"Tricampeão" continuam usando só meses fechados.
- Para testar sem senha: o `script.js` tenta registrar eventos em elementos que só
  existem no `index.html` (linha do `$("fTitulo").addEventListener`). Se rodar fora do
  `index.html`, rode o teste num `<script>` extra no fim do body, com `$`, `esc`,
  `toast`, `avatarHTML`, `abrirConquistas` e `statsTec` definidos antes do `script.js`.


## Acesso dos membros (troca pelo líder)

- No editor de perfil (`abrirEditor`), quando quem abre é líder e **não** é o próprio
  perfil, aparece o campo **Acesso** (`edPapel`, só no editor) com as mesmas opções do
  cadastro (`PAPEIS`/`opcoesPapel`): Técnico, Compras ou Líder.
- `salvarEditor` grava `u.papel`; se a função da pessoa era a padrão do papel antigo
  (`funcaoPadraoDe`), ela acompanha o novo papel; se era personalizada, é mantida.
- `acessoMudou(u, antes, depois)`: avisa no sino a pessoa afetada e os outros líderes.
- **Nunca deixar a equipe sem líder**: trocar o acesso do único líder ou removê-lo é
  bloqueado com aviso (`salvarEditor` e `removerTecnico`).
- No cadastro de novo membro (`index.html`, `#eqPapel`) as opções continuam escritas
  direto no HTML.

## Papel DEV, super menu e Portão do DEV (v35)

- **Três funções de acesso**, não confundir:
  `ehAdmin()` = líder **ou** DEV (vê tudo que o líder vê, em qualquer tela);
  `ehDev()` = só o papel `dev`; `soDev()` = `ehDev()` ou o Portão do DEV aberto
  nesta sessão (`devBancoAberto`). `soDev()` é usado nas travas de banco, backup,
  recomeço e zerar conquistas.
- **Ninguém da equipe vê o painel do DEV**: `#menuDev` (`.menu-dev`) fica
  `display:none` no HTML e só `renderDevUi()` (em `dev.js`) mostra, e apenas quando
  `ehDev()`. Os cartões `.so-dev` (Dados e backup, banco, recomeço) só aparecem com
  `.papel-dev` no `<body>` / `soDev()`.
- **O líder perdeu o "Dados e backup"** (pedido do usuário): o cartão do perfil agora
  é `.so-dev`; a tela `p-dados` mostra banco, recomeço, backup e zera-conquistas só
  para o DEV. A parte "Conexão com o banco" continua para todos.
- **Contas DEV só nascem pelo Portão do DEV**: **20 toques no logo do login**
  (`#loginLogo onclick="devToqueLogin()"`, até 2,5 s entre toques; aos 15 aparece o
  aviso "Faltam 5 toques") pedem o código (`pedirValor`), e depois `abrirModoDev()`
  oferece entrar como DEV, criar conta DEV ou abrir a troca de banco. O botão
  "Acesso do DEV" (`#btnDevLogin`) existe no HTML mas fica `display:none`
  (pedido do usuário). `PAPEIS` (editor de perfil) e `#eqPapel`
  (cadastro) **não têm** a opção DEV; `addTecnico`, `salvarEditor` e `removerTecnico`
  recusam mexer em conta DEV quando quem age não é DEV.
- `abrirPortaoDev()` **sempre** usa a janela `pedirValor` (camada 10001). Com a
  licença vencida ele não chama mais `devPortaoBloqueio()`: era outra tela, e o
  formulário dela confundia quem só queria digitar o código.
- `devPortaoGuardarCodigo()` marca `devPortaoOk = true` (só nesta abertura do app).
  `devCriarConta` aceita `devCodigoGuardado || devPortaoOk || ehDev()`: antes, com o
  código de fábrica (que não é gravado, para não "queimar" o código), "Criar a
  primeira conta DEV" respondia **"Confirme o código do DEV primeiro"** logo depois
  de a pessoa ter confirmado.
- **A folha (`#sheet`) e a camada escura (`#overlay`) ficam em 10003/10002**, na frente
  do login (3000), do login sobre a licença (9998) e atrás só das janelas do app
  (`#dlgConf` = 10001... conferir). Motivo: o Portão do DEV abre a folha com a tela de
  login ainda à vista; em 1000/1001 ela nascia atrás do login, e em 3001/3002 ficava
  atrás do `.login.por-cima` (licença vencida) e não aceitava toque.
- **Senha do DEV**: `CODIGO_DEV` = **`@NDrew7x4c6`** (pedido do usuário: a mesma em
  todos os apps que ele vende). Ela vale sempre depois de conferida em
  `devCodigoConfere()` — a comparação é na ordem: senha padrão → código do banco
  (`empresa.dev.codigo`) → código deste aparelho (`localStorage "mc_dev_codigo"`).
  Assim, um código trocado por um cliente antigo num app antigo **não tranca o DEV
  fora** depois de atualizar. O código real fica em `empresa.dev.codigo` (tabela
  `config`, vale em todos os aparelhos) e em `localStorage "mc_dev_codigo"` (deste
  aparelho). `devSelo()` mostra um resumo (C#####) sem revelar a senha.
  Troca em Ferramentas DEV > `devTrocarCodigo()` (8+ caracteres).
- **Conta DEV não é equipe**: `primeiroAcesso()` só abre o aviso "A equipe já está
  cadastrada" quando existe alguém com `papel !== "dev"`. Um banco só com o DEV cria o
  primeiro líder normalmente (e a conta DEV é preservada: `usuarios = jaTem.concat([líder])`).
  `renderLogin`, `renderEquipe` e o "modo limpo" (`modoLimpo` no carregamento) usam a
  mesma regra `papel !== "dev"`.
- **Depois de criar o primeiro líder o app entra com ele** (`entrarComLider`). Se a
  licença estiver vencida, `iniciarSessao` recusa (correto: só o DEV entra sem licença);
  aí o aviso aparece dentro de `#loginErro` e o app fica na tela de login (o toast fica
  atrás do bloqueio).
- **Conta DEV oculta da equipe**: `papel === "dev"` não aparece na lista de usuários do
  login (`renderLogin`), não aparece na tela Equipe para quem não é DEV (`renderEquipe`),
  `selecionarLogin` e `abrirEditor` recusam a conta DEV fora do Portão, e o Perfil >
  Equipe só mostra `· DEV (oculto)` para o próprio DEV. O botão "Criar o primeiro líder"
  na tela de login só some quando existe alguém que **não** é DEV
  (`usuarios.some(u => u.papel !== "dev")`): antes, um banco só com a conta DEV ficava
  sem lista e sem botão (tela morta).
- **Criar conta DEV pelo Portão já entra no app** (`devCriarConta` → `iniciarSessao`):
  antes chamava `devEntrarComo()`, que pedia a senha de 4 números outra vez — e o aviso
  de erro ficava atrás da janela, parecendo que o botão não fazia nada.
- **Ordem das camadas (z-index)**: `#licBloqueio` 9999 · `.login` 3000 ·
  `.login.por-cima` 9998 · `#overlay` 10002 · `#sheet` 10003 · `#dlgConf` 10004. A folha
  tem de ficar na frente do login sobre a licença, e a janela na frente da folha.
- **Senha do DEV**: o Portão pede "Senha do DEV" e a senha errada aparece dentro da
  janela (`avisoDev()`), porque o toast fica atrás da tela de bloqueio da licença.
  `devTrocarCodigo` continua existindo para trocar a senha do cliente, mas a senha
  padrão sempre vale (ver acima).
- **Trocas de banco/backup/recomeço** pedem `soDev()`; quem abre pelo Portão entra
  com `devBancoAberto` e ganha essas telas sem estar logado.
- Abrir a janela "Ferramentas DEV" (`abrirDevFerramentas`): banco, código, contas DEV,
  forçar envio, relatórios, dados e versão.
- CSS novo em `style.css`: `.menu-dev`, `.dev-selo`, `.dev-secao`, `.dev-grade`,
  `.dev-bloco`, `.dev-portao`, `.dev-banner`, `.so-dev`.
- `sair()` limpa `papel-dev`, `devBancoAberto` e `devCodigoGuardado`.
- O papel DEV aparece no login e na lista da equipe como "DEV · ...".

## Licença de uso (v36)

Regras pedidas pelo usuário: o cliente paga a mensalidade, o DEV gera um código de
**1 a 12 meses** e o cliente digita no app. Quando vence, o app fica **bloqueado**
até a renovação. O líder vê os dias que faltam e pode contratar mais meses.

- **Arquivo**: `licenca.js` (carregado depois do `dev.js`). CSS em `style.css`
  (bloco "LICENÇA DO APLICATIVO"). Tela de bloqueio: `#licBloqueio` no `index.html`.
- **Código de licença**: `LIC-MMSS-XXXXXX` (MM = meses, SS = número de controle 01-99,
  XXXXXX = assinatura). `licGerarCodigo(meses, seq)` / `licLerCodigo(txt)`.
  A assinatura usa `LIC_CHAVE` + `licHash` (contas simples, igual em qualquer
  navegador; **não** usar `Math.imul`, que muda de resultado com o tempo).
  Ao ler, o prefixo "LIC" fica fora da troca de letras parecidas (O→0, I/L→1).
- **Onde fica**: `empresa.licenca = { ate, meses, seq, desde, ativada, vezes,
  ultimoCodigo, manual? }` — vai para a tabela `config` do Supabase junto com a
  empresa, então vale em todos os aparelhos do cliente. Datas em `AAAA-MM-DD`.
- **1 mês = 30 dias** (`LIC_DIAS_MES`). Renovar antes do fim **soma** ao tempo que
  resta; renovar depois de vencida conta a partir de hoje.
- **Situação** (`licSituacao`): `ativa`, `vencendo` (≤ 7 dias), `vencida`, `sem`.
  `licDiasRestantes()` devolve negativo quando venceu e `null` sem licença.
- **Teste de 15 dias por líder** (`LIC_TESTE_DIAS`): ao entrar pela primeira vez, um
  líder (`papel === "admin"`) ganha `usuarios[i].teste = { de, ate }` (15 dias). O teste
  vale como licença **para a equipe inteira**: `licTesteDaEquipe()` /
  `licTesteEquipeAtivo()` / `licTesteEquipeAte()` acham o teste válido de qualquer líder e
  `licAtiva()` libera técnicos e compras enquanto ele durar (`licDiasRestantes()` e
  `licSituacao()` também usam o teste da equipe quando o usuário logado não é líder).
  `licPaga()` diz se é licença paga. Regra: **um teste por app** —
  `licIniciarTeste()` só começa se nenhum usuário já tem `teste.de`; ou seja,
  líder criado depois (pelo DEV em Equipe) não ganha outro. O DEV apaga o histórico em
  Ferramentas DEV > Licença do cliente > "Apagar o teste" (`devLicZerarTeste`) e pode
  estender o teste com `devLicEstenderTeste(15|30)` (botões "+15/+30 dias de teste"),
  sem gerar código. O cartão `#licCard` do técnico mostra só os dias que restam do teste
  da equipe (sem preços/botões de compra); a tela de bloqueio do técnico manda falar com
  o líder.
  `licIniciarTeste` roda em `iniciarSessao` **antes** de `licConferir`, e ao começar limpa
  `mc_limpo` (senão o `empresa.sai = 1` do banco novo bloqueava na hora).
- **Bloqueio**: `licConferir(quem)` põe a classe `lic-bloqueada` no `<body>` (esconde
  `main`, `#topo`, `#nav`, `#upd`, `#avisoVersao`) e mostra `#licBloqueio`, com
  botão "Já tenho o código de renovação" e o contato do DEV (WhatsApp).
  Entram mesmo bloqueados: `ehDev()`, o Portão do DEV confirmado
  (`devSessaoPortao`) e a tela de banco (`devBancoAberto`). `sair()` zera isso.
- **7 toques na fechadura** da tela de bloqueio (`licToqueDev`) abrem o Portão do DEV,
  para o DEV renovar o app de um cliente bloqueado.
- **Não criar contas/até o DEV**: a ativação pelo cliente (`licAtivar`) é livre
  (qualquer um com um código válido libera), mas **gerar** código, liberar por
  dentro (`licLiberarDireto`) e bloquear (`devLicZerar`) exigem `ehDev()`.
- **Telas**:
  - Perfil do **líder e do DEV**: `#licCard` (`renderLicenca`) com status, dias
    restantes, barra de progresso, "Contratar / renovar" (`abrirContratar`, escolhe
    1 a 12 meses e mostra a data final) e "Ativar código" (`licPedirCodigo`).
  - Painel do DEV: "Licença do cliente" (`abrirDevLicencas`) com situação, gerador
    de código (+ copiar + ativar neste aparelho), contato do DEV que o cliente vê
    (`empresa.dev.contato` / `empresa.dev.tel`), liberar +1/+3/+12 meses e bloquear.
- **Limite conhecido**: a trava roda no aparelho (JavaScript). Quem tiver acesso ao
  código-fonte pode burlar; serve como controle comercial, não como segurança.

## App bloqueado pela licença: login e Portão do DEV (v37)

Problema corrigido: com a licença vencida, a tela de bloqueio ficava na frente do
login (que tem `z-index:3000`, abaixo dos 9999 do bloqueio). Resultado: **ninguém
conseguia entrar**, nem o DEV, para renovar. Agora:

- **Botão "Entrar na minha conta"** na tela de bloqueio (`licEntrarBloqueio` →
  `licAbrirLogin` em `licenca.js`): tira o bloqueio da frente e abre o `#login` com a
  classe `por-cima` (`z-index:10000`). O login **não libera** nada: `iniciarSessao`
  continua barrando quem não é DEV.
- **Portão do DEV na tela de bloqueio**: 7 toques na fechadura (`licToqueDev`) chamam
  `abrirPortaoDev`, que, sem licença válida, monta o Portão dentro do próprio
  `#licBloqueio` (`devPortaoBloqueio` em `dev.js`). Ele tem: **Entrar como DEV**
  (seletor + senha, `devPortaoEntrar`), **Criar conta DEV** (exige o código,
  `devPortaoCodigoOk`) e **Trocar o banco deste aparelho** (`devPortaoBanco`).
- `licGarantirFechado()` volta ao conteúdo de bloqueio quando o Portão é fechado sem
  entrar; `licGarantirLiberado()` **limpa** o conteúdo do Portão que ficou na caixa.
- `devPortaoEntrar` marca `devSessaoPortao` e grava `sessao = u.id` **antes** de
  `iniciarSessao`, porque a trava de licença dentro de `iniciarSessao` barraria até o
  DEV (ele entra com o app vencido de propósito).
- `iniciarSessao` zera `devSessaoPortao` (sessão nova obedece à licença) e chama
  `licConferir()` no fim, para a tela de bloqueio não ficar na frente do DEV.
- `sair()` reabre o login por cima do bloqueio (`licAbrirLogin`), senão quem saiu (ex.:
  DEV) não tinha como outro usuário entrar.
- **Código de fábrica não é mais gravado**: `devPortaoGuardarCodigo()` ignora
  `CODIGO_DEV`. Antes, digitar o código de fábrica no Portão o salvava em
  `empresa.dev.codigo` e ele deixava de valer (`devCodigoAtual()` virava ele mesmo,
  mas testes/ajustes manuais ficavam confusos).
- CSS: `.login.por-cima` e `.lic-card{max-height;overflow-y:auto}` (o cartão do
  Portão é mais alto que a tela no celular).

### Detalhes do super menu do DEV (continuação)

- Tudo do líder já vem por `ehAdmin()` = líder **ou** DEV. O que é só do DEV está em
  `#menuDev` + cartões `.so-dev`, e `renderDevUi()` esconde tudo isso para o líder.
- **Líder não cria conta DEV**: `PAPEIS`/`#eqPapel` não têm `dev`, e
  `addTecnico`/`salvarEditor`/`removerTecnico` recusam conta DEV quando quem age não é
  DEV. A única porta é o Portão do DEV (código) ou o DEV logado.

## Liberar sem código: campo de meses livre (v43)

Os botões fixos "+1 mês / +3 meses / +12 meses" foram trocados por **um campo onde o DEV
digita a quantidade** e um botão **Aplicar**, lado a lado (classe `.lib-linha`, com
`.lib-campo` para o input e `.btn-pri` estreito à direita).

- `devLibMesesDigitados()` lê e valida o campo (vazio ou 0 → não aplica; teto de 1200 meses).
- `devLibConferirDigito()` roda no `oninput`: **prévia em tempo real** ("Liberando 5 meses
  (150 dias) o cliente fica liberado até DD/MM/AAAA, com N dias pela frente") e desabilita
  o Aplicar quando o campo está vazio/zero. Enter no campo também aplica.
- `devLibAplicar()` chama `devLicLiberar(meses, botao)`, que mantém o efeito verde
  (`.liberou` + `liberouPulso`), vira "✔ Aplicado" por 1,8 s e mostra a faixa `.liberou-box`.
  O botão agora também aceita a classe `liberou` (antes era só `.btn-sec`).
- `devLibTexto(meses)` centraliza o singular/plural ("1 mês" / "7 meses").
- `licLiberarDireto` não limita mais a 12 meses (era `Math.min(12, ...)`); agora aceita até
  1200. O limite de 12 continua valendo só para **código de licença** (`devLicGerar`).
- `input type=number` com `inputmode=numeric`, sem as setinhas
  (`::-webkit-inner-spin-button`), borda teal no foco e vermelha em `.invalido`.

## Liberar sem código: confirmação visual (v42)

Problema: ao tocar em "+1 mês" (painel DEV > Licença do cliente), o painel era redesenhado
com `abrirDevLicencas()` na hora e o `toast` aparecia junto do piscar da tela. Não dava
para saber se o mês entrou nem até quando o cliente ficou liberado.

`devLicLiberar(meses, botao)` agora:

1. mostra a **situação atual** antes dos botões (`.lic-linha` com "Liberado até DD/MM/AAAA",
   dias restantes e barra de proporção) — id `devLicSituacao`;
2. no botão tocado: classe `.liberou` (verde + `@keyframes liberouPulso`), vira
   "✔ Aplicado" e fica `disabled` por 1,8 s;
3. uma faixa verde `#devLibAviso` (`.liberou-box`, `@keyframes liberouEntra`) confirma
   "+N meses aplicado", a data final, os dias restantes e o ganho de dias;
4. o resumo de dias é atualizado no lugar com `valor-mudou` (pisca em verde), sem fechar
   a janela;
5. `toast("Liberado até DD/MM/AAAA ✔")` continua como reforço.

Como os meses somam ao que resta, o ganho mostrado é `depois - antes` (ex.: 30 dias
restantes + 12 meses → 390 dias, "+360 dias"). Removido o `abrirDevLicencas()` que
recarregava o painel inteiro.

## Instalação no iPhone / Android (v41)

O app é um **PWA**: o mesmo site instala em todas as plataformas. O Android mostra a
janela do sistema (`beforeinstallprompt`); o **iOS não tem essa API** — instalar no
iPhone é sempre manual, pelo Safari. Correções em `index.html`, `pwa.js` e `style.css`:

1. `apple-touch-icon` agora tem `sizes="180x180"` (sem o tamanho o iOS às vezes ignora
   o ícone e usa um print da tela).
2. `apple-mobile-web-app-status-bar-style` mudou de `black-translucent` para `default`:
   com `black-translucent` o topo do app ficava **por baixo** da barra do iPhone.
3. `pwaIOSOutroNavegador()`: detecta Chrome/Firefox/Instagram/WhatsApp no iPhone (e
   navegador embutido) e avisa que só o **Safari** instala.
4. `pwaPassoAPassoIOS()`: janela com os 3 passos (Compartilhar → Adicionar à Tela de
   Início → Adicionar) e botão "Copiar endereço" (`pwaCopiarEndereco`) quando o usuário
   está no navegador errado. CSS: classe `.passo`.
5. `pwaRender()` mostra botão de ajuda também no Android/computador ("Não encontrei:
   ver ajuda") em vez de só um texto quando o evento de instalação não aparece.

O `manifest.webmanifest` já estava correto (`display: standalone`, `start_url` e
`scope` com `./`). Não há como instalar no iPhone sem passar pelo Safari.

## Avisos e notificações (v40)

Sintoma: os avisos do celular "não funcionavam". Causas e correções:

1. **`new Notification()` não funciona em app instalado** (Chrome/Safari bloqueiam).
   `mostrarNotif(t, b, tag, dados)` agora entrega pelo `serviceWorker.ready` →
   `reg.showNotification(...)`, com `new Notification` só como plano B. Antes o envio
   pelo worker dependia de `navigator.serviceWorker.controller` existir, o que falha na
   primeira visita e em aparelhos com cache velho.
2. **Permissão negada não tinha saída**: `ativarAvisos()` ignorava `permission === "denied"`
   (o navegador não pergunta de novo). Agora chama `alertaAvisosBloqueados()`, que ensina o
   caminho no cadeado. O painel `abrirAlertas()` mostra botão vermelho "Avisos bloqueados —
   como liberar" nesse caso, e um aviso de texto quando o navegador não suporta.
3. **Nunca pedia permissão no primeiro uso**: agora `pedirPermissaoAvisos()` roda no primeiro
   toque do usuário (exigência dos navegadores) e, ao conceder, já mostra os pendentes.
4. **Notificação repetida por OS**: cada aviso leva `tag = "packia-os-<id>"`, então a mesma
   OS substitui o aviso anterior na barra em vez de acumular.
5. **Toque na notificação abria só o Início**: `mostrarNotif` manda `data.osId`, o `sw.js`
   repassa `postMessage({tipo:"abrirOS", id})` e o `script.js` ouve e chama `abrirOS(id)`.
6. `notificarSistema(forcar)` — `forcar = true` mostra o que está pendente mesmo já avisado
   (usado ao ativar a permissão e no botão de teste).

`sw.js` passou para `VERSAO = "manutencao-v48"`.

## OS que "apagavam sozinhas" (v39)

Três defeitos se somavam quando a equipe usava dois ou mais celulares:

1. **ID repetido**: a OS nova usava `proximoId(ordens)`, calculado só com a lista do
   aparelho. Dois celulares sorteavam o mesmo número e a OS de um sobrescrevia a do
   outro. Agora `novoIdOS()` (script.js) nasce do relógio (`Date.now()`), sempre maior
   que o maior ID existente e sem colidir. Usado em `salvarOS`.
2. **Envio apagava o que não subiu**: `sbEnviarTabelas` (supabase.js) apagava no banco
   todo ID que estava no retrato (`sbSnap`) e não estava na lista local — inclusive OS
   que o app nem tinha lido. Agora só apaga o que o app **tinha na memória**
   (`sbMemoria(t)`) e sumiu de lá; registro desconhecido nunca é apagado.
3. **Leitura incompleta trocava a lista**: `sbAtualizar` substituía `ordens` pela
   versão do servidor mesmo quando a leitura caiu no plano B / veio pela metade. Agora
   `sbLeituraConfiavel(r)` decide: leitura duvidosa só **acrescenta** novidades e nunca
   remove o que está na tela.

Diagnóstico: Perfil > Dados e backup > Conexão com o banco (mostra "OS ainda não
enviadas" em `sbPendentes()`). `supabase.sql` ganhou o bloco que liga `ordens`,
`avisos` e `eventos` na publicação `supabase_realtime`.

## Preço da mensalidade e cartão de licença (v38)

- **Preço**: `LIC_VALOR_MES = 100` (em `licenca.js`). **1 mês = R$ 100 e R$ 100 por
  mês adicional** (2 = 200, 3 = 300 ... 12 = 1.200). Funções: `licPreco(meses)`,
  `licPrecoTexto(meses)` (formata "R$ 1.200,00") e `licTabelaPrecos()` (cartõezinhos
  de 1, 3, 6 e 12 meses). Para outro preço, mude só `LIC_VALOR_MES`.
- Onde o valor aparece: cartão de licença do líder (`.lic-precos`), janela
  **Contratar licença** (texto + `#licResumo` com "Valor: R$ X (N × R$ 100,00)"),
  painel do DEV (`#devLicPrecoBox`, muda ao escolher os meses; e no código gerado) e
  tela de bloqueio do cliente (`licContatoHTML`).
- **O cartão "Licença do aplicativo" NÃO aparece no perfil do DEV** (pedido do
  usuário): `renderLicenca()` mostra só para `ehLider() && !ehDev()`. O DEV usa
  **Ferramentas DEV > Licença do cliente** (`abrirDevLicencas`), que também mostra
  meses contratados e valor.
- CSS novo: `.lic-precos` (grade de 2 colunas) e `.lic-preco`.

## Preços em lista e desconto por tempo (v39)

- **Formato da lista** (pedido do usuário, "igual à do DEV"): os cartõezinhos em grade
  de 2 colunas viraram uma **lista vertical de linhas** (`.lic-item`, 1 por linha):
  meses à esquerda (com "mensalidade" ou o valor riscado + economia) e à direita o
  total, o valor por mês e o selo verde do desconto (`-5%`, `-10%`, `-15%`).
  Usada no cartão do líder, na janela **Contratar** e na tela de bloqueio.
- **Desconto por contrato**: `LIC_DESCONTOS = { 3: 5, 6: 10, 12: 15 }` (em `licenca.js`).
  Só 3, 6 e 12 meses têm desconto; 1, 2, 4, 5, 7... pagam o cheio.
  Preço final: 3 meses R$ 285 · 6 meses R$ 540 · 12 meses R$ 1.020.
- Funções novas: `licDesconto(meses)`, `licPrecoCheio(meses)`, `licPreco(meses)` (já com
  desconto), `licEconomia(meses)`, `licDinheiro(v)` (formata "R$ 1.020,00").
  `licPrecoTexto(meses)` continua existindo e agora devolve o preço com desconto.
- Os seletores de meses (cliente e DEV) mostram o valor em cada opção
  ("6 meses · R$ 540,00 (-10%)"), e o resumo do cliente mostra o valor cheio riscado,
  o desconto e a economia.
- **O desconto não mexe na licença**: o código continua valendo 30 dias por mês
  (12 meses = 360 dias). O desconto é só de preço.
- CSS: `.lic-item`, `.lic-item-l`, `.lic-item-r`, `.lic-desc` (substituem `.lic-preco`).


