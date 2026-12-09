# Pingo Retriever 🐶 — Tamagotchi PWA

HTML + CSS + JavaScript puro, sem dependências. Funciona offline depois do primeiro carregamento.

## Estrutura
```
index.html  manifest.json  sw.js  _headers
css/   themes.css (8 temas x claro/escuro)  styles.css
js/    catalog.js (108 emojis por emoção)  engine.js (regras do jogo, sem DOM)
       audio.js (Web Audio)  sensors.js (clima, movimento, bateria, luz, microfone)
       social.js (Web Share do backup)  app.js (interface, save/open, PWA)
icons/ assets/ (107 .webp, nomes normalizados: emoji_uXXXX_2d.webp)
tests/ testes do motor (Node, sem navegador)   LICENSE (MIT)   NOTICE.md (créditos do Noto Emoji)
```
Para montar `assets/` a partir dos seus zips: `python3 tools/montar_assets.py 1.zip 2.zip 3.zip`.

Observação: o catálogo tem 107 emojis (o 😜 foi retirado na v1.3). O app não baixa emojis por conta própria: eles vêm da pasta `assets/` do site e o Service Worker guarda cada um no cache na primeira vez em que aparece. Arquivos como `emoji_u1f601_2d (1).webp` foram renomeados sem o " (1)".

## Testar localmente
```
cd pingo
python3 -m http.server 8080      # ou: npx serve .
```
Abra http://localhost:8080 no Chrome (localhost conta como contexto seguro para o Service Worker). No celular Android: use HTTPS (publicação) ou `chrome://inspect` com redirecionamento de porta.
Testes do motor (regras do jogo, sem navegador): `node tests/run.js` (precisa só do Node).
Teste offline: DevTools > Application > Service Workers > Offline, ou modo avião.

## Publicar
Qualquer hospedagem estática com **HTTPS**: Netlify, Cloudflare Pages, GitHub Pages, Firebase Hosting. Envie a pasta inteira. O arquivo `_headers` (Netlify/Cloudflare) deixa `sw.js`, `index.html` e `manifest.json` sem cache e os `assets/` com cache longo.
Para lançar uma atualização: altere `VERSION` em `sw.js` (e `APP_VERSION` em `js/app.js`). Quem já usa verá o aviso "Nova versão — Atualizar".

## Como funciona (resumo honesto)
- **Tempo real:** o estado guarda `lastTick`; ao abrir, o motor simula o tempo decorrido (passos de 1 min) para fome, diversão, energia, higiene, saúde, idade e evolução. Proteção: numa única ausência menor que 24 h o pet não morre (saúde fica em 5 no mínimo).
- **Dia/noite:** pelo relógio local. 22h–7h o Pingo dorme; apague a luz para descansar melhor.
- **Notificações:** só aparecem com o app aberto em segundo plano. Sem servidor, nenhum navegador acorda um app fechado.
- **Emojis offline:** os ~54 MB não vão no pré-cache. São baixados aos poucos (2 por vez) após o primeiro carregamento, exceto com Economia de dados ou rede celular (botão manual em Ajustes). Sem cache, o Pingo usa o emoji Unicode.
- **prefers-reduced-motion:** usa só o primeiro quadro do .webp e desliga as animações CSS.

## Salvar / Abrir
- Progresso é salvo automaticamente no `localStorage` a cada 10 s e ao sair.
- **Salvar** gera `pingo-retriever-AAAA-MM-DD.json`. O app registra data, hora e revisão do último salvamento do dia.
  - Chrome desktop: o 1º "Salvar" do dia abre o seletor; os seguintes **substituem o mesmo arquivo** (File System Access API).
  - Chrome Android / outros: o navegador só permite *baixar*; o nome é o mesmo, mas o Chrome pode renomear para "(1)". Fique com o mais recente (maior revisão).
- **Abrir** valida o JSON (app, versão, tipos e limites de cada campo) e pede confirmação antes de substituir o pet. O tempo fica parado enquanto o arquivo esteve fechado.

## Reset seguro
Ajustes > Resetar pet: 2 confirmações; a 2ª libera o botão só após 3 s. Álbum de emoções e ajustes são mantidos.

## Links
- Jogar online: https://magpe-stack.github.io/Pingo-Retriever/
- Repositório: https://github.com/magpe-stack/Pingo-Retriever
- README: https://github.com/magpe-stack/Pingo-Retriever/blob/main/README.md

## Licenças
- **Código:** MIT — veja `LICENSE`.
- **Emojis animados:** Noto Emoji, do Google (https://googlefonts.github.io/noto-emoji-files/), licença **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/). Crédito: "Animated Noto Emoji © Google". Detalhes em `NOTICE.md`.

## Novidades da v1.3

**Removido (v1.3):** o recurso de visitas (DNA por link, QR Code, leitura de QR e lista de visitas), junto com `js/qr.js`. O backup por arquivo continua. Saves antigos abrem normalmente: a lista de amigos é ignorada e entradas antigas de visita no diário continuam legíveis.

**Removido:** o emoji 😜 (404) e todo o recurso de baixar emojis (interface, lógica e ajustes do cache). Os 107 emojis animados continuam em `assets/` e são carregados sob demanda pelo Service Worker.

**Legibilidade:** fontes maiores e um ajuste "Tamanho do texto" (Ajustes). As pílulas de informação (conexão, salvamento, bateria, clima, microfone, sequência) agora ficam no **Painel de informações**, com explicação breve em cada cartão.

**Modelo holístico (14 níveis)** — Corpo (Fome, Água, Energia, Higiene, Escovação, Saúde, Veterinário), Mente (Diversão, Mente), Vínculo (Afeto, Disciplina), Casa (Conforto, Passeio, **Trabalho**). Botão **Todos os níveis** abre a lista, com o que sobe e o que desce cada um.
- Toda ação e todo evento muda ao menos um nível (testado em `tests/test_holistic.js`).
- **Proporcional e probabilístico:** carência vira pressão não linear (`sig`), que acelera desgaste, doença e birra com probabilidades, e ruído de média zero.
- **Inspiração quântica (metáfora, não física):** níveis ficam "emaranhados" — a queda de um altera a probabilidade dos outros; no extremo, o sistema entra em *crise* (tudo desgasta mais) ou *florescimento* (tudo desgasta menos e regenera).
- **Trabalho** (proteção) depende de Disciplina, Saúde, Energia e Higiene (média geométrica ponderada, "prontidão"). **Treinar** sobe o Trabalho e gasta Energia.
- Tudo limitado a 0–100; teste de 30 dias sem cuidado e com cuidado não produz valores inválidos. Saves antigos migram sozinhos (formato 3).

**Pulso de atenção (a cada 6–10 min):** com o app aberto (ou em segundo plano), o pet chama pelo nível mais carente: balão, anel luminoso, som/vibração, botão da ação destacado e, se você permitir, notificação com a aba em segundo plano. O pedido atendido dá +Afeto, o ignorado tira um pouco. Tudo usa carimbos de tempo salvos, então aba em segundo plano e relógio atrasado não quebram, e ao voltar você vê um resumo. **Limite honesto:** com o app totalmente fechado o navegador não acorda um PWA sem servidor de push; nesse caso o resumo aparece ao reabrir.

**Bateria (Battery API, Chrome):** carregando = energia e afeto sobem, brilho e ⚡; cheia = ✨ e mais alegria; baixa/crítica = pet cansado, 🪫, vinheta vermelha e um pulso pedindo o carregador. Sem a API ou com o sensor desligado, nada disso aparece (degradação elegante). Ligue em Ajustes › Sensores.

**Cenários mais ricos:** camadas extras em cada cenário (sala, cozinha, banheiro, quintal, rua, clínica, quarto) e clima do período do dia, mantendo o contraste.

**Testes:** `node tests/run.js` (10 suítes de motor).

## Resumo da v1.2
Carteirinha e nome do pet · ritmo mais rápido · emoções com causa · 5 menus com 19 ações · cenários por atividade · Busca do Retriever · eventos raros, coleção e sequência de dias. Os detalhes de cada parte estão abaixo. Saves das versões 1.0 e 1.1 continuam abrindo.

## Novidades da v1.2 (etapa 1)
- **Carteirinha do pet:** a tela sempre mostra a raça "Pingo Retriever" e o nome que o tutor escolheu; toque no cabeçalho para ver e trocar o nome (1 a 12 caracteres, a qualquer momento).
- **Ritmo mais rápido:** ovo choca em 1 min; bebê até 2 h, jovem 8 h, adolescente 1 dia, adulto 3 dias, sênior 7 dias (vida de ~10 dias); necessidades caem cerca de 2× mais rápido; proteção offline de 12 h.
- **Novas necessidades:** conforto térmico (cobertor; usa a temperatura real se o sensor de clima estiver ligado) e vontade de passear. As ações para atendê-las chegam com os menus (etapa 3).
- **Save v2:** saves antigos (v1) abrem normalmente e ganham os campos novos com valores padrão.

## Novidades da v1.2 (etapa 2) — emoções coerentes
O humor agora vem do estado real do Pingo, sem sorteio. Cada emoção tem uma causa e só muda quando a causa muda (mínimo de 12 s entre mudanças, exceto situações fortes como dormir, doença ou birra). Dentro da mesma emoção, a carinha pode variar a cada 30 s.
- Dormindo com a luz acesa: raiva. Luz apagada: sono. Sem cobertor e com frio: emoção de frio.
- Acordado no escuro, com energia: medo do escuro. À noite e cansado: sono.
- Punição sem motivo: raiva por 3 min (e a felicidade cai). Birra, doença, fome, sujeira, tédio e vontade de passear têm cada um a sua emoção.
- Calor ou frio lá fora (sensor de clima ligado) aparecem só quando não há nada mais importante.
- Depois de uma reação rápida (carinho, comida), ele volta à emoção da causa atual.

## Novidades da v1.2 (etapa 3) — menus de ações
A barra de baixo ficou com 5 botões que abrem gavetas temáticas (um ponto vermelho avisa quando há algo urgente dentro):
- **Alimentar:** Refeição, Lanche, Água, Petisco de treino.
- **Cuidados:** Limpar cocô, Banho, Remédio, Veterinário, Escovar.
- **Empatia:** Carinho, Cobertor, Música, Colo, Conversar.
- **Diversão:** Pega-Bola, Passear (a "Busca do Retriever" chega na etapa 5).
- **Rotina:** Dormir/Acordar, Luz, Disciplinar, Nome e carteirinha.
Cada ação nova tem efeito próprio e um tempo de espera, para não ser repetida sem parar. Música dá alegria acordado e vira cantiga de ninar se ele dorme com a luz apagada. Banho tira um pouco de conforto, então não vale esquecer o cobertor. O veterinário cura a doença na hora, mas só pode ser chamado a cada 30 min.

## Novidades da v1.2 (etapa 4) — cenários
O fundo da tela muda conforme o que o Pingo está fazendo, só com CSS (sem imagens extras, funciona offline e segue o tema claro/escuro):
- **Quarto/sala:** padrão. **Caminha com lua e estrelas:** enquanto ele dorme.
- **Cozinha:** refeição, lanche, água e petisco. **Banheiro:** banho, limpeza e escovação.
- **Clínica:** veterinário e remédio. **Rua:** passeio. **Quintal:** durante o Pega-Bola.
- Depois de ~15 s de uma ação, o cenário volta ao quarto. Dormir sempre leva à caminha.
- **Chuva:** com o sensor de clima ligado e chovendo, aparece nos cenários de fora (quintal e rua). O dia, o entardecer e a noite escurecem ou esquentam o cenário.
- Com "reduzir movimento" ligado, a troca é imediata e a chuva não anima.

## Novidades da v1.2 (etapa 5) — Busca do Retriever
O jogo oficial da raça: na gaveta **Diversão**, toque em **Busca do Retriever**.
- São 5 lançamentos, cada um com um objeto (bola, osso, graveto ou brinquedo). Um alvo tracejado aparece no campo.
- **Arremesso:** arraste para longe do Pingo e solte. A linha pontilhada e a marca mostram onde o objeto vai cair. O Pingo corre, pega e volta com ele.
- **Teclado:** setas movem o ponto de queda e Enter arremessa.
- **Pontos por lançamento (até 5):** de 0 a 2 pelo alcance (fraco demais não pontua) e de 0 a 3 pela precisão. Com 13 pontos ou mais, é vitória.
- Fim do jogo: felicidade sobe conforme os pontos, gasta energia e fome, entra no diário e guarda o melhor placar. O **Pega-Bola** continua na mesma gaveta.
- Com "reduzir movimento" ligado, as corridas são quase instantâneas.

## Novidades da v1.2 (etapa 6) — eventos raros e fidelidade
- **Eventos raros** (um botão aparece na tela, com um efeito no cenário):
  - ⛏️ **Tesouro enterrado** (de dia): cavar rende um achado (osso antigo, moeda, concha, pena ou gema).
  - 🌈 **Arco-íris** (de dia). 🌠 **Estrela cadente** (fim de tarde e noite). 🎁 **Presente misterioso**.
  - 🎂 **Aniversário**: acontece na data real em que você começou a jogar, a cada ano.
  - 💭 **Sonho** ao acordar, às vezes, com uma frase no diário.
- **Raros de verdade:** no máximo um evento a cada 90 min, e cada um some se você não reagir a tempo (15 a 30 min), sem castigo. Quem volta depois de 1 h ou mais pode encontrar um presente à espera. Tudo funciona offline.
- **Coleção de achados:** 11 itens, no topo do Álbum. Os não encontrados aparecem como "???".
- **Fidelidade:** dias seguidos abrindo o app (data local). Se um dia passar em branco, a contagem recomeça. Nos dias 3, 7, 14 e 30 vêm uma medalha e um presente. A carteirinha mostra a sequência atual, a melhor e quantos achados você tem.
- O save guarda a coleção, a sequência e o evento pendente. Saves antigos abrem normalmente.

## Novidades da v1.1
**Tela única:** o app usa `100dvh` e nunca rola (vertical ou horizontal), de 320x568 a 1920x1080, em retrato e paisagem. Status, diário, álbum, compartilhar e ajustes ficam no menu ☰ (gavetas que abrem sobre a tela).

**Tema Original** agora é cinza e azul: fundo `#E5E9F0`, painel `#D8DEE9`, destaque `#3B82F6`, apoio `#93C5FD`, texto `#1E293B` e secundário `#475569`. Botões preenchidos usam um azul um pouco mais escuro (`--accent-fill`) para o texto branco ter contraste de 4,9:1.

**Backup (☰ > Backup):** o backup completo (`.json`) pode ser enviado pelo menu de compartilhamento do aparelho (Web Share) ou baixado como arquivo.

**Sensores (Ajustes > Sensores e contexto), todos opcionais:**
| Recurso | API | Efeito real |
|---|---|---|
| Clima e temperatura | Geolocalização + Open-Meteo, com cache de 3 h (usa até 12 h offline) | Chip 🌡️, carinhas de calor/frio, nota no diário |
| Movimento | `devicemotion` / `deviceorientation` | Sacudir deixa o Pingo tonto (-2 diversão); inclinar o aparelho o faz andar |
| Bateria | `getBattery` | Chip 🔋; bateria ≤ 15% dá sono e nota no diário |
| Luz ambiente | `AmbientLightSensor` (no Chrome exige ativar um flag) | Escuro e Pingo dormindo com luz acesa: apaga a luz |
| Som ambiente | `getUserMedia` + AnalyserNode | Susto em barulho súbito; música/ambiente animado por 20 s dá +2 de diversão; barulho forte por 10 s dá -2. Áudio analisado só no aparelho, nunca gravado nem enviado; pausa com o app em segundo plano |

Sem suporte ou com a permissão negada, o recurso fica desligado com uma mensagem clara. Só a consulta de clima usa a internet (coordenadas arredondadas a ~11 km).

**Carinho:** arraste o dedo/mouse sobre o Pingo (ou foque nele e aperte Enter): +3 de diversão, corações e vibração em pulsos.

**Diário procedural:** cada evento tem várias frases curtas; a última anotação aparece sob a tela e o diário mostra o resumo do dia.

Atualização: troque `VERSION` em `sw.js` e `APP_VERSION` em `js/app.js` (já em 1.1.0). Quem usa a v1.0 vê o aviso "Atualizar". Saves da v1.0 abrem normalmente.
