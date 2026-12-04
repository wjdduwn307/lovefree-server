import HttpError from "./httpError";

// 요청 본문·경로 값 검사. DB에도 같은 제약(check)이 있지만, 서버에서 먼저 막아서 알기 쉬운 메시지를 돌려줘요.

export function objectBody(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new HttpError(400, "JSON 객체를 입력하세요.");
  return value as Record<string, unknown>;
}

type TextOptions = { required?: boolean; min?: number; max?: number };

export function textField(value: unknown, field: string, options: TextOptions = {}): string {
  const { required = false, min = 0, max = 2000 } = options;
  if (value === undefined || value === null || value === "") {
    if (required) throw new HttpError(400, `'${field}' 값을 입력하세요.`);
    return "";
  }
  if (typeof value !== "string") throw new HttpError(400, `'${field}' 값이 올바르지 않습니다.`);
  const text = value.trim();
  if ((required && !text) || text.length < min || text.length > max)
    throw new HttpError(400, `'${field}'은(는) ${min}~${max}자로 입력하세요.`);
  return text;
}

// 비어 있으면 null
export function optionalText(value: unknown, field: string, max = 200): string | null {
  return textField(value, field, { max }) || null;
}

export function oneOf<T extends string>(value: unknown, field: string, options: readonly T[]): T {
  if (typeof value !== "string" || !options.includes(value as T))
    throw new HttpError(400, `'${field}' 값이 올바르지 않습니다.`);
  return value as T;
}

export function optionalOneOf<T extends string>(
  value: unknown,
  field: string,
  options: readonly T[],
): T | null {
  if (value === undefined || value === null || value === "") return null;
  return oneOf(value, field, options);
}

export function numericId(value: unknown, field = "ID"): number {
  const text = String(value);
  if (!/^[1-9]\d*$/.test(text) || !Number.isSafeInteger(Number(text)))
    throw new HttpError(400, `${field}는 양의 정수여야 합니다.`);
  return Number(text);
}

export function integerIn(value: unknown, field: string, min: number, max: number): number {
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max)
    throw new HttpError(400, `'${field}'은(는) ${min}~${max} 사이의 정수여야 합니다.`);
  return n;
}

export function numberField(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new HttpError(400, `'${field}' 값이 올바르지 않습니다.`);
  return value;
}

export function stringList(value: unknown, field: string, maxItems = 10, maxLength = 100): string[] {
  if (value === undefined || value === null) return [];
  if (
    !Array.isArray(value) ||
    value.length > maxItems ||
    value.some((item) => typeof item !== "string" || item.trim().length > maxLength)
  )
    throw new HttpError(400, `'${field}'은(는) 문자열 배열이어야 합니다.`);
  return value.map((item: string) => item.trim()).filter(Boolean);
}
