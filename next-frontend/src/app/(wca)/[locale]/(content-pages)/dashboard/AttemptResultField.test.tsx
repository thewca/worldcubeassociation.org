import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { Provider } from "@/components/ui/provider";
import { SKIPPED_VALUE } from "@/lib/wca/wcif/attempts";
import { MbldField, TimeField } from "./AttemptResultField";

describe("TimeField", () => {
  const renderTimeInput = () => {
    render(
      <Provider>
        <TimeField value={14933} onChange={vi.fn()} />
      </Provider>,
    );

    return screen.getByDisplayValue<HTMLInputElement>("2:29.33");
  };

  const pressArrow = (
    input: HTMLInputElement,
    key: "ArrowLeft" | "ArrowRight",
  ) => {
    const caretBefore = input.selectionStart ?? 0;
    const isNativeMove = fireEvent.keyDown(input, { key });

    // jsdom does not move the caret on arrow keys, so mimic the browser default
    if (isNativeMove) {
      const nextCaret = caretBefore + (key === "ArrowLeft" ? -1 : 1);
      input.setSelectionRange(nextCaret, nextCaret);
    }

    return input.selectionStart;
  };

  it("stops at |2|:2|9|.3|3| when arrowing left", () => {
    const input = renderTimeInput();
    input.setSelectionRange(7, 7);

    const stops = Array.from({ length: 5 }, () =>
      pressArrow(input, "ArrowLeft"),
    );

    expect(stops).toEqual([6, 4, 3, 1, 0]);
  });

  it("stops at |2|:2|9|.3|3| when arrowing right", () => {
    const input = renderTimeInput();
    input.setSelectionRange(0, 0);

    const stops = Array.from({ length: 5 }, () =>
      pressArrow(input, "ArrowRight"),
    );

    expect(stops).toEqual([1, 3, 4, 6, 7]);
  });
});

describe("MbldField", () => {
  function ControlledMbldField() {
    const [value, setValue] = useState(SKIPPED_VALUE);

    return <MbldField value={value} onChange={setValue} />;
  }

  it("selects the prefilled attempted cubes, so that typing replaces them", () => {
    render(<ControlledMbldField />, { wrapper: Provider });

    const [solvedInput, attemptedInput] =
      screen.getAllByRole<HTMLInputElement>("textbox");

    act(() => solvedInput.focus());
    fireEvent.change(solvedInput, { target: { value: "8" } });
    act(() => solvedInput.blur());
    act(() => attemptedInput.focus());

    expect(attemptedInput).toHaveValue("8");
    expect(attemptedInput.selectionStart).toBe(0);
    expect(attemptedInput.selectionEnd).toBe(1);
  });
});
