/** Works out sums exactly as written: + - * / ^ % brackets, and sum, min, max, avg, round. No code is run. */
export function calculate(input: string): number {
  const tokens = input.match(/\d+(?:\.\d+)?|\.\d+|[a-z]+|[-+*/^%(),]/gi) ?? [];
  if (tokens.join("") !== input.replace(/\s/g, "")) throw new Error("Use only numbers, + - * / ^ % and brackets.");
  let i = 0;
  let depth = 0;
  const want = (t: string) => {
    if (tokens[i++] !== t) throw new Error(`Expected ${t}`);
  };
  const add = (): number => {
    if (++depth > 100) throw new Error("Too many brackets.");
    let v = mul();
    while (tokens[i] === "+" || tokens[i] === "-") v = tokens[i++] === "+" ? v + mul() : v - mul();
    depth--;
    return v;
  };
  const mul = (): number => {
    let v = sign();
    while (tokens[i] === "*" || tokens[i] === "/") v = tokens[i++] === "*" ? v * sign() : v / sign();
    return v;
  };
  const sign = (): number => (tokens[i] === "-" ? (i++, -sign()) : tokens[i] === "+" ? (i++, sign()) : power());
  const power = (): number => {
    let v = one();
    while (tokens[i] === "%") (i++, (v /= 100));
    return tokens[i] === "^" ? (i++, v ** sign()) : v;
  };
  const one = (): number => {
    const t = tokens[i++];
    if (t === "(") {
      const v = add();
      want(")");
      return v;
    }
    if (/^[a-z]/i.test(t ?? "")) {
      want("(");
      const list = [add()];
      while (tokens[i] === ",") (i++, list.push(add()));
      want(")");
      const sum = list.reduce((a, b) => a + b, 0);
      switch (t.toLowerCase()) {
        case "sum": return sum;
        case "avg": return sum / list.length;
        case "min": return Math.min(...list);
        case "max": return Math.max(...list);
        case "round": return Math.round((list[0] + Number.EPSILON) * 10 ** (list[1] ?? 0)) / 10 ** (list[1] ?? 0);
      }
      throw new Error(`Unknown function ${t}`);
    }
    if (t === undefined || !/\d/.test(t)) throw new Error("A number is missing.");
    return Number(t);
  };
  const v = add();
  if (i < tokens.length) throw new Error(`Unexpected ${tokens[i]}`);
  if (!Number.isFinite(v)) throw new Error("That has no answer, such as dividing by zero.");
  return Number(v.toPrecision(15));
}
