import { act, fireEvent, render, screen } from "@testing-library/react-native";

import ApodScreen from "@/features/apod/screens/ApodScreen";

const mockEntry = (date: string) => ({
  date,
  title: `Picture of ${date}`,
  explanation: "A quiet nebula.",
  kind: "image",
  imageUrl: "https://example.com/small.jpg",
  hdUrl: "https://example.com/large.jpg",
  videoUrl: null,
  thumbnailUrl: null,
  copyright: "Ada Lovelace",
  pageUrl: "https://example.com",
});

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), canGoBack: () => true }),
  useFocusEffect: () => {},
  Link: ({ children }: { children: unknown }) => children,
}));
jest.mock("expo-image", () => ({ Image: () => null }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("@/features/apod/model/apodLoader", () => ({
  loadDay: async (date: string) => ({ entry: mockEntry(date), source: "live", error: null, fallbackFrom: null }),
  loadDates: async (dates: string[]) => dates.map(mockEntry),
}));
jest.mock("@/features/apod/viewmodels/useApodFavorites", () => ({
  useApodFavorites: () => ({
    items: [],
    savedCount: 0,
    loading: false,
    error: null,
    notice: null,
    isSaved: () => false,
    toggle: jest.fn(),
    remove: jest.fn(),
    retry: jest.fn(),
  }),
}));
jest.mock("@/features/apod/viewmodels/useDailyPictureReminder", () => ({ useDailyPictureReminder: () => {} }));
// The full-screen viewer needs the native gesture system.
jest.mock("@/features/apod/components/ApodViewer", () => ({ ApodViewer: () => null }));
jest.mock("@/components/ui/StarryScreen", () => ({
  StarryScreen: ({ children }: { children: unknown }) => children,
}));
jest.mock("@/components/ui/Skeleton", () => ({ Skeleton: () => null }));
jest.mock("@/components/ui/Sheet", () => ({
  Sheet: ({ visible, children }: { visible: boolean; children: unknown }) => (visible ? children : null),
}));

it("draws the picture, its story and the week from the view model", async () => {
  await render(<ApodScreen />);
  await act(async () => {
    for (let i = 0; i < 30; i++) await Promise.resolve();
  });

  expect(screen.getByText(/· Ada Lovelace$/)).toBeTruthy();
  expect(screen.getByText("A quiet nebula.")).toBeTruthy();
  expect(screen.getByText("Credit: Ada Lovelace")).toBeTruthy();
  expect(screen.getByText("0 discoveries")).toBeTruthy();
  expect(screen.getByRole("button", { name: /, today, selected$/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Next day" })).toBeDisabled();

  await fireEvent.press(screen.getByRole("button", { name: "Choose an APOD date" }));
  expect(screen.getByText("Archive begins 1995-06-16")).toBeTruthy();
});
