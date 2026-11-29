import { describe, expect, it } from 'vitest';
import { applyInPlace } from './actions';
import { B } from './balance';
import { salaries, staffRoles } from './formulas';
import { enterPhase } from './phase';
import { initialState, type GameState } from './state';
import { tickInPlace } from './tick';

function phase2(): GameState {
  const s = initialState(1);
  s.phase = 1;
  s.gpus.consumer = 1;
  enterPhase(s, 2);
  s.modal = null;
  s.money = 1e7;
  return s;
}

describe('analytics y plantilla', () => {
  it('contratar analytics cuesta la entrada y luego un sueldo por segundo', () => {
    const s = phase2();
    const before = salaries(s);
    applyInPlace(s, { type: 'hireAnalytics' });
    expect(s.analyticsTeam).toBe(true);
    expect(s.money).toBe(1e7 - B.ANALYTICS_COST);
    expect(salaries(s) - before).toBeCloseTo(B.ANALYTICS_SALARY * s.board.salaryMult);
    applyInPlace(s, { type: 'fireAnalytics' });
    expect(s.analyticsTeam).toBe(false);
    expect(salaries(s)).toBeCloseTo(before);
  });

  it('los sueldos son la suma de cada rango', () => {
    const s = phase2();
    s.researchers = 4;
    s.seniorResearchers = 2;
    s.annotators = 10;
    s.pricingTeam = true;
    const expected = 4 * B.RESEARCHER_SALARY + 2 * B.SENIOR_SALARY + 10 * B.ANNOTATOR_SALARY + B.PRICING_TEAM_SALARY;
    expect(salaries(s)).toBeCloseTo(expected * s.board.salaryMult);
    expect(staffRoles(s).find((r) => r.id === 'senior')?.count).toBe(2);
  });

  it('las partidas de gasto suman el gasto total y se guarda un histórico', () => {
    const s = phase2();
    s.researchers = 3;
    s.gpus.datacenter = 5;
    for (let i = 0; i < 120; i++) {
      tickInPlace(s, 0.1);
      s.modal = null;
    }
    const sum = Object.values(s.costParts).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(s.costPerSecond);
    expect(s.costParts.salaries).toBeGreaterThan(0);
    expect(s.history.length).toBe(Math.floor(12 / B.HISTORY_INTERVAL));
  });
});
