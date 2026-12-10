import { average, clamp, roundHalfUp } from './math.ts';

describe('math helpers', () => {
  it('roundHalfUp rounds .5 up', () => {
    expect(roundHalfUp(92.5)).toBe(93);
    expect(roundHalfUp(54.65)).toBe(55);
    expect(roundHalfUp(44.9)).toBe(45);
  });
  it('clamp keeps values in range', () => {
    expect(clamp(120, 5, 92)).toBe(92);
    expect(clamp(-3, 5, 92)).toBe(5);
    expect(clamp(50, 5, 92)).toBe(50);
  });
  it('average of an empty list is 0', () => {
    expect(average([])).toBe(0);
    expect(average([56, 82])).toBe(69);
  });
});
