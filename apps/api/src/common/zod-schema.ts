import { applyDecorators } from '@nestjs/common';
import { ApiCookieAuth, ApiExtension, ApiQuery, ApiResponse, type SchemaObject } from '@nestjs/swagger';
import { z } from 'zod';

// A @mvp/shared zod schema as an OpenAPI 3.0 schema for `@ApiBody({ schema })`, `@ApiOkResponse({ schema })` and the like.
// Pass io 'input' for what a client sends (transforms and defaults are not applied), 'output' (default) for what the API returns.
export function zodSchema(schema: z.ZodType, io: 'input' | 'output' = 'output'): SchemaObject {
  const json: Record<string, unknown> = z.toJSONSchema(schema, { target: 'openapi-3.0', io });
  delete json.$schema;
  return json as SchemaObject;
}

// Nest's own error body, which every `throw new XException()` produces; `message` is a list when a body failed validation.
const ERROR_BODY: SchemaObject = {
  type: 'object',
  properties: { statusCode: { type: 'integer' }, error: { type: 'string' }, message: { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] } },
  required: ['statusCode', 'message'],
};
const ERROR_TEXT: Record<number, string> = {
  400: 'Bad request: the body, query or a header failed validation',
  401: 'No valid session',
  403: 'Signed in, but not allowed: not an Admin, or a Guest where an account is needed',
  404: 'Not found',
  409: 'The resource is in a state that refuses this',
  429: 'Too many requests from this client; wait and retry',
  502: 'The payment gateway failed; retry',
};

// The error statuses a route can answer, as Nest's error body. A status that needs its own body is documented with its own decorator.
export const ApiErrors = (...statuses: (keyof typeof ERROR_TEXT)[]) =>
  applyDecorators(...statuses.map((status) => ApiResponse({ status: Number(status), description: ERROR_TEXT[status], schema: ERROR_BODY })));

// A route that needs a signed-in session (the Better Auth cookie).
export const ApiSession = () => applyDecorators(ApiCookieAuth(), ApiErrors(401));
// An Admin-only route: a session whose user is an Admin.
export const ApiAdmin = () => applyDecorators(ApiCookieAuth(), ApiExtension('x-admin-only', true), ApiErrors(401, 403));

// One `@ApiQuery` per field of a zod object schema.
export function ApiQueryOf(schema: z.ZodObject) {
  const { properties = {}, required = [] } = zodSchema(schema, 'input');
  return applyDecorators(
    ...Object.entries(properties).map(([name, prop]) => ApiQuery({ name, required: required.includes(name), schema: prop as SchemaObject })),
  );
}
