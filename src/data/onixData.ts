import { OnixColorOption, OnixStep, PartIdentifierId } from '../types/car';

export interface PartIdentifierMeta {
  id: PartIdentifierId;
  code: string;
  title: string;
  subtitle: string;
  side: 'left' | 'right';
  topPct: number;
}

export const PART_IDENTIFIERS: PartIdentifierMeta[] = [
  {
    id: 'hood',
    code: '01',
    title: 'CAPÔ ACÚSTICO',
    subtitle: 'ABERTURA 42° · MANTA INTERNA',
    side: 'left',
    topPct: 0.08,
  },
  {
    id: 'engine',
    code: '02',
    title: 'MOTOR 1.0 TURBO',
    subtitle: '3 CILINDROS · 116 CV · FLEX',
    side: 'left',
    topPct: 0.25,
  },
  {
    id: 'transmission',
    code: '03',
    title: 'CÂMBIO 6AT',
    subtitle: 'AUTOMÁTICO · 6 VELOCIDADES',
    side: 'left',
    topPct: 0.42,
  },
  {
    id: 'exhaust',
    code: '04',
    title: 'ESCAPAMENTO',
    subtitle: 'COLETOR TURBO · PONTEIRA CROMADA',
    side: 'left',
    topPct: 0.59,
  },
  {
    id: 'body',
    code: '05',
    title: 'CARROCERIA GEM',
    subtitle: 'MONOBLOCO · AÇO ESTRUTURAL',
    side: 'right',
    topPct: 0.08,
  },
  {
    id: 'interior',
    code: '06',
    title: 'CABINE & MYLINK',
    subtitle: 'TELA 8" · PARA-BRISA ACÚSTICO',
    side: 'right',
    topPct: 0.25,
  },
  {
    id: 'lights',
    code: '07',
    title: 'FARÓIS & DRL LED',
    subtitle: 'GRADE DUPLA · ASSINATURA LED',
    side: 'right',
    topPct: 0.42,
  },
  {
    id: 'wheels',
    code: '08',
    title: 'RODAS & FREIOS 16"',
    subtitle: 'LIGA LEVE · DISCO VENTILADO',
    side: 'right',
    topPct: 0.59,
  },
];

export const ONIX_COLORS: OnixColorOption[] = [
  {
    id: 'azul-seeker',
    name: 'Azul Seeker',
    hex: '#1E4C7A',
    metallic: 0.82,
    roughness: 0.22,
    clearcoat: 1.0,
  },
  {
    id: 'branco-summit',
    name: 'Branco Summit',
    hex: '#F1F2EE',
    metallic: 0.15,
    roughness: 0.2,
    clearcoat: 1.0,
  },
  {
    id: 'vermelho-carmim',
    name: 'Vermelho Carmim',
    hex: '#A81D24',
    metallic: 0.78,
    roughness: 0.22,
    clearcoat: 1.0,
  },
  {
    id: 'prata-switchblade',
    name: 'Prata Switchblade',
    hex: '#B4BCC4',
    metallic: 0.9,
    roughness: 0.2,
    clearcoat: 1.0,
  },
  {
    id: 'cinza-drake',
    name: 'Cinza Drake',
    hex: '#4C5259',
    metallic: 0.85,
    roughness: 0.24,
    clearcoat: 1.0,
  },
  {
    id: 'preto-ouro-negro',
    name: 'Preto Ouro Negro',
    hex: '#181A1D',
    metallic: 0.82,
    roughness: 0.18,
    clearcoat: 1.0,
  },
];

export const ONIX_STEPS: OnixStep[] = [
  {
    id: 'hood',
    number: 1,
    label: 'Abrir o capô',
    shortAction: 'Alternar capô',
    description:
      'O capô se ergue a 42° sobre dobradiças pantográficas e revela o cofre do motor 1.0 Turbo Flex de 3 cilindros, intercooler frontal, caixa de ar e bateria de 60 Ah.',
    camera: {
      position: [3.2, 2.05, 3.35],
      target: [0.45, 0.72, 0.0],
    },
  },
  {
    id: 'ignition',
    number: 2,
    label: 'Ligar o motor',
    shortAction: 'Dar partida',
    description:
      'Ao acionar o botão Start/Stop, o motor de partida gira o virabrequim com ciclos de compressão reais antes de estabilizar na marcha lenta característica de 3 cilindros a 850 rpm.',
    camera: {
      position: [2.75, 1.68, 2.85],
      target: [0.68, 0.68, 0.0],
    },
  },
  {
    id: 'turbo',
    number: 3,
    label: 'Acelerar e turbo',
    shortAction: 'Pisar fundo',
    description:
      'Com acelerador pressionado, a turbina de baixa inércia pressuriza a admissão até 1,1 bar. Ao soltar o pé, a válvula de alívio (diverter) libera o excesso de pressão.',
    camera: {
      position: [-3.4, 1.45, 3.1],
      target: [-0.2, 0.62, 0.0],
    },
  },
  {
    id: 'acoustic',
    number: 4,
    label: 'Isolamento acústico',
    shortAction: 'Alternar cabine',
    description:
      'Ondas sonoras de rolagem e motor atingem até 78 dB do lado de fora. O para-brisa laminado acústico e mantas fonoabsorventes reduzem o ruído interno para cerca de 61 dB.',
    camera: {
      position: [2.4, 2.15, 3.8],
      target: [0.0, 0.78, 0.0],
    },
  },
  {
    id: 'controls',
    number: 5,
    label: 'Câmbio, faróis e buzina',
    shortAction: 'Testar seta e farol',
    description:
      'Acione o conjunto óptico com assinatura DRL em LED, setas nos retrovisores com relé real, buzina bitonal e selecione marchas do câmbio automático de 6 velocidades.',
    camera: {
      position: [3.75, 1.35, 2.25],
      target: [0.35, 0.62, 0.0],
    },
  },
  {
    id: 'explode',
    number: 6,
    label: 'Vista explodida',
    shortAction: 'Desmontar peças',
    description:
      'O Onix 2024 se separa em 12 conjuntos principais sobre a plataforma GEM: carroceria, capô, motor 3 cilindros, transmissão 6AT, escapamento, suspensão, freios a disco e cabine.',
    camera: {
      position: [4.2, 2.55, 4.45],
      target: [0.0, 0.95, 0.0],
    },
  },
  {
    id: 'reassemble',
    number: 7,
    label: 'Montar e rodar',
    shortAction: 'Montar carro',
    description:
      'Todos os 12 conjuntos retornam ao alinhamento milimétrico da carroceria monobloco, travando o capô e deixando o hatchback pronto para acelerar na pista.',
    camera: {
      position: [3.65, 1.72, 3.65],
      target: [0.0, 0.62, 0.0],
    },
  },
];
