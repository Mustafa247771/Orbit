import { fireEvent, render, screen } from "@testing-library/react-native";

import { FeaturedArticle } from "@/features/spaceflight/components/FeaturedArticle";
import type { ArticleView } from "@/features/spaceflight/viewmodels/useSpaceflightViewModel";

const article: ArticleView = {
  id: 1,
  title: "Starship flies",
  summary: "A test flight.",
  url: "https://example.com/1",
  imageUrl: null,
  site: "Example",
  publishedAt: "2026-11-20T10:00:00Z",
  meta: "Example · 1h ago",
};

describe("FeaturedArticle", () => {
  it("lets a signed-in reader save the top story without opening it", async () => {
    const onToggleSaved = jest.fn();
    const onOpen = jest.fn();
    await render(
      <FeaturedArticle article={article} onOpen={onOpen} saved={false} onToggleSaved={onToggleSaved} />,
    );

    await fireEvent.press(screen.getByLabelText("Save article"));

    expect(onToggleSaved).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("shows a saved story as saved", async () => {
    await render(
      <FeaturedArticle article={article} onOpen={jest.fn()} saved onToggleSaved={jest.fn()} />,
    );

    expect(screen.getByLabelText("Remove from saved")).toBeTruthy();
  });

  it("offers no bookmark to a guest", async () => {
    await render(<FeaturedArticle article={article} onOpen={jest.fn()} />);

    expect(screen.queryByLabelText("Save article")).toBeNull();
    expect(screen.getByText("Newest")).toBeTruthy();
  });
});
