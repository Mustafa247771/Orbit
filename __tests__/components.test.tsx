import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";

import { OpenSettingsButton } from "@/components/ui/OpenSettingsButton";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SettingRow } from "@/components/ui/SettingRow";
import { StateMessage } from "@/components/ui/StateMessage";
import { Toggle } from "@/components/ui/Toggle";
import { CaptionField } from "@/features/sightings/components/CaptionField";

describe("OpenSettingsButton", () => {
  const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
  beforeEach(() => openSettings.mockClear());

  it("opens the system settings when the permission is blocked", async () => {
    await render(<OpenSettingsButton blocked />);

    await fireEvent.press(screen.getByText("Open settings"));

    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  it("shows nothing when the permission can still be asked", async () => {
    await render(<OpenSettingsButton blocked={false} />);

    expect(screen.queryByText("Open settings")).toBeNull();
    expect(openSettings).not.toHaveBeenCalled();
  });
});

describe("Toggle inside a SettingRow", () => {
  it("calls onChange with the opposite value when pressed", async () => {
    const onChange = jest.fn();
    await render(
      <SettingRow label="Pass alerts" hint="Before a visible pass">
        <Toggle label="Pass alerts" value={false} onChange={onChange} />
      </SettingRow>,
    );

    expect(screen.getByText("Before a visible pass")).toBeTruthy();
    await fireEvent.press(screen.getByRole("switch", { name: "Pass alerts" }));

    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe("StateMessage", () => {
  it("retries when Try again is pressed", async () => {
    const onRetry = jest.fn();
    await render(<StateMessage title="No connection" message="Check your network." onRetry={onRetry} />);

    await fireEvent.press(screen.getByText("Try again"));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("hides the retry button when there is nothing to retry", async () => {
    await render(<StateMessage title="Nothing here" />);

    expect(screen.queryByText("Try again")).toBeNull();
  });
});

describe("CaptionField", () => {
  it("shows the character counter and the error text", async () => {
    await render(
      <CaptionField
        value="Bright"
        counter="6/500"
        maxLength={500}
        onChange={jest.fn()}
        error="A caption must be at least 3 characters."
      />,
    );

    expect(screen.getByText("6/500")).toBeTruthy();
    expect(screen.getByText("A caption must be at least 3 characters.")).toBeTruthy();
  });

  it("reports typed text", async () => {
    const onChange = jest.fn();
    await render(
      <CaptionField value="" counter="0/500" maxLength={500} onChange={onChange} error={null} />,
    );

    await fireEvent.changeText(screen.getByLabelText("Observation caption"), "Fast and bright");

    expect(onChange).toHaveBeenCalledWith("Fast and bright");
  });
});

describe("SegmentedControl", () => {
  const options = [
    { value: "km", label: "Kilometres" },
    { value: "mi", label: "Miles" },
  ] as const;

  it("marks the current option and reports a different choice", async () => {
    const onChange = jest.fn();
    await render(<SegmentedControl label="Units" options={options} value="km" onChange={onChange} />);

    expect(screen.getByRole("radio", { name: "Kilometres" })).toBeChecked();
    await fireEvent.press(screen.getByText("Miles"));

    expect(onChange).toHaveBeenCalledWith("mi");
  });

  it("ignores a press on the option that is already selected", async () => {
    const onChange = jest.fn();
    await render(<SegmentedControl label="Units" options={options} value="km" onChange={onChange} />);

    await fireEvent.press(screen.getByText("Kilometres"));

    expect(onChange).not.toHaveBeenCalled();
  });
});
