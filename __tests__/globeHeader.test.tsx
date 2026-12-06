import { fireEvent, render, screen } from "@testing-library/react-native";

import { GlobeHeader } from "@/features/globe/components/GlobeHeader";

const MESSAGE = "CelesTrak has no newer data yet.";

function header(satelliteError: string | null) {
  return (
    <GlobeHeader
      time="12:00"
      menuOpen={false}
      reduceMotion
      trackedCount={0}
      objectCount={0}
      satelliteStatus="Catalogue unavailable"
      satelliteError={satelliteError}
      refreshing={false}
      onRetry={jest.fn()}
    />
  );
}

const dismiss = () =>
  fireEvent.press(screen.getByRole("button", { name: "Dismiss" }));

describe("GlobeHeader failure card", () => {
  it("hides the message after Dismiss", async () => {
    await render(header(MESSAGE));
    expect(screen.getByText(MESSAGE)).toBeTruthy();

    await dismiss();

    expect(screen.queryByText(MESSAGE)).toBeNull();
    expect(screen.queryByText("Try again")).toBeNull();
  });

  it("stays hidden while the same message keeps arriving", async () => {
    const { rerender } = await render(header(MESSAGE));
    await dismiss();

    await rerender(header(MESSAGE));

    expect(screen.queryByText(MESSAGE)).toBeNull();
  });

  it("shows again for a different message", async () => {
    const { rerender } = await render(header(MESSAGE));
    await dismiss();

    await rerender(header("The download timed out."));

    expect(screen.getByText("The download timed out.")).toBeTruthy();
  });

  it("shows again when a failure returns after the error cleared", async () => {
    const { rerender } = await render(header(MESSAGE));
    await dismiss();

    await rerender(header(null));
    await rerender(header(MESSAGE));

    expect(screen.getByText(MESSAGE)).toBeTruthy();
  });
});
