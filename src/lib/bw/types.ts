export type BwSection = "bruce" | "estudos" | "rotina" | "config" | "financas";
export type BwRoutineTab = "notas" | "habitos" | "objetivos" | "plano" | "progresso";
export type BwConfigTab =
  | "perfil"
  | "aparencia"
  | "idioma"
  | "notif"
  | "memoria"
  | "ia"
  | "voz"
  | "cred"
  | "integr"
  | "priv"
  | "dados";
export type BwCtxKey = "geral" | "pessoal" | "financas" | "estudos";
export type BwLang = "pt" | "en" | "es" | "fr" | "de" | "it" | "ja" | "ko" | "zh" | "ru";
export type BwTier = "quick" | "default" | "complex";
export type BwVoiceMode = "voz" | "sempre" | "nunca";
export type BwMemType = "preferencia" | "fato" | "contexto";

export interface BwPage {
  id: string;
  area: "estudos" | "financas";
  cat: string;
  parent: string;
  title: string;
  body: string;
  cards: unknown[];
  example?: boolean;
  created: number;
  updated: number;
}

export interface BwRot {
  id: string;
  type: "habito" | "objetivo" | "atividade";
  title: string;
  notes: string;
  date: string;
  done: boolean;
  days: string[];
  updated: number;
}

export interface BwNote {
  id: string;
  isNote?: true;
  title: string;
  body: string;
  created: number;
  updated: number;
}

export interface BwReg {
  id: string;
  sec: "treino" | "financas";
  cat: string;
  title: string;
  notes: string;
  val: number | null;
  tipo: string;
  dur: number | null;
  date: string;
  updated: number;
}

export interface BwFileRef {
  name: string;
  text: string;
  cut?: boolean;
  images?: BwImageData[];
}

export interface BwImageData {
  mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
  base64: string;
}

export interface BwMsg {
  role: "user" | "assistant";
  content: string;
  files?: Array<{ name: string; text: string; cut?: boolean }>;
  pending?: boolean;
  actions?: string[];
  err?: string;
  stopped?: boolean;
  truncated?: boolean;
}

export interface BwConv {
  id: string;
  title: string;
  msgs: BwMsg[];
  updated: number;
}

export interface BwMemory {
  id: string;
  t: string;
  type: BwMemType;
  on: boolean;
}

export interface BwAlarm {
  id: string;
  time: string;
  label: string;
  on: boolean;
  last: string;
}

export interface BwUsage {
  h: number[];
  d: number[];
  s: Record<string, { n: number; ms: number }>;
  c: Record<string, number>;
  fb: Record<string, { s: number; o: number; d?: string }>;
  ms: number;
  last: number;
  n: number;
}

export interface BwMeta {
  seeded: boolean;
  v3d?: boolean;
  lang: BwLang;
  voiceMode: BwVoiceMode;
  tier: BwTier;
  name: string;
  profile: string;
  fs: "p" | "m" | "g";
  remind: boolean;
  approval: boolean;
  autoMem: boolean;
  voiceName: string;
  voiceRate: number;
  voicePitch: number;
  alarms: BwAlarm[];
  autoReg: boolean;
  orb: boolean;
  vprov: "device" | "eleven";
  vpreset: string;
  elVoice: string;
  fpastas: string[];
  ftipos: Record<string, "despesa" | "receita">;
  fcats: { receita: string[]; despesa: string[] };
  fnotes: Record<string, string>;
  usage: BwUsage;
  cred: { m: string; u: number };
  allow: {
    estudos: boolean;
    rotina: boolean;
    regs: boolean;
    fin: boolean;
    uso: boolean;
  };
  memOn: Record<BwMemType, boolean>;
  mems: BwMemory[];
  cats: string[];
}

export interface BwSuggestion {
  id: string;
  k: string;
  sec: string;
  t: string;
  base: number;
  score?: number;
  prompt?: string;
  go?: { sec: BwSection; rtab?: BwRoutineTab };
}

export interface BwSearchResult {
  k: "Página" | "Categoria" | "Rotina" | "Bloco";
  id: string;
  title: string;
  snip: string;
  score: number;
  go: "page" | "cat" | "rotina" | "note";
}

export interface BwCrono {
  start: number;
  acc: number;
  laps: number[];
}

export interface BwVoicePreset {
  k: string;
  n: string;
  d: string;
  pitch: number;
  rate: number;
  g: "" | "m" | "f";
}

export const LANGS: Record<BwLang, string> = {
  pt: "Português (Brasil)",
  en: "English",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
  ja: "日本語",
  ko: "한국어",
  zh: "中文",
  ru: "Русский",
};

export const LANGTAG: Record<BwLang, string> = {
  pt: "pt-BR",
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
  it: "it-IT",
  ja: "ja-JP",
  ko: "ko-KR",
  zh: "zh-CN",
  ru: "ru-RU",
};

export const TEST_PHRASES: Record<BwLang, string> = {
  pt: "Olá. Eu sou o Bruce. Estou pronto para ajudar no que você precisar.",
  en: "Hello. I am Bruce. Ready when you are.",
  es: "Hola. Soy Bruce. Estoy listo para ayudarte.",
  fr: "Bonjour. Je suis Bruce. Prêt à vous aider.",
  de: "Hallo. Ich bin Bruce. Ich bin bereit.",
  it: "Ciao. Sono Bruce. Sono pronto ad aiutarti.",
  ja: "こんにちは。ブルースです。お手伝いします。",
  ko: "안녕하세요. 브루스입니다. 도와드릴게요.",
  zh: "你好，我是布鲁斯。随时为你效劳。",
  ru: "Здравствуйте. Я Брюс. Готов помочь.",
};

export const VPRESETS: BwVoicePreset[] = [
  { k: "bruce", n: "Bruce Wayne", d: "Grave, calmo e contido", pitch: 0.78, rate: 0.93, g: "m" },
  { k: "alfred", n: "Alfred", d: "Sereno e elegante", pitch: 0.9, rate: 0.95, g: "m" },
  { k: "jarvis", n: "Jarvis", d: "Claro, rápido e preciso", pitch: 0.96, rate: 1.05, g: "m" },
  { k: "atlas", n: "Atlas", d: "Profundo e pausado", pitch: 0.68, rate: 0.88, g: "m" },
  { k: "friday", n: "Friday", d: "Feminina, ágil e firme", pitch: 1.06, rate: 1.03, g: "f" },
  { k: "nova", n: "Nova", d: "Feminina, suave e natural", pitch: 1, rate: 0.98, g: "f" },
  { k: "natural", n: "Natural", d: "A voz mais natural do aparelho", pitch: 1, rate: 1, g: "" },
];

export const DEFAULT_CATS = ["Física", "Matemática", "Programação", "Química", "Filosofia"];
export const FALLBACK = "Geral";
export const CRED = { user: 100, owner: 2000 } as const;
export const FILE_TYPES = ["pdf", "docx", "xlsx", "csv", "md", "txt", "html", "svg", "json"] as const;
export type BwFileType = (typeof FILE_TYPES)[number];

export const CTX: Array<{
  k: BwCtxKey;
  n: string;
  focus: string;
  quick: Array<[string, string]>;
}> = [
  {
    k: "geral",
    n: "Geral",
    focus:
      "Assuntos em geral: responda qualquer tema com clareza e profundidade proporcional à pergunta.",
    quick: [
      ["Ensine-me algo", "Escolha um tema interessante e me ensine em 5 minutos, com exemplos."],
      ["Cultura japonesa", "Me explique os pilares da cultura japonesa, do simples ao complexo."],
      [
        "Ajude-me a decidir",
        "Quero decidir algo. Faça perguntas curtas para entender e depois compare as opções.",
      ],
    ],
  },
  {
    k: "pessoal",
    n: "Desenvolvimento pessoal",
    focus:
      "Desenvolvimento pessoal: disciplina, hábitos, foco, mentalidade, carreira e propósito. Seja direto e prático, sem clichês, e proponha ações pequenas e mensuráveis.",
    quick: [
      ["Meu dia", "Com base na minha rotina e nos meus estudos, monte um plano objetivo para hoje."],
      [
        "Analisar minha semana",
        "Analise minha rotina desta semana (hábitos, objetivos e atividades) e sugira dois ajustes práticos.",
      ],
      [
        "Criar um hábito",
        "Me ajude a desenhar um hábito novo com gatilho, ação mínima e recompensa.",
      ],
      ["Revisão semanal", "Conduza uma revisão semanal comigo, uma pergunta por vez."],
    ],
  },
  {
    k: "financas",
    n: "Finanças",
    focus:
      "Finanças pessoais no Brasil (reais, PIX, Selic e CDI, orçamento, reserva de emergência, investimentos). Explique conceitos, monte orçamentos e planos. Você não é consultor financeiro habilitado: dê informação e cenários, não recomendação de compra ou venda, e lembre que taxas e valores atuais precisam ser conferidos.",
    quick: [
      [
        "Montar orçamento",
        "Me ajude a montar um orçamento mensal simples e pergunte meus números um de cada vez.",
      ],
      [
        "Reserva de emergência",
        "Explique quanto guardar de reserva de emergência e onde deixar esse dinheiro no Brasil, com prós e contras.",
      ],
      [
        "Entender investimentos",
        "Explique a diferença entre Tesouro Selic, CDB, LCI/LCA e fundos, do simples ao complexo.",
      ],
      [
        "Sair das dívidas",
        "Me ajude a montar um plano para quitar dívidas, começando pelas perguntas certas.",
      ],
    ],
  },
  {
    k: "estudos",
    n: "Estudos",
    focus:
      "Estudos: ensine do simples ao complexo, use as páginas de Estudos da pessoa quando ajudarem, crie resumos, perguntas de revisão e planos de estudo.",
    quick: [
      [
        "Planejar estudos",
        "Ajude a planejar meus estudos da semana com base nas minhas categorias e páginas.",
      ],
      [
        "Revisar uma página",
        "Revise a página de Estudos aberta ou a mais recente e aponte lacunas e perguntas de revisão.",
      ],
      [
        "Resumo e revisão",
        "Pegue o assunto que estou estudando e crie um resumo curto e 5 perguntas de revisão.",
      ],
    ],
  },
];

export const CFGS: Array<[BwConfigTab, string]> = [
  ["perfil", "Conta e perfil"],
  ["aparencia", "Aparência"],
  ["idioma", "Idioma"],
  ["notif", "Notificações"],
  ["memoria", "Memória e contexto"],
  ["ia", "Inteligência artificial"],
  ["voz", "Voz do Bruce"],
  ["cred", "Créditos"],
  ["integr", "Integrações"],
  ["priv", "Privacidade e segurança"],
  ["dados", "Dados e armazenamento"],
];