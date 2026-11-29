import 'reflect-metadata';
import {
  ClassConstructor,
  plainToInstance,
  Transform,
} from 'class-transformer';
import { validateSync, ValidationError } from 'class-validator';

export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

export const TrimOptional = () =>
  Transform(({ value }: { value: unknown }) => {
    if (value === null || value === undefined) return undefined;
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  });

export const TrimmedList = () =>
  Transform(({ value }: { value: unknown }) => {
    if (value === null || value === undefined) return [];
    if (!Array.isArray(value)) return value;
    return value
      .map((v: unknown) => (typeof v === 'string' ? v.trim() : v))
      .filter((v: unknown) => v !== '');
  });

export const NullAsMissing = () =>
  Transform(({ value }: { value: unknown }) =>
    value === null ? undefined : value,
  );

export function comparableText(text: string): string {
  return (text ?? '').replace(/[\s\p{P}\p{S}]/gu, '');
}

export type LlmOutputIssueKind = 'tooLong' | 'malformed';

export interface LlmOutputIssue {
  path: string;
  constraint: string;
  kind: LlmOutputIssueKind;
}

export type LlmOutputValidation<T> =
  | { ok: true; value: T }
  | { ok: false; kind: LlmOutputIssueKind; issues: LlmOutputIssue[] };

const TOO_LONG_CONSTRAINTS = new Set(['maxLength', 'arrayMaxSize']);

export function parseLlmOutput<T extends object>(
  cls: ClassConstructor<T>,
  raw: unknown,
): { dto: T | null; issues: LlmOutputIssue[] } {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      dto: null,
      issues: [{ path: '(root)', constraint: 'isObject', kind: 'malformed' }],
    };
  }
  const dto = plainToInstance(cls, raw);
  const errors = validateSync(dto, {
    whitelist: true,
    forbidUnknownValues: true,
  });
  return { dto, issues: flattenErrors(errors) };
}

export function toValidation<T>(
  value: T,
  issues: LlmOutputIssue[],
): LlmOutputValidation<T> {
  if (issues.length === 0) return { ok: true, value };
  const kind = issues.some((i) => i.kind === 'malformed')
    ? 'malformed'
    : 'tooLong';
  return { ok: false, kind, issues };
}

function flattenErrors(
  errors: ValidationError[],
  parent = '',
): LlmOutputIssue[] {
  const out: LlmOutputIssue[] = [];
  for (const e of errors) {
    const path = /^\d+$/.test(e.property)
      ? `${parent}[${e.property}]`
      : parent
        ? `${parent}.${e.property}`
        : e.property;
    for (const constraint of Object.keys(e.constraints ?? {})) {
      out.push({
        path,
        constraint,
        kind: TOO_LONG_CONSTRAINTS.has(constraint) ? 'tooLong' : 'malformed',
      });
    }
    if (e.children?.length) out.push(...flattenErrors(e.children, path));
  }
  return out;
}
