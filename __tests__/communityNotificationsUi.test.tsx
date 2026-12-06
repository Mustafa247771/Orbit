import { fireEvent, render, screen } from "@testing-library/react-native";

import { CommunityHeader } from "@/features/community/components/CommunityHeader";
import { NotificationsSheet } from "@/features/community/components/NotificationsSheet";
import type { CommunityNotification } from "@/features/community/model/notificationTypes";
import type { NotificationView } from "@/features/community/viewmodels/communityViews";
import { useNotificationsInbox } from "@/features/community/viewmodels/useNotificationsInbox";

const NOW = 1_800_000_000_000;
const MINUTE = 60_000;

const mockInbox = {
  items: [] as CommunityNotification[],
  unreadCount: 0,
  loading: false,
  error: null as string | null,
  markAllRead: jest.fn(),
  markRead: jest.fn(),
  clear: jest.fn(),
  clearAll: jest.fn(),
};

jest.mock("@/features/community/viewmodels/CommunityNotificationsProvider", () => ({
  useCommunityNotifications: () => mockInbox,
}));

const sam = { uid: "sam", name: "Sam", initials: "SM" };
const lee = { uid: "lee", name: "Lee", initials: "LE" };

const view = (
  id: string,
  text: string,
  minutesAgo: number,
  read = false,
  initials = "SM",
): NotificationView => ({
  id,
  type: "star",
  actor: { ...sam, initials },
  postId: "p1",
  objectName: "Moon",
  createdAt: NOW - minutesAgo * MINUTE,
  read,
  text,
  ago: `${minutesAgo}m ago`,
});

const STARRED = "Sam starred your Moon sighting";
const FOLLOWED = "Lee started following you";

const handlers = () => ({
  onClose: jest.fn(),
  onOpen: jest.fn(),
  onMarkAllRead: jest.fn(),
  onClear: jest.fn(),
  onClearAll: jest.fn(),
});

function sheet(
  props: Partial<React.ComponentProps<typeof NotificationsSheet>> = {},
  fns = handlers(),
) {
  return (
    <NotificationsSheet
      visible
      items={[]}
      loading={false}
      error={null}
      {...fns}
      {...props}
    />
  );
}

describe("NotificationsSheet", () => {
  it("opens the post behind a tapped alert", async () => {
    const fns = handlers();
    await render(sheet({ items: [view("a", STARRED, 5)] }, fns));
    await fireEvent.press(screen.getByText(STARRED));
    expect(fns.onOpen).toHaveBeenCalledWith("p1");
  });

  it("lists each alert with its observer, text, age and an unread dot", async () => {
    await render(
      sheet({
        items: [view("a", STARRED, 5), view("b", FOLLOWED, 90, true, "LE")],
      }),
    );

    expect(screen.getByText("Notifications")).toBeTruthy();
    expect(screen.getByText(STARRED)).toBeTruthy();
    expect(screen.getByText(FOLLOWED)).toBeTruthy();
    expect(screen.getByText("5m ago")).toBeTruthy();
    expect(screen.getByText("90m ago")).toBeTruthy();
    expect(screen.getByText("SM")).toBeTruthy();
    expect(screen.getByText("LE")).toBeTruthy();
    expect(screen.getAllByLabelText("Unread")).toHaveLength(1);
  });

  it("is not shown while closed", async () => {
    await render(sheet({ visible: false, items: [view("a", STARRED, 5)] }));

    expect(screen.queryByText(STARRED)).toBeNull();
  });

  it("marks everything read from its header action", async () => {
    const fns = handlers();
    await render(sheet({ items: [view("a", STARRED, 5), view("b", FOLLOWED, 9)] }, fns));

    await fireEvent.press(screen.getByRole("button", { name: "Mark all read" }));

    expect(fns.onMarkAllRead).toHaveBeenCalledTimes(1);
    expect(fns.onClose).not.toHaveBeenCalled();
  });

  it("has nothing to mark once every alert is read", async () => {
    const fns = handlers();
    await render(sheet({ items: [view("a", STARRED, 5, true)] }, fns));

    await fireEvent.press(screen.getByRole("button", { name: "Mark all read" }));

    expect(fns.onMarkAllRead).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Unread")).toBeNull();
  });

  it("removes one alert from its own close button", async () => {
    const fns = handlers();
    await render(sheet({ items: [view("a", STARRED, 5), view("b", FOLLOWED, 9)] }, fns));

    await fireEvent.press(
      screen.getByRole("button", { name: `Remove: ${FOLLOWED}` }),
    );

    expect(fns.onClear).toHaveBeenCalledTimes(1);
    expect(fns.onClear).toHaveBeenCalledWith("b");
  });

  it("clears them all", async () => {
    const fns = handlers();
    await render(sheet({ items: [view("a", STARRED, 5)] }, fns));

    await fireEvent.press(screen.getByRole("button", { name: "Clear all" }));

    expect(fns.onClearAll).toHaveBeenCalledTimes(1);
  });

  it("closes from its close button", async () => {
    const fns = handlers();
    await render(sheet({}, fns));

    await fireEvent.press(
      screen.getByRole("button", { name: "Close notifications" }),
    );

    expect(fns.onClose).toHaveBeenCalledTimes(1);
  });

  it("says so when there is nothing, without the list actions", async () => {
    await render(sheet());

    expect(screen.getByText("No notifications yet")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Mark all read" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
  });

  it("shows the error note instead of the empty state", async () => {
    await render(
      sheet({ error: "Notifications are not set up yet. Try again later." }),
    );

    expect(
      screen.getByText("Notifications are not set up yet. Try again later."),
    ).toBeTruthy();
    expect(screen.queryByText("No notifications yet")).toBeNull();
  });

  it("keeps the list when a write fails", async () => {
    await render(
      sheet({ items: [view("a", STARRED, 5)], error: "Check your connection." }),
    );

    expect(screen.getByText("Check your connection.")).toBeTruthy();
    expect(screen.getByText(STARRED)).toBeTruthy();
  });

  it("shows a loading state before the first snapshot", async () => {
    await render(sheet({ loading: true }));

    expect(screen.getByText("Loading notifications…")).toBeTruthy();
    expect(screen.queryByText("No notifications yet")).toBeNull();
  });

  it("holds a full inbox of fifty", async () => {
    const items = Array.from({ length: 50 }, (_, index) =>
      view(`n${index}`, `Sam starred your sighting ${index}`, index),
    );
    await render(sheet({ items }));

    expect(screen.getAllByLabelText("Unread")).toHaveLength(50);
    expect(screen.getByText("Sam starred your sighting 49")).toBeTruthy();
  });
});

describe("the Community bell", () => {
  const header = (
    props: Partial<React.ComponentProps<typeof CommunityHeader>> = {},
  ) => (
    <CommunityHeader
      subtitle="3 observers active today"
      signedIn
      unreadCount={0}
      onSearch={jest.fn()}
      onOpenNotifications={jest.fn()}
      {...props}
    />
  );

  it("shows the unread count on the bell and in its label", async () => {
    await render(header({ unreadCount: 3 }));

    expect(screen.getByRole("button", { name: "Notifications, 3 unread" })).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
  });

  it.each([
    [9, "9"],
    [10, "9+"],
    [120, "9+"],
  ])("shows %i unread as %s", async (unreadCount, text) => {
    await render(header({ unreadCount }));

    expect(screen.getByText(text)).toBeTruthy();
  });

  it("has no badge when everything is read", async () => {
    await render(header());

    expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();
    expect(screen.queryByText("0")).toBeNull();
  });

  it("opens the notifications", async () => {
    const onOpenNotifications = jest.fn();
    await render(header({ unreadCount: 1, onOpenNotifications }));

    await fireEvent.press(
      screen.getByRole("button", { name: "Notifications, 1 unread" }),
    );

    expect(onOpenNotifications).toHaveBeenCalledTimes(1);
  });

  it("is hidden for a guest, who keeps the observer search", async () => {
    const onSearch = jest.fn();
    await render(header({ signedIn: false, unreadCount: 4, onSearch }));

    expect(screen.queryByRole("button", { name: /^Notifications/ })).toBeNull();
    expect(screen.queryByText("4")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Search observers" }));
    expect(onSearch).toHaveBeenCalledTimes(1);
  });
});

describe("opening and closing the inbox", () => {
  function Harness() {
    const inbox = useNotificationsInbox(NOW);
    return (
      <>
        <CommunityHeader
          subtitle=""
          signedIn
          unreadCount={inbox.unreadCount}
          onSearch={jest.fn()}
          onOpenNotifications={inbox.open}
        />
        <NotificationsSheet
          visible={inbox.visible}
          items={inbox.items}
          loading={inbox.loading}
          error={inbox.error}
          onClose={inbox.close}
          onOpen={jest.fn()}
          onMarkAllRead={inbox.markAllRead}
          onClear={inbox.clear}
          onClearAll={inbox.clearAll}
        />
      </>
    );
  }

  const stored = (
    id: string,
    type: CommunityNotification["type"],
    actor: CommunityNotification["actor"],
    minutesAgo: number,
    read = false,
  ): CommunityNotification => ({
    id,
    type,
    actor,
    postId: type === "follow" ? null : "p1",
    objectName: type === "follow" ? null : "Moon",
    createdAt: NOW - minutesAgo * MINUTE,
    read,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockInbox.items = [
      stored("a", "star", sam, 5),
      stored("b", "follow", lee, 130, true),
    ];
    mockInbox.unreadCount = 1;
    mockInbox.error = null;
  });

  const openBell = () =>
    fireEvent.press(screen.getByRole("button", { name: "Notifications, 1 unread" }));

  it("builds each row's sentence and age, and leaves the unread dot while open", async () => {
    await render(<Harness />);

    await openBell();

    expect(screen.getByText(STARRED)).toBeTruthy();
    expect(screen.getByText(FOLLOWED)).toBeTruthy();
    expect(screen.getByText("5m ago")).toBeTruthy();
    expect(screen.getByText("2h ago")).toBeTruthy();
    expect(screen.getAllByLabelText("Unread")).toHaveLength(1);
    expect(mockInbox.markAllRead).not.toHaveBeenCalled();
  });

  it("marks everything read when it closes", async () => {
    await render(<Harness />);
    await openBell();

    await fireEvent.press(
      screen.getByRole("button", { name: "Close notifications" }),
    );

    expect(mockInbox.markAllRead).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(STARRED)).toBeNull();
  });

  it("clears one alert by its id", async () => {
    await render(<Harness />);
    await openBell();

    await fireEvent.press(
      screen.getByRole("button", { name: `Remove: ${FOLLOWED}` }),
    );

    expect(mockInbox.clear).toHaveBeenCalledWith(["b"]);
    expect(mockInbox.markAllRead).not.toHaveBeenCalled();
  });

  it("clears all and marks all read from the header actions", async () => {
    await render(<Harness />);
    await openBell();

    await fireEvent.press(screen.getByRole("button", { name: "Mark all read" }));
    await fireEvent.press(screen.getByRole("button", { name: "Clear all" }));

    expect(mockInbox.markAllRead).toHaveBeenCalledTimes(1);
    expect(mockInbox.clearAll).toHaveBeenCalledTimes(1);
  });
});
