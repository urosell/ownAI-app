// npx tsx src/sim/p3.ts <semilla> — evolución de la Fase 3 del bot cada 5 min (depuración del balance).
import { B } from '../engine/balance';
import { activeCapability, apiDemand, serviceCapacity, trainingFlopsPerSecond, totalTokens } from '../engine/formulas';
import { initialState } from '../engine/state';
import { tickInPlace } from '../engine/tick';
import { botStep } from './bot';

const s = initialState(Number(process.argv[2] ?? 1000));
let next = 0;
let p3 = -1;
let lastPrint = -1e9;
while (!s.ending && s.t < 300 * 60) {
  if (s.t >= next || s.modal) {
    botStep(s);
    next = Math.floor(s.t) + 1;
  }
  tickInPlace(s, B.TICK_DT);
  if (s.phase === 3 && p3 < 0) p3 = s.t;
  if (p3 >= 0 && s.t - lastPrint >= 300) {
    lastPrint = s.t;
    const m = s.models[s.models.length - 1];
    const e = (x: number) => x.toExponential(1);
    console.log(
      `+${((s.t - p3) / 60).toFixed(0).padStart(3)}m cap ${activeCapability(s).toFixed(0)} € ${e(s.money)} rev ${e(s.revenuePerSecond)} cost ${e(s.costPerSecond)} V ${e(s.valuation)} flops ${e(trainingFlopsPerSecond({ ...s, gpuAlloc: 0.6 }))} gpu ${s.gpus.datacenter}/${s.gpus.rented} dc ${s.datacenters.length} tok ${e(totalTokens(s))} arch ${s.archLevel} last ${m ? `${m.baseCapability.toFixed(0)} C=${e(6 * m.N * m.D)}` : '-'} mkt ${s.marketPrice.toFixed(2)} api ${s.apiPrice.toFixed(2)} dem ${e(apiDemand(s))} srv ${e(serviceCapacity(s))} alloc ${s.gpuAlloc} rivals ${s.rivals.map((r) => r.releasedCapability).sort((a, b) => b - a).slice(0, 3).join('/')}`,
    );
  }
}
console.log('final', s.ending, ((s.t - p3) / 60).toFixed(1), 'min en F3');
