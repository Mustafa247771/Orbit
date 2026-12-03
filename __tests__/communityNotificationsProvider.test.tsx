import { act, renderHook } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import { enqueueNotificationUpdate, notificationsAllowed, presentNotification } from "@/core/notifications/NotificationService";
import {
  clearNotifications,
  listenNotifications,
  markNotificationsRead,
} from "@/features/community/model/FirestoreNotificationRepository";
import type { CommunityNotification } from "@/features/community/model/notificationTypes";
import {
  CommunityNotificationsProvider,
  useCommunityNotifications,
} from "@/features/community/viewmodels/CommunityNotificationsProvider";

const ALL_ON = {
  passAlerts: true,
  launchReminders: true,
  dailyPicture: true,
  badges: true,
  communityLikes: true,
  communityComments: true,
  communityFollows: true,
};

let mockUser: { uid: string } | null = null;
let mockNotifications: typeof ALL_ON | null = null;

jest.mock("@/features/auth/viewmodels/AuthProvider", () => ({
  useAuthSession: () => ({ user: mockUser }),
}));
jest.mock("@/features/profile/viewmodels/ProfileProvider", () => ({
  useAccountProfile: () => ({
    profile: mockNotifications && { settings: { notifications: mockNotifications } },
  }),
}));
jest.mock("@/features/community/model/FirestoreNotificationRepository", () => ({
  listenNotifications: jest.fn(),
  markNotificationsRead: jest.fn(),
  clearNotifications: jest.fn(),
}));
jest.mock("@/core/notifications/NotificationService", () => ({
  enqueueNotificationUpdate: jest.fn((task: () => Promise<void>) => task()),
  notificationsAllowed: jest.fn(),
  presentNotification: jest.fn(),
}));

type Listener = {
  uid: string;
  onChange: (items: CommunityNotification[]) => void;
  onError: (error: unknown) => void;
  unsubscribe: jest.Mock;
};

let listeners: Listener[] = [];
const latest = () => listeners[listeners.length - 1];

const actor = { uid: "sam", name: "Sam", initials: "S" };
const alert = (
  id: string,
  type: CommunityNotification["type"],
  createdAt: number,
  read = false,
): CommunityNotification => ({
  id,
  type,
  actor,
  postId: type === "follow" ? null : "p1",
  objectName: type === "follow" ? null : "Moon",
  createdAt,
  read,
});
const star = (id: string, createdAt: number, read?: boolean) => alert(id, "star", createdAt, read);
const comment = (id: string, createdAt: number, read?: boolean) => alert(id, "comment", createdAt, read);
const follow = (id: string, createdAt: number, read?: boolean) => alert(id, "follow", createdAt, read);

const mount = () =>
  renderHook(() => useCommunityNotifications(), { wrapper: CommunityNotificationsProvider });
const deliver = (items: CommunityNotification[]) =>
  act(async () => {
    latest().onChange(items);
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { uid: "me" };
  mockNotifications = { ...ALL_ON };
  listeners = [];
  (listenNotifications as jest.Mock).mockImplementation(
    (uid: string, onChange: Listener["onChange"], onError: Listener["onError"]) => {
      const unsubscribe = jest.fn();
      listeners.push({ uid, onChange, onError, unsubscribe });
      return unsubscribe;
    },
  );
  (notificationsAllowed as jest.Mock).mockResolvedValue(true);
  (presentNotification as jest.Mock).mockResolvedValue(undefined);
  (markNotificationsRead as jest.Mock).mockResolvedValue(undefined);
  (clearNotifications as jest.Mock).mockResolvedValue(undefined);
});

describe("listening", () => {
  it("does nothing for a guest", async () => {
    mockUser = null;
    const { result } = await mount();

    expect(listenNotifications).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ items: [], unreadCount: 0, loading: false, error: null });
  });

  it("waits for the settings, then listens to the signed-in inbox", async () => {
    mockNotifications = null;
    const { result, rerender } = await mount();
    expect(listenNotifications).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(true);

    mockNotifications = { ...ALL_ON };
    await rerender({});

    expect(listenNotifications).toHaveBeenCalledTimes(1);
    expect((listenNotifications as jest.Mock).mock.calls[0][0]).toBe("me");
  });

  it("is loading until the first snapshot, then lists it with the unread count", async () => {
    const { result } = await mount();
    expect(result.current.loading).toBe(true);

    await deliver([follow("f", 30), comment("c", 20, true), star("s", 10)]);

    expect(result.current.loading).toBe(false);
    expect(result.current.items.map((item) => item.id)).toEqual(["f", "c", "s"]);
    expect(result.current.unreadCount).toBe(2);
  });

  it("stops listening when the observer signs out", async () => {
    const { rerender } = await mount();
    const first = latest();

    mockUser = null;
    await rerender({});

    expect(first.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("never shows the previous account's inbox to the next one", async () => {
    const { result, rerender } = await mount();
    await deliver([star("s", 10)]);
    expect(result.current.items).toHaveLength(1);

    mockUser = { uid: "other" };
    await rerender({});

    expect(result.current.items).toEqual([]);
    expect(result.current.loading).toBe(true);
    expect(latest().uid).toBe("other");
  });
});

describe("the kinds the user switched off", () => {
  const snapshot = [follow("f", 30), comment("c", 20), star("s", 10)];

  it.each([
    ["communityLikes", ["f", "c"]],
    ["communityComments", ["f", "s"]],
    ["communityFollows", ["c", "s"]],
  ] as const)("%s off hides that kind from the list and the count", async (key, shown) => {
    mockNotifications = { ...ALL_ON, [key]: false };
    const { result } = await mount();

    await deliver(snapshot);

    expect(result.current.items.map((item) => item.id)).toEqual(shown);
    expect(result.current.unreadCount).toBe(2);
  });

  it("switching one off keeps the listener and hides the kind at once", async () => {
    const { result, rerender } = await mount();
    await deliver(snapshot);
    expect(result.current.unreadCount).toBe(3);

    mockNotifications = { ...ALL_ON, communityComments: false };
    await rerender({});

    expect(listenNotifications).toHaveBeenCalledTimes(1);
    expect(result.current.items.map((item) => item.id)).toEqual(["f", "s"]);
    expect(result.current.unreadCount).toBe(2);
  });
});

describe("local alerts", () => {
  const flush = () => act(async () => {});

  it("stays silent for the inbox that was already there", async () => {
    await mount();

    await deliver([star("s", 10), follow("f", 20)]);
    await flush();

    expect(presentNotification).not.toHaveBeenCalled();
  });

  it("shows exactly one alert for an alert that arrives later", async () => {
    await mount();
    await deliver([star("s", 10)]);

    await deliver([comment("c", 20), star("s", 10)]);
    await deliver([comment("c", 20), star("s", 10)]);
    await deliver([comment("c", 20, true), star("s", 10)]);
    await flush();

    expect(enqueueNotificationUpdate).toHaveBeenCalledTimes(1);
    expect(presentNotification).toHaveBeenCalledTimes(1);
    expect(presentNotification).toHaveBeenCalledWith({
      id: "orbit:community:c",
      title: "Orbit",
      body: "Sam commented on your Moon sighting",
      href: "/community",
    });
  });

  it("shows one alert per arrival in a batch, and none for one already read", async () => {
    await mount();
    await deliver([]);

    await deliver([follow("f", 30), comment("c", 20, true), star("s", 10)]);
    await flush();

    expect(
      (presentNotification as jest.Mock).mock.calls.map(([alert]) => alert.id),
    ).toEqual(["orbit:community:f", "orbit:community:s"]);
  });

  it("raises none for a kind that is switched off, now or after switching it on", async () => {
    mockNotifications = { ...ALL_ON, communityComments: false };
    const { rerender } = await mount();
    await deliver([star("s", 10)]);

    await deliver([comment("c", 20), star("s", 10)]);
    await flush();
    expect(presentNotification).not.toHaveBeenCalled();

    mockNotifications = { ...ALL_ON };
    await rerender({});
    await deliver([comment("c", 20), star("s", 10)]);
    await flush();
    expect(presentNotification).not.toHaveBeenCalled();

    await deliver([follow("f", 30), comment("c", 20), star("s", 10)]);
    await flush();
    expect(presentNotification).toHaveBeenCalledTimes(1);
  });

  it("does not show an alert without notification permission", async () => {
    (notificationsAllowed as jest.Mock).mockResolvedValue(false);
    await mount();
    await deliver([]);

    await deliver([star("s", 10)]);
    await flush();

    expect(notificationsAllowed).toHaveBeenCalledTimes(1);
    expect(presentNotification).not.toHaveBeenCalled();
  });

  it("does not turn a failed alert into an error", async () => {
    (presentNotification as jest.Mock).mockRejectedValue(new Error("no channel"));
    const { result } = await mount();
    await deliver([]);

    await deliver([star("s", 10)]);
    await flush();

    expect(presentNotification).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeNull();
    expect(result.current.items).toHaveLength(1);
  });

  it("does not repeat alerts for a new sign-in's existing inbox", async () => {
    const { rerender } = await mount();
    await deliver([]);

    mockUser = { uid: "other" };
    await rerender({});
    await deliver([star("s", 10), follow("f", 20)]);
    await flush();

    expect(presentNotification).not.toHaveBeenCalled();
  });
});

describe("failures", () => {
  it("reads a refused inbox as not set up, quietly", async () => {
    const { result } = await mount();

    await act(async () => {
      latest().onError({ code: "permission-denied" });
    });

    expect(result.current).toMatchObject({
      items: [],
      unreadCount: 0,
      loading: false,
      error: "Notifications are not set up yet. Try again later.",
    });
  });

  it("clears the error when a snapshot arrives after all", async () => {
    const { result } = await mount();
    await act(async () => {
      latest().onError({ code: "unavailable" });
    });
    expect(result.current.error).toMatch(/connection/);

    await deliver([star("s", 10)]);

    expect(result.current.error).toBeNull();
  });
});

describe("recovering from a refused inbox", () => {
  let appStateHandlers: ((state: AppStateStatus) => void)[];
  const comeBack = () =>
    act(async () => {
      appStateHandlers.forEach((handler) => handler("active"));
    });

  beforeEach(() => {
    appStateHandlers = [];
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
      appStateHandlers.push(handler);
      return { remove: () => appStateHandlers.splice(appStateHandlers.indexOf(handler), 1) };
    });
  });
  afterEach(() => jest.restoreAllMocks());

  it("listens again when the app comes back, and the old inbox raises no alerts", async () => {
    const { result } = await mount();
    await act(async () => {
      latest().onError({ code: "permission-denied" });
    });
    expect(listenNotifications).toHaveBeenCalledTimes(1);

    await comeBack();
    expect(listenNotifications).toHaveBeenCalledTimes(2);
    await deliver([star("s", 10), follow("f", 20)]);
    await act(async () => {});

    expect(result.current.error).toBeNull();
    expect(result.current.items).toHaveLength(2);
    expect(presentNotification).not.toHaveBeenCalled();
  });

  it("does not listen again on foreground while the inbox works", async () => {
    await mount();
    await deliver([star("s", 10)]);

    await comeBack();

    expect(appStateHandlers).toHaveLength(0);
    expect(listenNotifications).toHaveBeenCalledTimes(1);
  });
});

describe("marking and clearing", () => {
  const snapshot = [follow("f", 30), comment("c", 20), star("s", 10, true), star("s2", 5)];

  it("marks the shown unread alerts read, never a hidden kind", async () => {
    mockNotifications = { ...ALL_ON, communityComments: false };
    const { result } = await mount();
    await deliver(snapshot);

    await act(async () => result.current.markAllRead());

    expect(markNotificationsRead).toHaveBeenCalledTimes(1);
    expect(markNotificationsRead).toHaveBeenCalledWith("me", ["f", "s2"]);
  });

  it("writes nothing when nothing is unread", async () => {
    const { result } = await mount();
    await deliver([star("s", 10, true)]);

    await act(async () => result.current.markAllRead());
    await act(async () => result.current.markRead([]));
    await act(async () => result.current.clear([]));

    expect(markNotificationsRead).not.toHaveBeenCalled();
    expect(clearNotifications).not.toHaveBeenCalled();
  });

  it("clears one alert, and every shown alert but not a hidden kind", async () => {
    mockNotifications = { ...ALL_ON, communityLikes: false };
    const { result } = await mount();
    await deliver(snapshot);

    await act(async () => result.current.clear(["f"]));
    expect(clearNotifications).toHaveBeenLastCalledWith("me", ["f"]);

    await act(async () => result.current.clearAll());
    expect(clearNotifications).toHaveBeenLastCalledWith("me", ["f", "c"]);
  });

  it("shows a short error when a write fails, and no crash", async () => {
    (clearNotifications as jest.Mock).mockRejectedValue({ code: "unavailable" });
    const { result } = await mount();
    await deliver(snapshot);

    await act(async () => result.current.clear(["f"]));

    expect(result.current.error).toMatch(/connection/);
    expect(result.current.items).toHaveLength(4);

    (clearNotifications as jest.Mock).mockResolvedValue(undefined);
    await act(async () => result.current.clear(["f"]));
    expect(result.current.error).toBeNull();
  });

  it("does nothing for a guest", async () => {
    mockUser = null;
    const { result } = await mount();

    await act(async () => result.current.markRead(["f"]));
    await act(async () => result.current.clear(["f"]));

    expect(markNotificationsRead).not.toHaveBeenCalled();
    expect(clearNotifications).not.toHaveBeenCalled();
  });
});
