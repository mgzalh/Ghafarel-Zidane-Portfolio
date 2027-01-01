import { proxyToBackend } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function forward(
  request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  return proxyToBackend(request, `/api/${path.join('/')}`);
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const DELETE = forward;
export const OPTIONS = forward;
