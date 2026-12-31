// A small integer/decimal arithmetic parser for the search panel: + - * / and parentheses only.
// It never evaluates text; anything unexpected returns null so the search simply shows other results.

export type Calculation = {
  /** The original expression, trimmed, as typed. */
  expression: string;
  value: number;
  /** The formatted result, copied when the row is chosen. */
  display: string;
};

const MAX_EXPRESSION_LENGTH = 80;

function normalizeExpression(input: string): string {
  return input
    .replace(/[×✕]/g, "*")
    .replace(/[÷]/g, "/")
    .replace(/（/g, "(")
    .replace(/）/g, ")")
    .replace(/＋/g, "+")
    .replace(/[－—]/g, "-")
    .replace(/\s+/g, "")
    .replace(/,/g, "");
}

function parseValue(text: string): number | null {
  let index = 0;
  const peek = () => text[index];

  const parseNumber = (): number | null => {
    const match = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(text.slice(index));
    if (!match) return null;
    index += match[0].length;
    const value = Number(match[0]);
    return Number.isFinite(value) ? value : null;
  };

  const parseExpression = (): number | null => {
    let value = parseTerm();
    if (value === null) return null;
    while (peek() === "+" || peek() === "-") {
      const operator = text[index];
      index += 1;
      const right = parseTerm();
      if (right === null) return null;
      value = operator === "+" ? value + right : value - right;
      if (!Number.isFinite(value)) return null;
    }
    return value;
  };

  const parseTerm = (): number | null => {
    let value = parseFactor();
    if (value === null) return null;
    while (peek() === "*" || peek() === "/") {
      const operator = text[index];
      index += 1;
      const right = parseFactor();
      if (right === null) return null;
      if (operator === "/" && right === 0) return null;
      value = operator === "*" ? value * right : value / right;
      if (!Number.isFinite(value)) return null;
    }
    return value;
  };

  const parseFactor = (): number | null => {
    if (peek() === "+" || peek() === "-") {
      const sign = text[index];
      index += 1;
      const value = parseFactor();
      if (value === null) return null;
      return sign === "-" ? -value : value;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number | null => {
    if (peek() === "(") {
      index += 1;
      const value = parseExpression();
      if (value === null || peek() !== ")") return null;
      index += 1;
      return value;
    }
    return parseNumber();
  };

  const value = parseExpression();
  if (value === null || index !== text.length) return null;
  return value;
}

function formatResult(value: number): string {
  if (!Number.isFinite(value)) return "";
  const rounded = Number(value.toPrecision(12));
  if (Object.is(rounded, -0)) return "0";
  return String(rounded);
}

/** Evaluates a typed expression, or returns null when it is not a calculation. */
export function calculate(query: string): Calculation | null {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length > MAX_EXPRESSION_LENGTH) return null;
  const expression = normalizeExpression(trimmed);
  if (!/[0-9]/.test(expression) || !/[+\-*/]/.test(expression) || !/^[0-9+\-*/().]+$/.test(expression)) return null;
  const value = parseValue(expression);
  if (value === null || !Number.isFinite(value)) return null;
  const display = formatResult(value);
  if (!display) return null;
  return { expression: trimmed, value, display };
}
