import type { BrowserContext } from '@playwright/test';
import { createAnalysisFetch } from '../src/testing/analysisApiFixture.ts';

export const mockAnalysisApi = async (context: BrowserContext) => {
  const fetch = createAnalysisFetch();
  await context.route('**/api/auth/**', (route) => route.fulfill({ status: 401, json: { error: 'Authentication required' } }));
  await context.route('**/api/analysis/**', async (route) => {
    const request = route.request();
    const response = await fetch(request.url(), { method: request.method(), body: request.postData() ?? undefined });
    await route.fulfill({ status: response.status, contentType: 'application/json', body: await response.text() });
  });
};
