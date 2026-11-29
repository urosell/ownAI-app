import { describe, expect, it } from 'vitest';
import { applyInPlace } from './actions';
import { B } from './balance';
import { initialState, type GameState } from './state';
import { enterPhase } from './phase';
import { tickInPlace } from './tick';
import { chatPaidFraction, partnerDemand } from './phases/channels';
import { serviceCapacity } from './formulas';

/** Fase 2 con un modelo lanzado y `gpus` GPUs de datacenter sirviendo. */
function setup(gpus = 10): GameState {
  const s = initialState(1);
  s.phase = 1;
  s.gpus.consumer = 1;
  enterPhase(s, 2);
  s.modal = null;
  s.models.push({ id: 'm1', name: 'OwnAI-1', kind: 'pretrain', N: 7e9, D: 1.4e11, baseCapability: 50, sft: true, rlhf: 65, evaluated: false, released: true, createdAt: 0 });
  s.activeModelId = 'm1';
  s.gpus.consumer = 0;
  s.gpus.datacenter = gpus;
  s.gpuAlloc = 0;
  s.money = 1e9;
  s.apiPrice = 1e6; // API sin demanda: que no moleste salvo que se diga
  return s;
}

function run(s: GameState, seconds: number) {
  for (let i = 0; i < seconds * 10; i++) {
    tickInPlace(s, 0.1);
    s.modal = null;
  }
}

describe('app de chat por suscripción', () => {
  it('hay que lanzarla; luego gana usuarios y cobra suscripciones', () => {
    const s = setup(2000);
    run(s, 5);
    expect(s.chat.users).toBe(0);
    const before = s.money;
    applyInPlace(s, { type: 'launchChat' });
    expect(s.chat.launched).toBe(true);
    expect(s.money).toBe(before - B.CHAT_LAUNCH_COST);
    run(s, 120);
    expect(s.chat.users).toBeGreaterThan(1000);
    expect(s.channels.subs.revenue).toBeGreaterThan(0);
    expect(s.chat.served).toBeCloseTo(1);
  });

  it('subir el precio baja la conversión', () => {
    const s = setup();
    const base = chatPaidFraction(s);
    applyInPlace(s, { type: 'setChatPrice', value: 80 });
    expect(chatPaidFraction(s)).toBeLessThan(base / 4);
  });

  it('sin GPUs suficientes hay límites de uso: menos usuarios y peor reputación', () => {
    const big = setup(2000);
    const small = setup(1);
    for (const s of [big, small]) {
      s.reputation = 50;
      applyInPlace(s, { type: 'launchChat' });
    }
    run(big, 200);
    run(small, 200);
    expect(small.chat.served).toBeLessThan(0.8);
    expect(small.chat.users).toBeLessThan(big.chat.users * 0.6);
    expect(small.reputation).toBeLessThan(big.reputation);
  });

  it('la valoración premia el ARR de suscripción', async () => {
    const { valuationOf } = await import('./formulas');
    const s = setup();
    s.revenuePerSecond = 1000;
    s.channels.subs.revenue = 0;
    const v0 = valuationOf(s);
    s.channels.subs.revenue = 1000;
    const multiple = B.VAL_ARR_BASE + s.hype / B.VAL_ARR_HYPE_DIV;
    expect(valuationOf(s) - v0).toBeCloseTo(1000 * B.ARR_SECONDS_PER_YEAR * B.VAL_SUB_PREMIUM * multiple, -2);
  });
});

describe('partners de nube', () => {
  it('el exclusivo adelanta dinero y bloquea a los demás', () => {
    const s = setup();
    s.valuation = 1e9;
    applyInPlace(s, { type: 'signPartner', id: 'nimbus' });
    expect(s.partners).toHaveLength(1);
    expect(s.money).toBeCloseTo(1e9 + 1e8);
    applyInPlace(s, { type: 'signPartner', id: 'gugle' });
    expect(s.partners).toHaveLength(1);
    applyInPlace(s, { type: 'cancelPartner', id: 'nimbus' });
    expect(s.partners).toHaveLength(0);
    expect(s.money).toBeCloseTo(1e9 + 1e8 - 1.5e8);
    applyInPlace(s, { type: 'signPartner', id: 'gugle' });
    applyInPlace(s, { type: 'signPartner', id: 'amazonas' });
    expect(s.partners).toHaveLength(2);
    applyInPlace(s, { type: 'signPartner', id: 'nimbus' });
    expect(s.partners).toHaveLength(2);
  });

  it('cobran a precio de mercado menos su parte, sin depender de tu precio de API', () => {
    const s = setup(2000);
    applyInPlace(s, { type: 'signPartner', id: 'gugle' });
    run(s, 90);
    const d = s.channels.cloud;
    expect(d.served).toBeCloseTo(d.demand, 0);
    const expected = (d.served * s.marketPrice * B.TOKEN_SECONDS_PER_REAL_SECOND * (1 - 0.3)) / 1e6;
    expect(d.revenue).toBeCloseTo(expected, 3);
  });

  it('si no les sirves, se van y reclaman el adelanto', () => {
    const s = setup(1);
    s.valuation = 1e9;
    applyInPlace(s, { type: 'signPartner', id: 'nimbus' });
    const deal = s.partners[0];
    expect(partnerDemand(s, deal)).toBe(0); // la rampa empieza en 0
    run(s, 200);
    expect(s.partners).toHaveLength(0);
    expect(s.log.some((l) => /rompe el acuerdo/.test(l.text))).toBe(true);
  });
});

describe('prioridad de canales', () => {
  it('el canal que va primero se sirve entero; el último se queda con lo que sobra', () => {
    const s = setup(20);
    applyInPlace(s, { type: 'signPartner', id: 'amazonas' });
    s.apiPrice = 0.01; // la API pide muchísimo
    s.channelOrder = ['api', 'cloud', 'subs'];
    run(s, 30);
    expect(s.channels.cloud.served).toBeLessThan(s.channels.cloud.demand * 0.5);
    expect(s.servedTps).toBeCloseTo(serviceCapacity(s), 0);

    applyInPlace(s, { type: 'moveChannel', id: 'cloud', dir: -1 });
    expect(s.channelOrder).toEqual(['cloud', 'api', 'subs']);
    run(s, 1);
    expect(s.channels.cloud.served).toBeCloseTo(Math.min(s.channels.cloud.demand, serviceCapacity(s)), 0);
  });
});
