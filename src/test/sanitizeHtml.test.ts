import { describe, it, expect } from "vitest";
import { sanitizeHtml, sanitizeAdHtml } from "@/lib/sanitizeHtml";

describe("sanitizeHtml", () => {
  it("returns empty string for null or undefined", () => {
    expect(sanitizeHtml(null)).toBe("");
    expect(sanitizeHtml(undefined)).toBe("");
  });

  it("strips script tags and inline event handlers", () => {
    const dirty = '<p onclick="alert(1)">Hello</p><script>alert("xss")</script>';
    const clean = sanitizeHtml(dirty);
    expect(clean).toContain("<p>Hello</p>");
    expect(clean).not.toContain("script");
    expect(clean).not.toContain("onclick");
  });

  it("strips forbidden tags like iframe and form", () => {
    const dirty = '<iframe src="https://evil.com"></iframe><form><input /></form><b>Safe</b>';
    const clean = sanitizeHtml(dirty);
    expect(clean).toContain("<b>Safe</b>");
    expect(clean).not.toContain("iframe");
    expect(clean).not.toContain("form");
  });
});

describe("sanitizeAdHtml", () => {
  it("blocks javascript: URLs in links", () => {
    const dirty = '<a href="javascript:alert(1)">Click</a>';
    const clean = sanitizeAdHtml(dirty);
    expect(clean).not.toContain("javascript:");
  });

  it("allows safe https links and images", () => {
    const dirty = '<a href="https://example.com" target="_blank"><img src="https://example.com/a.png" alt="Ad" /></a>';
    const clean = sanitizeAdHtml(dirty);
    expect(clean).toContain('href="https://example.com"');
    expect(clean).toContain('src="https://example.com/a.png"');
  });
});
