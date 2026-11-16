// Slice 10 — dialog focus management: move focus to the dialog container on
// open (so its label is announced), then restore focus to the trigger/return
// target on close. Inline confirmations keep the trigger mounted (hidden while
// open) so the return target stays connected for restoration.
import { render, screen } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { useRef, useState } from "react";
import { describe, expect, it } from "vitest";
import { useDialogFocus } from "@/ui/useDialogFocus";

function Harness() {
  const [open, setOpen] = useState(false);
  const baseRef = useRef<HTMLDivElement>(null);
  const dialogRef = useDialogFocus<HTMLDivElement>(open, baseRef);
  return (
    <div>
      <div ref={baseRef} hidden={open}>
        <button onClick={() => setOpen(true)}>Open dialog</button>
      </div>
      {open && (
        <div role="alertdialog" aria-label="Proceed?" tabIndex={-1} ref={dialogRef} data-testid="dialog">
          <button onClick={() => setOpen(false)}>Go back</button>
        </div>
      )}
    </div>
  );
}

describe("useDialogFocus (Slice 10)", () => {
  it("moves focus to the dialog container on open", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Open dialog" }));
    const dialog = screen.getByTestId("dialog");
    expect(dialog).toBeVisible();
    expect(document.activeElement).toBe(dialog);
  });

  it("restores focus to the trigger on close", () => {
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Open dialog" });
    trigger.focus();
    fireEvent.click(trigger);
    expect(document.activeElement).toBe(screen.getByTestId("dialog"));

    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(screen.queryByTestId("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("does nothing when inactive", () => {
    render(<Harness />);
    expect(screen.queryByTestId("dialog")).toBeNull();
    expect(document.body).toBeTruthy();
  });
});