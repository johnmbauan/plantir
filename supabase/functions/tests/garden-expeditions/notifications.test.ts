import { afterEach, beforeEach, describe, it } from "jsr:@std/testing/bdd";
import { assertEquals } from "jsr:@std/assert";
import { assertSpyCalls, stub } from "jsr:@std/testing/mock";
import {
  persistBondLevelNotification,
  persistReturnNotification,
  sendExternalReturnNotice,
} from "../../garden-expeditions/notifications.ts";
import { createFakeSupabaseClient } from "../utils/fake_supabase.ts";
import { stubEnv } from "../utils/supabase_env.ts";

const USER_ID = "user-1";

const BROADCAST_ENV = {
  SUPABASE_URL: "https://test.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
};

const adminEmpty = () => createFakeSupabaseClient({ notifications: { data: null } });

/** Builds a notification row as the database returns it after an insert. */
function buildStoredNotification(type: string) {
  return {
    id: "n1",
    type,
    title: "Title",
    body: "Body",
    payload: {},
    created_at: "2026-10-06T00:00:00Z",
  };
}

describe("persistReturnNotification", () => {
  let restoreEnv: () => void;
  beforeEach(() => {
    restoreEnv = stubEnv(BROADCAST_ENV);
  });
  afterEach(() => restoreEnv());

  it("returns quietly on a unique-constraint race", async () => {
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response("{}")));
    using errorStub = stub(console, "error", () => {});
    const admin = createFakeSupabaseClient({
      notifications: { data: null, error: { message: "dup", code: "23505" } },
    });
    await persistReturnNotification(admin as never, USER_ID, "e1", "moss_lane");
    assertSpyCalls(fetchStub, 0);
    assertSpyCalls(errorStub, 0);
  });

  it("logs other insert errors", async () => {
    using errorStub = stub(console, "error", () => {});
    const admin = createFakeSupabaseClient({
      notifications: { data: null, error: { message: "insert failed", code: "400" } },
    });
    await persistReturnNotification(admin as never, USER_ID, "e1", "moss_lane");
    assertEquals(errorStub.calls[0].args, ["Failed to insert expedition return notification:", "insert failed"]);
  });

  it("skips the broadcast when no row is returned", async () => {
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response("{}")));
    await persistReturnNotification(adminEmpty() as never, USER_ID, "e1", "moss_lane");
    assertSpyCalls(fetchStub, 0);
  });

  it("broadcasts the stored row to the user's channel", async () => {
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response("{}")));
    const stored = buildStoredNotification("expedition_returned");
    const admin = createFakeSupabaseClient({ notifications: { data: stored } });
    await persistReturnNotification(admin as never, USER_ID, "e1", "moss_lane");

    assertSpyCalls(fetchStub, 1);
    const [url, init] = fetchStub.calls[0].args as [string, RequestInit];
    assertEquals(url, `${BROADCAST_ENV.SUPABASE_URL}/realtime/v1/api/broadcast`);
    assertEquals(JSON.parse(String(init.body)).messages[0], {
      topic: `user:${USER_ID}`,
      event: "notification_created",
      payload: stored,
      private: true,
    });
  });
});

describe("persistBondLevelNotification", () => {
  let restoreEnv: () => void;
  beforeEach(() => {
    restoreEnv = stubEnv(BROADCAST_ENV);
  });
  afterEach(() => restoreEnv());

  it("logs insert errors", async () => {
    using errorStub = stub(console, "error", () => {});
    const admin = createFakeSupabaseClient({
      notifications: { data: null, error: { message: "insert failed" } },
    });
    await persistBondLevelNotification(admin as never, USER_ID, "hello_my_name_is", 2);
    assertEquals(errorStub.calls[0].args, ["Failed to insert bond notification:", "insert failed"]);
  });

  it("skips the broadcast when no row is returned", async () => {
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response("{}")));
    await persistBondLevelNotification(adminEmpty() as never, USER_ID, "hello_my_name_is", 2);
    assertSpyCalls(fetchStub, 0);
  });

  it("broadcasts the stored row", async () => {
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response("{}")));
    const admin = createFakeSupabaseClient({ notifications: { data: buildStoredNotification("bond_level") } });
    await persistBondLevelNotification(admin as never, USER_ID, "hello_my_name_is", 3);
    assertSpyCalls(fetchStub, 1);
  });
});

describe("sendExternalReturnNotice", () => {
  let restoreEnv: (() => void) | undefined;

  afterEach(() => {
    restoreEnv?.();
    restoreEnv = undefined;
  });

  /** Builds a client whose settings turn every channel on, in the given language. */
  function buildAdminWithEveryChannel(locale: string, email: string | null = "gardener@example.com") {
    return createFakeSupabaseClient(
      {
        notification_settings: {
          data: {
            expedition_notifications_enabled: true,
            telegram_chat_id: "123",
            email_notifications_enabled: true,
            locale,
          },
        },
      },
      { email },
    );
  }

  it("sends nothing when expedition notices are off", async () => {
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response("{}")));
    const admin = createFakeSupabaseClient({ notification_settings: { data: null } });
    await sendExternalReturnNotice(admin as never, USER_ID);
    assertSpyCalls(fetchStub, 0);
  });

  it("skips Telegram and email when their secrets are missing", async () => {
    restoreEnv = stubEnv({ TELEGRAM_BOT_TOKEN: undefined, RESEND_API_KEY: undefined, RESEND_FROM: undefined });
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response("{}")));
    await sendExternalReturnNotice(buildAdminWithEveryChannel("en") as never, USER_ID);
    assertSpyCalls(fetchStub, 0);
  });

  it("sends Telegram and an English email from the RESEND_FROM sender", async () => {
    restoreEnv = stubEnv({
      TELEGRAM_BOT_TOKEN: "tg-token",
      RESEND_API_KEY: "re-key",
      RESEND_FROM: "Plantir <from@example.com>",
    });
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response('{"ok":true}')));
    await sendExternalReturnNotice(buildAdminWithEveryChannel("en") as never, USER_ID);

    assertSpyCalls(fetchStub, 2);
    const [telegramUrl, telegramInit] = fetchStub.calls[0].args as [string, RequestInit];
    assertEquals(telegramUrl, "https://api.telegram.org/bottg-token/sendMessage");
    assertEquals(JSON.parse(String(telegramInit.body)), {
      chat_id: "123",
      text: "Your explorers returned with something unusual.",
    });

    const [emailUrl, emailInit] = fetchStub.calls[1].args as [string, RequestInit];
    assertEquals(emailUrl, "https://api.resend.com/emails");
    const email = JSON.parse(String(emailInit.body));
    assertEquals(email.from, "Plantir <from@example.com>");
    assertEquals(email.to, ["gardener@example.com"]);
    assertEquals(email.subject, "Explorers returned");
  });

  it("writes Italian for an Italian account and logs refused sends without throwing", async () => {
    restoreEnv = stubEnv({
      TELEGRAM_BOT_TOKEN: "tg-token",
      RESEND_API_KEY: "re-key",
      RESEND_FROM: "Plantir <from@example.com>",
    });
    using errorStub = stub(console, "error", () => {});
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response("fail", { status: 500 })));
    await sendExternalReturnNotice(buildAdminWithEveryChannel("it") as never, USER_ID);

    const email = JSON.parse(String((fetchStub.calls[1].args[1] as RequestInit).body));
    assertEquals(email.subject, "Tornati dalla missione");
    assertEquals(errorStub.calls.length, 2);
  });

  it("skips email when the user has no address", async () => {
    restoreEnv = stubEnv({ TELEGRAM_BOT_TOKEN: undefined, RESEND_API_KEY: "re-key", RESEND_FROM: "from@example.com" });
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response("{}")));
    await sendExternalReturnNotice(buildAdminWithEveryChannel("en", null) as never, USER_ID);
    assertSpyCalls(fetchStub, 0);
  });

  it("skips email when email notices are off", async () => {
    restoreEnv = stubEnv({ TELEGRAM_BOT_TOKEN: undefined, RESEND_API_KEY: "re-key", RESEND_FROM: "from@example.com" });
    using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(new Response("{}")));
    const admin = createFakeSupabaseClient(
      {
        notification_settings: {
          data: {
            expedition_notifications_enabled: true,
            telegram_chat_id: null,
            email_notifications_enabled: false,
            locale: "en",
          },
        },
      },
      { email: "gardener@example.com" },
    );
    await sendExternalReturnNotice(admin as never, USER_ID);
    assertSpyCalls(fetchStub, 0);
  });
});
