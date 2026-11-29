import { evaluateMathExpression, isMathExpression } from '../mathEvaluator';

describe('mathEvaluator', () => {
  test('isMathExpression detects arithmetic and leading =', () => {
    expect(isMathExpression('=10+20')).toBe(true);
    expect(isMathExpression('10 + 20')).toBe(true);
    expect(isMathExpression('5*3')).toBe(true);
    expect(isMathExpression('100/2')).toBe(true);
    expect(isMathExpression('(5+3)')).toBe(true);
    expect(isMathExpression('50-20')).toBe(true);
    expect(isMathExpression('150')).toBe(false);
    expect(isMathExpression('')).toBe(false);
    expect(isMathExpression(null)).toBe(false);
  });

  test('evaluates basic operations and operator precedence', () => {
    expect(evaluateMathExpression('10 + 20 * 2')).toBe(50);
    expect(evaluateMathExpression('(10 + 20) * 2')).toBe(60);
    expect(evaluateMathExpression('=100 / 4 + 5')).toBe(30);
    expect(evaluateMathExpression('0.1 + 0.2')).toBe(0.3);
  });

  test('handles unary minus, leading equals, and trailing operators', () => {
    expect(evaluateMathExpression('-5 + 15')).toBe(10);
    expect(evaluateMathExpression('10 + ')).toBe(10);
    expect(evaluateMathExpression('=')).toBeNull();
  });

  test('returns null on division by zero or invalid syntax', () => {
    expect(evaluateMathExpression('10 / 0')).toBeNull();
    expect(evaluateMathExpression('(10 + 5')).toBeNull();
    expect(evaluateMathExpression('10..5 + 1')).toBeNull();
    expect(evaluateMathExpression('abc')).toBeNull();
  });
});
