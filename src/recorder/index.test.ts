import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
  delete (window as Window & { umami?: unknown }).umami;
  delete (document as Document & { currentScript?: HTMLScriptElement | null }).currentScript;
  delete (document as Document & { readyState?: DocumentReadyState }).readyState;
  vi.unstubAllGlobals();
  vi.resetModules();
});

test('sends heatmap urls without the query string or fragment', async () => {
  const script = document.createElement('script');
  script.src = 'https://analytics.example.com/recorder.js';
  script.dataset.websiteId = 'website-id';

  Object.defineProperties(document, {
    currentScript: { configurable: true, value: script },
    readyState: { configurable: true, value: 'complete' },
  });
  Object.assign(window, { umami: { getSession: () => ({ cache: 'cache-token' }) } });
  history.replaceState(null, '', '/recovery-links/1?signature=secret#token');

  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ enabled: true, heatmapEnabled: true, heatmapSampleRate: 1 }),
  });
  vi.stubGlobal('fetch', fetchMock);

  const listen = vi.spyOn(document, 'addEventListener');
  await import('./index');
  await vi.waitFor(() => expect(listen.mock.calls.some(([type]) => type === 'click')).toBe(true));

  const onClick = listen.mock.calls.find(([type]) => type === 'click')?.[1] as (e: unknown) => void;
  for (let i = 0; i < 20; i++) {
    onClick({
      isTrusted: true,
      button: 0,
      clientX: 5,
      clientY: 5,
      pageX: 5,
      pageY: 5,
      target: document.body,
    });
  }

  const sent = fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');
  expect(sent.length).toBeGreaterThan(0);

  const events = sent.flatMap(([, init]) => JSON.parse(init.body).payload.events);
  expect(new Set(events.map((e: { type: string }) => e.type))).toContain('click');
  for (const event of events) {
    expect(new URL(event.url).pathname).toBe('/recovery-links/1');
    expect(event.url).not.toMatch(/[?#]|secret|token/);
  }
});
