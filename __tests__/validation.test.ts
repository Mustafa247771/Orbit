import { validateAuthForm } from "@/features/auth/model/authValidation";
import { validatePostDraft } from "@/features/community/model/postValidation";
import { validateDisplayName } from "@/features/profile/model/profileValidation";

describe("sighting caption", () => {
  const draft = (caption: string) =>
    ({ caption, objectName: "ISS" }) as Parameters<typeof validatePostDraft>[0];

  it("rejects an empty, too short or too long caption with a friendly message", () => {
    expect(validatePostDraft(draft("   ")).caption).toBe("A caption cannot be empty.");
    expect(validatePostDraft(draft("ab")).caption).toBe("A caption must be at least 3 characters.");
    expect(validatePostDraft(draft("a".repeat(501))).caption).toBe(
      "A caption must be 500 characters or fewer.",
    );
  });

  it("accepts a caption inside the limits", () => {
    expect(validatePostDraft(draft("Bright and fast")).caption).toBeUndefined();
  });
});

describe("display name", () => {
  it("explains what is wrong with the name", () => {
    expect(validateDisplayName("")).toBe("Your name cannot be empty.");
    expect(validateDisplayName("a")).toBe("Your name must be at least 2 characters.");
    expect(validateDisplayName("a".repeat(41))).toBe("Your name must be 40 characters or fewer.");
  });

  it("accepts a normal name", () => {
    expect(validateDisplayName("  Ada Lovelace ")).toBeNull();
  });
});

describe("auth form", () => {
  const fields = { name: "Ada", email: "", password: "", confirmPassword: "" };

  it("asks for a valid email on every form", () => {
    expect(validateAuthForm("login", fields).email).toBe("Enter your email address.");
    expect(validateAuthForm("reset", { ...fields, email: "observer" }).email).toBe(
      "Enter a valid email address.",
    );
  });

  it("asks for a password on login but not on reset", () => {
    const email = "observer@example.com";
    expect(validateAuthForm("login", { ...fields, email }).password).toBe("Enter your password.");
    expect(validateAuthForm("reset", { ...fields, email })).toEqual({});
  });

  it("asks for a name at signup only", () => {
    const filled = {
      name: "  ",
      email: "observer@example.com",
      password: "orbit-123",
      confirmPassword: "orbit-123",
    };
    expect(validateAuthForm("signup", filled).name).toBe("Your name cannot be empty.");
    expect(validateAuthForm("signup", { ...filled, name: "a".repeat(41) }).name).toBe(
      "Your name must be 40 characters or fewer.",
    );
    expect(validateAuthForm("login", filled)).toEqual({});
    expect(validateAuthForm("reset", filled)).toEqual({});
    expect(validateAuthForm("signup", { ...filled, name: "Ada" })).toEqual({});
  });

  it("asks signup to confirm the password and match it", () => {
    const base = {
      name: "Ada",
      email: "observer@example.com",
      password: "orbit-123",
      confirmPassword: "",
    };
    expect(validateAuthForm("signup", base).confirmPassword).toBe("Confirm your password.");
    expect(validateAuthForm("signup", { ...base, confirmPassword: "other" }).confirmPassword).toBe(
      "Your passwords do not match.",
    );
  });
});
