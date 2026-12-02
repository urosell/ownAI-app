import { B } from './balance';
import { spend } from './economy';
import { fireEvent } from './events';
import { resolveBoard, type BoardChoice } from './board';
import {
  annotatorCost,
  archCost,
  clamp,
  consumerGpuCost,
  marketingCost,
  datacenterGpuBatchCost,
  gpuSlots,
  ownedGpus,
  rentLimit,
  researcherCost,
  nextUpgrade,
  canBuyUpgrade,
  upgradeMaxLevel,
  trainingFlopsPerSecond,
  licenseDeal,
} from './formulas';
import { addLog } from './log';
import { enterPhase } from './phase';
import { goPublic, triggerEnding } from './endings';
import { answerOne } from './phases/fake';
import {
  addGrid,
  buildDatacenter,
  buildPlant,
  buyAutomation,
  cutSafetyTeam,
  evaluateModel,
  hireSafetyTeam,
  lobby,
  researchChips,
} from './phases/frontier';
import {
  acceptContract,
  hirePricingTeam,
  hireSenior,
  launchModel,
  promise,
  raiseRound,
  buyback,
  rejectContract,
  cancelContract,
  startSft,
} from './phases/scaleup';
import { discardRun, resumeRun, startFinetune, startPretrain, type FinetuneParams, type PretrainParams } from './phases/training';
import { cancelPartner, launchChat, moveChannel, setChatLimit, setChatPrice, signPartner } from './phases/channels';
import { cloneState, type ChannelId, type EndingId, type GameState, type NicheId, type Phase } from './state';
import { MARKETING_CAMPAIGNS, NICHES } from '../content/text';

export type Action =
  // generales
  | { type: 'dismissModal' }
  | { type: 'setGpuAlloc'; value: number }
  // fase 0
  | { type: 'answerPrompt' }
  | { type: 'hireAnnotator' }
  | { type: 'fireAnnotator' }
  | { type: 'buyTemplates' }
  | { type: 'buyMarketing' }
  | { type: 'setPromptPrice'; value: number }
  | { type: 'nudgePromptPrice'; steps: number }
  | { type: 'pitchAngels' }
  | { type: 'buyFirstGpu' }
  // fase 1: computación, datos, talento, producto, entrenamiento
  | { type: 'buyConsumerGpu' }
  | { type: 'rentGpus'; delta: number }
  | { type: 'setScraping'; on: boolean }
  | { type: 'setSynthetic'; on: boolean }
  | { type: 'buyLicensed' }
  | { type: 'resolveLawsuit'; choice: 'pay' | 'settle' }
  | { type: 'hireResearcher' }
  | { type: 'buyUpgrade'; id: string }
  | { type: 'buyArchitecture' }
  | { type: 'chooseNiche'; niche: NicheId }
  | { type: 'setContaminate'; on: boolean }
  | { type: 'startFinetune'; params: FinetuneParams }
  | { type: 'startPretrain'; params: PretrainParams }
  | { type: 'resumeRun' }
  | { type: 'discardRun' }
  | { type: 'setActiveModel'; id: string }
  // fase 2
  | { type: 'buyDatacenterGpus'; n: number }
  | { type: 'setApiPrice'; value: number }
  | { type: 'hirePricingTeam' }
  | { type: 'firePricingTeam' }
  | { type: 'setAutoPricing'; on: boolean }
  | { type: 'launchChat' }
  | { type: 'hireAnalytics' }
  | { type: 'fireAnalytics' }
  | { type: 'setChatPrice'; value: number }
  | { type: 'setChatLimit'; level: number }
  | { type: 'signPartner'; id: string }
  | { type: 'cancelPartner'; id: string }
  | { type: 'moveChannel'; id: ChannelId; dir: number }
  | { type: 'promise' }
  | { type: 'raiseRound' }
  | { type: 'buyback' }
  | { type: 'hireSenior' }
  | { type: 'setEquity'; value: number }
  | { type: 'startSft'; id: string }
  | { type: 'setRlhf'; id: string; value: number }
  | { type: 'launchModel'; id: string }
  | { type: 'acceptContract'; id: number }
  | { type: 'rejectContract'; id: number }
  | { type: 'cancelContract'; id: number }
  | { type: 'boardChoice'; choice: BoardChoice }
  // fase 3
  | { type: 'buildDatacenter'; location: string }
  | { type: 'addGrid'; mw: number }
  | { type: 'buildPlant'; kind: 'solar' | 'nuclear' }
  | { type: 'researchChips' }
  | { type: 'evaluateModel'; id: string }
  | { type: 'lobby' }
  | { type: 'hireSafetyTeam' }
  | { type: 'cutSafetyTeam' }
  | { type: 'buyAutomation'; id: 'autoTrain' | 'autoBuy' | 'autoResearch' }
  | { type: 'goPublic' }
  // debug
  | { type: 'debugMoney'; amount: number }
  | { type: 'debugGpus'; amount: number }
  | { type: 'debugPhase'; phase: Phase }
  | { type: 'debugEvent'; id: string }
  | { type: 'debugEnding'; id: EndingId };

type Handler<A extends Action = Action> = (s: GameState, a: A) => void;
type Handlers = { [K in Action['type']]?: Handler<Extract<Action, { type: K }>> };

const handlers: Handlers = {};

/** Registra handlers de acciones (cada módulo de fase añade los suyos). */
export function registerActions(h: Handlers): void {
  Object.assign(handlers, h);
}

registerActions({
  dismissModal: (s) => {
    if (s.modal?.kind === 'phase') s.modal = null;
  },
  setGpuAlloc: (s, a) => {
    s.gpuAlloc = clamp(a.value, 0, 1);
  },

  // ── Fase 0 ──
  answerPrompt: (s) => {
    answerOne(s, false);
  },
  hireAnnotator: (s) => {
    if (spend(s, annotatorCost(s))) {
      s.annotators += 1;
      if (s.annotators === 1) addLog(s, 'info', 'Primer anotador contratado. A partir de ahora, la "IA" tiene DNI.');
    }
  },
  fireAnnotator: (s) => {
    if (s.annotators <= 0) return;
    s.annotators -= 1;
    addLog(s, 'info', 'Despides a un anotador. El comunicado habla de "automatización".');
  },
  nudgePromptPrice: (s, a) => {
    const step = B.PROMPT_PRICE_STEP;
    s.promptPrice = clamp(Math.round(s.promptPrice / step + a.steps) * step, B.PROMPT_PRICE_MIN, B.PROMPT_PRICE_MAX);
  },
  setPromptPrice: (s, a) => {
    const step = B.PROMPT_PRICE_STEP;
    s.promptPrice = clamp(Math.round(a.value / step) * step, B.PROMPT_PRICE_MIN, B.PROMPT_PRICE_MAX);
  },
  buyMarketing: (s) => {
    if (s.phase > 1 || s.marketing >= B.MARKETING_MAX) return;
    if (!spend(s, marketingCost(s))) return;
    addLog(s, 'info', MARKETING_CAMPAIGNS[s.marketing].log);
    s.marketing += 1;
  },
  buyTemplates: (s) => {
    if (!s.templates && spend(s, B.TEMPLATES_COST)) {
      s.templates = true;
      addLog(s, 'info', 'Plantillas de respuesta: "¡Gran pregunta! Como modelo de lenguaje…"');
    }
  },
  pitchAngels: (s) => {
    if (s.angelPitched || s.totalEarned < B.ANGEL_UNLOCK_EARNED) return;
    s.angelPitched = true;
    s.auditActive = true;
    s.money += B.ANGEL_AMOUNT;
    addLog(s, 'success', 'Pitch a inversores ángel: +2.000 €. Ahora hay gente mirando. Cuidado con las auditorías.');
  },
  buyFirstGpu: (s) => {
    if (s.phase !== 0 || !spend(s, B.FIRST_GPU_COST)) return;
    s.gpus.consumer += 1;
    enterPhase(s, 1);
  },

  // ── Fase 1 ──
  buyConsumerGpu: (s) => {
    if (s.phase < 1) return;
    if (spend(s, consumerGpuCost(s))) s.gpus.consumer += 1;
  },
  rentGpus: (s, a) => {
    if (s.phase < 1) return;
    s.gpus.rented = Math.max(0, Math.min(rentLimit(s), s.gpus.rented + a.delta));
  },
  setScraping: (s, a) => {
    if (s.phase < 1) return;
    s.scraping = a.on;
  },
  setSynthetic: (s, a) => {
    if (s.upgrades.synthetic) s.syntheticOn = a.on;
  },
  buyLicensed: (s) => {
    if (s.phase < 1) return;
    if (s.phase >= 2) {
      const deal = licenseDeal(s);
      if (spend(s, deal.cost)) {
        s.data.licensed += deal.tokens;
        addLog(
          s,
          'info',
          s.phase >= 3
            ? 'Compras el archivo entero de una editorial centenaria. Los autores se enteran por la prensa.'
            : 'Acuerdo de licencia con un foro enorme. Sus usuarios se enteran por la prensa.',
        );
      }
    } else if (spend(s, B.LICENSED_COST)) {
      s.data.licensed += B.LICENSED_TOKENS;
    }
  },
  resolveLawsuit: (s, a) => {
    if (s.modal?.kind !== 'lawsuit') return;
    const m = s.modal;
    if (a.choice === 'pay') {
      s.money -= m.amount;
      s.lawsuitRisk /= 2;
      addLog(s, 'fail', `Pagas la multa: −${Math.round(m.amount)} €. El riesgo baja a la mitad.`);
    } else {
      s.money -= m.settle;
      s.data.licensed += s.data.scraped;
      s.data.scraped = 0;
      s.lawsuitRisk = 0;
      addLog(s, 'info', 'Acuerdo de licencia: todo lo scrapeado pasa a ser "con licencia". Retroactivamente.');
    }
    s.modal = null;
  },
  hireResearcher: (s) => {
    if (s.phase < 1) return;
    if (spend(s, researcherCost(s))) {
      s.researchers += 1;
      if (s.researchers === 1) addLog(s, 'success', 'Investigadora contratada: cobra en equity y café. Desbloquea las ablaciones.');
    }
  },
  buyUpgrade: (s, a) => {
    const n = nextUpgrade(s, a.id);
    if (!n || !canBuyUpgrade(s, a.id)) return;
    s.ideas -= n.cost;
    s.upgrades[a.id] = n.level;
    const lvl = upgradeMaxLevel(a.id) > 1 ? ` (nivel ${n.level})` : '';
    addLog(s, 'success', `Mejora investigada: ${UPGRADE_LABEL[a.id] ?? a.id}${lvl}.`);
  },
  buyArchitecture: (s) => {
    if (s.phase < 2 || s.archLevel >= B.ARCH_LEVELS) return;
    const c = archCost(s.archLevel);
    if (s.ideas < c) return;
    s.ideas -= c;
    s.archLevel += 1;
    addLog(s, 'success', `Nueva arquitectura (nivel ${s.archLevel}): la loss irreducible baja un 3 %. Alguien la llama "Transformer++".`);
  },
  chooseNiche: (s, a) => {
    if (s.phase < 1 || s.niche) return;
    s.niche = a.niche;
    addLog(s, 'info', `Lanzas "${NICHES[a.niche].label}". ${NICHES[a.niche].blurb}`);
  },
  setContaminate: (s, a) => {
    s.benchContaminated = a.on;
    if (a.on) addLog(s, 'info', 'Añades el test set "por error" a los datos de entrenamiento.');
  },
  startFinetune: (s, a) => startFinetune(s, a.params),
  startPretrain: (s, a) => startPretrain(s, a.params),
  resumeRun: (s) => resumeRun(s),
  discardRun: (s) => discardRun(s),
  setActiveModel: (s, a) => {
    const m = s.models.find((x) => x.id === a.id);
    if (m && m.released) s.activeModelId = m.id;
  },

  // ── Fase 2 ──
  buyDatacenterGpus: (s, a) => {
    if (s.phase < 2) return;
    const n = Math.max(0, Math.min(a.n, gpuSlots(s) - ownedGpus(s)));
    if (n > 0 && spend(s, datacenterGpuBatchCost(s, n))) s.gpus.datacenter += n;
  },
  setApiPrice: (s, a) => {
    // Con el equipo al mando, el precio es cosa suya.
    if (s.pricingTeam && s.autoPricing) return;
    s.apiPrice = clamp(a.value, B.API_PRICE_MIN, B.API_PRICE_MAX);
  },
  hirePricingTeam: (s) => hirePricingTeam(s),
  firePricingTeam: (s) => {
    if (!s.pricingTeam) return;
    s.pricingTeam = false;
    s.autoPricing = false;
    addLog(s, 'info', 'Despides al equipo de pricing. Su hoja de cálculo se queda huérfana.');
  },
  setAutoPricing: (s, a) => {
    if (s.pricingTeam) s.autoPricing = a.on;
  },
  launchChat: (s) => launchChat(s),
  hireAnalytics: (s) => {
    if (s.phase < 2 || s.analyticsTeam || !spend(s, B.ANALYTICS_COST)) return;
    s.analyticsTeam = true;
    addLog(s, 'success', 'Fichas un equipo de analytics. Lo primero que hacen es pedir acceso a todo y un monitor vertical.');
  },
  fireAnalytics: (s) => {
    if (!s.analyticsTeam) return;
    s.analyticsTeam = false;
    addLog(s, 'info', 'Despides al equipo de analytics. Los dashboards siguen ahí, pero ya nadie sabe qué significan.');
  },
  setChatPrice: (s, a) => setChatPrice(s, a.value),
  setChatLimit: (s, a) => setChatLimit(s, a.level),
  signPartner: (s, a) => signPartner(s, a.id),
  cancelPartner: (s, a) => cancelPartner(s, a.id),
  moveChannel: (s, a) => moveChannel(s, a.id, a.dir),
  promise: (s) => promise(s),
  raiseRound: (s) => raiseRound(s),
  buyback: (s) => buyback(s),
  hireSenior: (s) => hireSenior(s),
  setEquity: (s, a) => {
    s.equityPool = clamp(a.value, 0, 1);
  },
  startSft: (s, a) => startSft(s, a.id, trainingFlopsPerSecond(s)),
  setRlhf: (s, a) => {
    const m = s.models.find((x) => x.id === a.id);
    if (m && m.kind === 'pretrain') m.rlhf = clamp(Math.round(a.value), 0, 100);
  },
  launchModel: (s, a) => launchModel(s, a.id),
  acceptContract: (s, a) => acceptContract(s, a.id),
  rejectContract: (s, a) => rejectContract(s, a.id),
  cancelContract: (s, a) => cancelContract(s, a.id),
  boardChoice: (s, a) => resolveBoard(s, a.choice),

  // ── Fase 3 ──
  buildDatacenter: (s, a) => buildDatacenter(s, a.location),
  addGrid: (s, a) => addGrid(s, a.mw),
  buildPlant: (s, a) => buildPlant(s, a.kind),
  researchChips: (s) => researchChips(s),
  evaluateModel: (s, a) => evaluateModel(s, a.id),
  lobby: (s) => lobby(s),
  hireSafetyTeam: (s) => hireSafetyTeam(s),
  cutSafetyTeam: (s) => cutSafetyTeam(s),
  buyAutomation: (s, a) => buyAutomation(s, a.id),
  goPublic: (s) => goPublic(s),

  // ── Debug ──
  debugMoney: (s, a) => {
    s.money += a.amount;
  },
  debugGpus: (s, a) => {
    if (s.phase >= 2) s.gpus.datacenter += a.amount;
    else s.gpus.consumer += a.amount;
  },
  debugPhase: (s, a) => {
    while (s.phase < a.phase) {
      if (s.phase === 0) s.gpus.consumer = Math.max(1, s.gpus.consumer);
      if (s.phase === 1 && s.money < B.SERIES_A_AMOUNT) s.money += B.SERIES_A_AMOUNT;
      enterPhase(s, (s.phase + 1) as Phase);
    }
    s.modal = null;
  },
  debugEnding: (s, a) => triggerEnding(s, a.id),
  debugEvent: (s, a) => {
    fireEvent(s, a.id as Parameters<typeof fireEvent>[1]);
  },
});

export const UPGRADE_LABEL: Record<string, string> = {
  checkpoints: 'Checkpoints',
  monitoring: 'Monitorización',
  fastNetwork: 'Red rápida',
  quantization: 'Cuantización',
  distillation: 'Destilación',
  contextCache: 'Caché de contexto',
  synthetic: 'Datos sintéticos',
  reasoning: 'Razonamiento',
  ownCluster: 'Cluster propio',
};

/** Aplica una acción (muta). */
export function applyInPlace(s: GameState, a: Action): GameState {
  if (s.ending && a.type !== 'dismissModal') return s;
  const h = handlers[a.type] as Handler | undefined;
  h?.(s, a);
  return s;
}

/** Función pura. */
export function apply(state: GameState, a: Action): GameState {
  return applyInPlace(cloneState(state), a);
}
