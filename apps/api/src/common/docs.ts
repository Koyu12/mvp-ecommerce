import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Auth } from '../auth/auth';

// Swagger UI at /docs and the OpenAPI document at /docs-json. Opt-in only: the API image sets no NODE_ENV, so API_DOCS=true is the one switch.
export const docsEnabled = () => process.env.API_DOCS === 'true';

export function setupDocs(app: INestApplication, auth: Auth): void {
  if (!docsEnabled()) return;
  const config = new DocumentBuilder()
    .setTitle('MVP e-commerce API')
    .setDescription('Routes are under /api. Sign in through /api/auth/* to get the session cookie.')
    .addCookieAuth('better-auth.session_token')
    .build();
  const document = SwaggerModule.createDocument(app, config);

  // Better Auth describes its own routes; fold them in under /api/auth. Registered before SwaggerModule.setup so it answers first.
  let merged: Promise<typeof document> | undefined;
  app.use('/docs-json', (_req: unknown, res: { json(body: unknown): void }, next: (error?: unknown) => void) => {
    merged ??= withAuthRoutes(document, auth);
    merged.then(
      (d) => res.json(d),
      (error: unknown) => {
        merged = undefined; // so the next request retries
        next(error);
      },
    );
  });
  SwaggerModule.setup('docs', app, document);
}

// Better Auth tags its routes "Default" and names a bearer scheme this API does not enable; the session cookie is the way in.
async function withAuthRoutes(document: ReturnType<typeof SwaggerModule.createDocument>, auth: Auth) {
  const schema = await (auth.api as unknown as { generateOpenAPISchema(): Promise<typeof document> }).generateOpenAPISchema();
  const paths = Object.entries(schema.paths).map(([path, item]) => [
    `/api/auth${path}`,
    Object.fromEntries(
      Object.entries(item).map(([method, op]) => [method, { ...op, tags: ['Auth'], ...(op.security && { security: [{ cookie: [] }] }) }]),
    ),
  ]);
  return {
    ...document,
    paths: { ...document.paths, ...Object.fromEntries(paths) },
    components: { ...document.components, schemas: { ...document.components?.schemas, ...schema.components?.schemas } },
  };
}
