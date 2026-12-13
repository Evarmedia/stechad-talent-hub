import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { NotPublicBadge, PublicJobOption } from "./PublicJobOption";

it("people allowed to publish get the switch; others are told only approved talent see the job", () => {
  const change = vi.fn();
  const { rerender } = render(<PublicJobOption id="p" checked onChange={change} canPublish />);
  fireEvent.click(screen.getByLabelText("Show on your public talent page and job board"));
  expect(change).toHaveBeenCalledWith(false);
  rerender(<PublicJobOption id="p" checked={false} onChange={change} canPublish={false} />);
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  expect(screen.getByText(/Only approved talent in your pool see this job/)).toBeInTheDocument();
});

it("marks jobs that aren't public", () => {
  const { rerender } = render(<NotPublicBadge job={{ show_on_talent_page: false }} />);
  expect(screen.getByText("Not public")).toBeInTheDocument();
  rerender(<NotPublicBadge job={{ show_on_talent_page: true }} />);
  expect(screen.queryByText("Not public")).not.toBeInTheDocument();
});
