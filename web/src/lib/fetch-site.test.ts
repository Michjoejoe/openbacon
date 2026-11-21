import { describe, expect, it } from "vitest";
import { extractText, isPrivateAddress, normaliseUrl, SiteError } from "./fetch-site";

describe("isPrivateAddress", () => {
  it("blocks internal and special addresses", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1"]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
  });

  it("allows public addresses", () => {
    for (const ip of ["8.8.8.8", "151.101.1.69", "172.32.0.1", "2a00:1450:4001::200e"]) expect(isPrivateAddress(ip), ip).toBe(false);
  });
});

describe("normaliseUrl", () => {
  it("adds https and keeps a normal address", () => {
    expect(normaliseUrl("example.com").toString()).toBe("https://example.com/");
  });

  it("refuses anything that isn't a plain public web address", () => {
    for (const bad of ["ftp://example.com", "http://example.com:8080", "https://user:pw@example.com", "localhost", "intranet.local", "not a url"]) {
      expect(() => normaliseUrl(bad), bad).toThrow(SiteError);
    }
  });
});

describe("extractText", () => {
  it("keeps the words people see and drops scripts and markup", () => {
    const page = `<html><head><title>Acme &amp; Co</title><meta name="description" content="We ship parts"></head>
      <body><script>alert('x')</script><style>p{}</style><h1>Hello</h1><p>World</p><!-- hidden --></body></html>`;
    expect(extractText(page)).toEqual({ title: "Acme & Co", description: "We ship parts", text: "Acme & Co Hello World" });
  });
});
