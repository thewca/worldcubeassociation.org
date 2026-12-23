import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "@/components/ui/provider";
import { DNF_VALUE } from "@/lib/wca/wcif/attempts";
import { TimeField } from "./AttemptResultField";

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

  it("shows the parent's value again when it rejects the entered time", () => {
    render(
      <Provider>
        <TimeField value={DNF_VALUE} onChange={vi.fn()} />
      </Provider>,
    );

    const input = screen.getByDisplayValue<HTMLInputElement>("DNF");
    fireEvent.change(input, { target: { value: "33000" } });
    fireEvent.blur(input);

    expect(input.value).toBe("DNF");
  });
});
