import { describe, it, expect, beforeEach } from 'vitest';
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { mockInvoke, resetSupabaseMocks } from '@/test/mocks/supabase';
import { EdgeFunctionError, invokeEdgeFunction } from './edgeFunctionClient';

describe('invokeEdgeFunction', () => {
  beforeEach(() => {
    resetSupabaseMocks();
  });

  it('sends the body and gives the answer', async () => {
    mockInvoke.mockResolvedValue({ data: { ok: true }, error: null });

    await expect(invokeEdgeFunction('garden-achievements', { action: 'evaluate' })).resolves.toEqual({ ok: true });
    expect(mockInvoke).toHaveBeenCalledWith('garden-achievements', { body: { action: 'evaluate' } });
  });

  it('gives a list answer as it is', async () => {
    mockInvoke.mockResolvedValue({ data: [{ key: 'a' }], error: null });

    await expect(invokeEdgeFunction('garden-achievements', {})).resolves.toEqual([{ key: 'a' }]);
  });

  it('throws the code from the body of a failed answer, with its status', async () => {
    const response = new Response(JSON.stringify({ error: 'invalid_chat_id' }), { status: 400 });
    mockInvoke.mockResolvedValue({ data: null, error: new FunctionsHttpError(response) });

    const error = await invokeEdgeFunction('telegram-chat-lookup', { chatId: 'x' }).catch((caught) => caught);
    expect(error).toBeInstanceOf(EdgeFunctionError);
    expect(error).toMatchObject({
      message: 'invalid_chat_id',
      code: 'invalid_chat_id',
      status: 400,
      functionName: 'telegram-chat-lookup',
    });
  });

  it('falls back to the client message when the failed answer has no error code', async () => {
    const response = new Response('Bad gateway', { status: 502 });
    const httpError = new FunctionsHttpError(response);
    mockInvoke.mockResolvedValue({ data: null, error: httpError });

    await expect(invokeEdgeFunction('plant-species-detail', {})).rejects.toMatchObject({
      code: httpError.message,
      status: 502,
    });
  });

  it('throws with no status when no answer arrived', async () => {
    const fetchError = new FunctionsFetchError(new TypeError('Failed to fetch'));
    mockInvoke.mockResolvedValue({ data: null, error: fetchError });

    await expect(invokeEdgeFunction('garden-expeditions', {})).rejects.toMatchObject({
      code: fetchError.message,
      status: null,
    });
  });

  it('throws the error field of an answer that arrived as a success', async () => {
    mockInvoke.mockResolvedValue({ data: { error: 'bot_not_in_chat' }, error: null });

    await expect(invokeEdgeFunction('telegram-chat-lookup', {})).rejects.toMatchObject({
      code: 'bot_not_in_chat',
      status: 200,
    });
  });
});
