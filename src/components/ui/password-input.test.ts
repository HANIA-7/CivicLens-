import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PasswordInput } from "./password-input";

function render(props: Record<string, unknown> = {}) {
  return renderToStaticMarkup(
    createElement(PasswordInput, { id: "password", autoComplete: "current-password", ...props }),
  );
}

describe("PasswordInput", () => {
  it("starts hidden and offers a real show button", () => {
    const html = render();
    expect(html).toMatch(/type="password"/);
    expect(html).toMatch(/<button[^>]*type="button"/);
    expect(html).toMatch(/aria-label="Show password"/);
    expect(html).toMatch(/aria-pressed="false"/);
    expect(html).toMatch(/aria-controls="password"/);
    expect(html).toMatch(/title="Show password"/);
  });

  it("keeps the autocomplete value the password manager needs", () => {
    // React 19 writes the attribute in camel case in server markup; browsers
    // read HTML attribute names without case, so the value stays intact.
    expect(render({ autoComplete: "new-password" })).toMatch(/autoComplete="new-password"/);
  });

  it("gives the button a 44 px target", () => {
    const html = render();
    expect(html).toMatch(/h-11 w-11/);
  });
});
