import type { Translated } from "@/lib/LanguageContext";

// Páginas de case que abrem no lugar do palco, quando a coleção tem uma.
export type CaseBlock =
  | { k: "text"; n: string; label: Translated; title: Translated; body: Translated[] }
  | { k: "quote"; n: string; label: Translated; quote: Translated; body: Translated[] }
  | { k: "cards"; n: string; label: Translated; title: Translated; intro?: Translated; cards: { tag: Translated; title: Translated; body: Translated }[]; outro?: Translated }
  | { k: "gallery"; n: string; label: Translated; title: Translated; body: Translated[]; images: { src: string; caption: Translated; wide?: boolean }[] }
  | { k: "steps"; n: string; label: Translated; title: Translated; steps: { title: Translated; body: Translated }[]; goal?: boolean }
  | { k: "risks"; n: string; label: Translated; title: Translated; risks: { risk: Translated; fix: Translated }[] };

export type CaseData = {
  eyebrow: Translated;
  title: Translated;
  lede: Translated;
  status: Translated;
  facts: Translated[];
  hero: string;
  blocks: CaseBlock[];
  role: { label: Translated; body: Translated };
};

export const CASES: Record<string, CaseData> = {
  "eu-amo-salao": {
    eyebrow: { pt: "Planejamento estratégico · Eu Amo Salão com apoio de Gloss Express · 2026", en: "Strategic planning · Eu Amo Salão, backed by Gloss Express · 2026" },
    title: { pt: "Bora transformar", en: "Bora transformar" },
    lede: {
      pt: "Um movimento para trazer salões novos para o mapa da Gloss sem a Gloss falar de si mesma.",
      en: "A movement to bring new salons onto Gloss's map without Gloss talking about itself.",
    },
    status: {
      pt: "O plano não chegou a ser executado. O que está aqui é o raciocínio: diagnóstico, mecânica, sistema de conteúdo, medição e riscos.",
      en: "The plan was never executed. What you see here is the thinking: diagnosis, mechanics, content system, measurement and risks.",
    },
    facts: [
      { pt: "Estratégia de ponta a ponta", en: "End-to-end strategy" },
      { pt: "Identidade do kit", en: "Kit identity" },
      { pt: "2 meses de movimento", en: "2-month movement" },
      { pt: "1 evento", en: "1 event" },
    ],
    hero: "trabalhos/artes/eu-amo-salao-caixa.webp",
    blocks: [
      {
        k: "text",
        n: "01",
        label: { pt: "O problema", en: "The problem" },
        title: { pt: "Não faltava alcance. Faltava salão novo entrando.", en: "Reach wasn't the issue. New salons weren't coming in." },
        body: [
          {
            pt: "Cada vez menos salões começavam a usar o produto. Salão novo hoje é recompra amanhã, então a queda de entrada virava queda de receita meses depois.",
            en: "Fewer and fewer salons were starting to use the product. A new salon today is a reorder tomorrow, so fewer entries meant lower revenue months later.",
          },
          {
            pt: "Mais um post da marca falando dela mesma não mudaria isso. O que precisava mudar era quem falava.",
            en: "One more post of the brand talking about itself wouldn't change that. What had to change was who was talking.",
          },
        ],
      },
      {
        k: "quote",
        n: "02",
        label: { pt: "A decisão central", en: "The core decision" },
        quote: { pt: "A comunidade fala. A marca apoia.", en: "The community speaks. The brand backs it." },
        body: [
          {
            pt: "Quem assina é o Eu Amo Salão, um perfil de comunidade, \"o lavatório mais sincero da internet\". A Gloss aparece como apoiadora e nunca como dona, com no máximo uma collab por semana.",
            en: "The voice is Eu Amo Salão, a community profile, \"the most honest shampoo bowl on the internet\". Gloss shows up as a backer, never as the owner, with one collab a week at most.",
          },
          {
            pt: "A aposta: cabeleireira confia em cabeleireira, não em fornecedor.",
            en: "The bet: hairdressers trust hairdressers, not suppliers.",
          },
        ],
      },
      {
        k: "cards",
        n: "03",
        label: { pt: "Três camadas", en: "Three layers" },
        title: { pt: "Três coisas que se apoiam, cada uma com seu prazo.", en: "Three things that hold each other up, each on its own clock." },
        cards: [
          {
            tag: { pt: "Sem data para acabar", en: "No end date" },
            title: { pt: "O perfil", en: "The profile" },
            body: { pt: "Portal de fofoca, tendência e dica real de salão. Fica depois da campanha.", en: "A hub for salon gossip, trends and real tips. It stays after the campaign." },
          },
          {
            tag: { pt: "Cerca de 2 meses", en: "About 2 months" },
            title: { pt: "O movimento", en: "The movement" },
            body: { pt: "Gera demanda e dá ao perfil cara de campanha logo no lançamento.", en: "Creates demand and gives the profile a campaign face from launch." },
          },
          {
            tag: { pt: "Um dia, conteúdo para meses", en: "One day, months of content" },
            title: { pt: "O evento", en: "The event" },
            body: { pt: "Florianópolis, 46 convidadas, 6 paradas e cerca de 97 vídeos para abastecer o perfil até fevereiro.", en: "Florianópolis, 46 guests, 6 stops and about 97 videos to feed the profile until February." },
          },
        ],
      },
      {
        k: "cards",
        n: "04",
        label: { pt: "Duas frentes", en: "Two fronts" },
        title: { pt: "Uma serve a cliente. A outra, o salão. As duas acabam no mapa.", en: "One serves the client, the other the salon. Both end on the map." },
        cards: [
          {
            tag: { pt: "Frente 1", en: "Front 1" },
            title: { pt: "Transformar a cliente", en: "Transform the client" },
            body: {
              pt: "A profissional posta a transformação real de uma cliente em collab com o perfil, com a história dela na legenda. R$ 25 mil para a cabeleireira e R$ 25 mil para a cliente.",
              en: "The hairdresser posts a client's real transformation as a collab with the profile, with her story in the caption. R$ 25k for the hairdresser and R$ 25k for the client.",
            },
          },
          {
            tag: { pt: "Frente 2", en: "Front 2" },
            title: { pt: "Transformar o salão", en: "Transform the salon" },
            body: {
              pt: "A dona conta numa carta, com até 3 fotos, por que o salão dela merece ser transformado. O escolhido ganha a reforma.",
              en: "The owner explains in a letter, with up to 3 photos, why her salon deserves a makeover. The chosen one gets it.",
            },
          },
        ],
        outro: {
          pt: "Não precisa comprar para participar. A barreira baixa é o que faz salão novo entrar.",
          en: "No purchase needed to take part. A low barrier is what brings new salons in.",
        },
      },
      {
        k: "gallery",
        n: "05",
        label: { pt: "O kit é conteúdo", en: "The kit is content" },
        title: { pt: "A caixa rosa não era brinde. Era o convite e um post.", en: "The pink box wasn't a giveaway. It was the invite and a post." },
        body: [
          {
            pt: "A caixa chegava às convidadas antes do evento, com Florianópolis ilustrada por dentro e um balão de conversa na tampa. O unboxing virava o post \"Chegou uma caixa rosa\", sem contar o que era.",
            en: "The box reached the guests before the event, with Florianópolis illustrated inside and a speech bubble on the lid. The unboxing became the post \"A pink box just arrived\", without saying what it was for.",
          },
          {
            pt: "No dia, crachás numerados com personagens de cabelos diferentes, backdrop e caneca fechavam a identidade.",
            en: "On the day, numbered badges with characters of different hair types, a backdrop and a mug completed the identity.",
          },
        ],
        images: [
          { src: "trabalhos/artes/eu-amo-salao-crachas.webp", caption: { pt: "Crachás 01 a 05", en: "Badges 01 to 05" } },
          { src: "trabalhos/artes/eu-amo-salao-caneca.webp", caption: { pt: "Caneca", en: "Mug" } },
          { src: "trabalhos/artes/eu-amo-salao-backdrop.webp", caption: { pt: "Backdrop do evento", en: "Event backdrop" }, wide: true },
        ],
      },
      {
        k: "steps",
        n: "06",
        label: { pt: "O caminho do clique", en: "The click path" },
        title: { pt: "Toda origem leva à mesma página. O fim é o mapa.", en: "Every source leads to the same page. The end is the map." },
        goal: true,
        steps: [
          { title: { pt: "Vê o post", en: "Sees the post" }, body: { pt: "Reels, anúncio, story, collab ou perfil da Gloss.", en: "Reels, ad, story, collab or Gloss's profile." } },
          { title: { pt: "Clica no link", en: "Clicks the link" }, body: { pt: "Cada origem com UTM própria.", en: "Each source with its own UTM." } },
          { title: { pt: "Escolhe a frente", en: "Picks a front" }, body: { pt: "A cliente ou o salão.", en: "The client or the salon." } },
          { title: { pt: "Se inscreve", en: "Signs up" }, body: { pt: "Formulário curto e termo de imagem.", en: "Short form and image release." } },
          { title: { pt: "Salão no mapa", en: "Salon on the map" }, body: { pt: "E um card para os stories, que vira nova origem.", en: "Plus a stories card that becomes a new source." } },
        ],
      },
      {
        k: "text",
        n: "07",
        label: { pt: "Como medir", en: "How to measure" },
        title: { pt: "Sucesso não era view. Era salão novo no mapa, por origem.", en: "Success wasn't views. It was new salons on the map, by source." },
        body: [
          {
            pt: "Ver, seguir, clicar, inscrever, entrar no mapa: cada etapa com sua fonte de dado e um marco zero anotado antes do lançamento.",
            en: "See, follow, click, sign up, join the map: each step with its own data source and a baseline logged before launch.",
          },
          {
            pt: "As metas numéricas ficariam para depois da primeira semana com dados reais. Prometer número antes seria chute.",
            en: "Numeric targets would wait for the first week of real data. Promising numbers earlier would be guessing.",
          },
        ],
      },
      {
        k: "risks",
        n: "08",
        label: { pt: "O que podia dar errado", en: "What could go wrong" },
        title: { pt: "O plano já trazia os próprios pontos de falha.", en: "The plan came with its own failure points." },
        risks: [
          {
            risk: { pt: "\"Mais curtidas vence\": curtida se compra, e em collab só os donos veem os números.", en: "\"Most likes wins\": likes can be bought, and in a collab only the owners see the numbers." },
            fix: { pt: "Júri ou critério misto, com regra escrita e print datado de cada post.", en: "A jury or mixed criteria, with written rules and a dated screenshot of each post." },
          },
          {
            risk: { pt: "Prêmio registrado só pode ser entregue uns 40 dias depois do pedido.", en: "A registered prize can only be paid about 40 days after filing." },
            fix: { pt: "Resultado em janeiro e campanha de 2 meses em vez de 1.", en: "Results in January and a 2-month campaign instead of 1." },
          },
          {
            risk: { pt: "A caixa não ficava pronta a tempo da primeira data.", en: "The box wouldn't be ready for the first date." },
            fix: { pt: "O evento mudou de data para caber a produção.", en: "The event moved to fit production." },
          },
          {
            risk: { pt: "Time no limite: 12 posts caindo na semana da montagem.", en: "Team at capacity: 12 posts landing in build week." },
            fix: { pt: "Gravar 6 posts num dia só e uma pessoa a mais no perfil na segunda fase.", en: "Shoot 6 posts in a single day and add one person to the profile in phase two." },
          },
        ],
      },
    ],
    role: {
      label: { pt: "Meu papel", en: "My role" },
      body: {
        pt: "Desenvolvi a estratégia do começo ao fim (diagnóstico, mecânica, cronograma, funil e riscos) e as peças gráficas do kit.",
        en: "I developed the strategy end to end (diagnosis, mechanics, timeline, funnel and risks) and designed the kit's graphic pieces.",
      },
    },
  },
};
