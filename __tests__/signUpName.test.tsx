import { act, renderHook } from "@testing-library/react-native";
import { createUserWithEmailAndPassword, updateProfile, validatePassword } from "firebase/auth";

import { useAuthViewModel } from "@/features/auth/viewmodels/useAuthViewModel";

const mockRefreshUser = jest.fn();

jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), canDismiss: () => false, dismissAll: jest.fn() },
  useLocalSearchParams: () => ({ mode: "signup" }),
}));
jest.mock("@/features/auth/viewmodels/AuthProvider", () => ({
  useAuthSession: () => ({ user: null, error: null, refreshUser: mockRefreshUser }),
}));
jest.mock("@/core/firebase/client", () => ({ getFirebaseAuth: () => ({}) }));
jest.mock("@/features/auth/model/GoogleSignInService", () => ({}));
jest.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: jest.fn(),
  updateProfile: jest.fn(),
  validatePassword: jest.fn(),
}));

const create = createUserWithEmailAndPassword as jest.Mock;
const rename = updateProfile as jest.Mock;
let user: { uid: string; email: string; displayName: string | null; metadata: object };

beforeEach(() => {
  jest.clearAllMocks();
  user = { uid: "u1", email: "ada@example.com", displayName: null, metadata: {} };
  (validatePassword as jest.Mock).mockResolvedValue({ isValid: true });
  create.mockImplementation(async () => ({ user }));
  rename.mockImplementation(async (target, change) => Object.assign(target, change));
});

async function signUp(name: string) {
  const { result } = await renderHook(() => useAuthViewModel());
  await act(async () => {
    result.current.setField("name", name);
    result.current.setField("email", "ada@example.com");
    result.current.setField("password", "orbit-123");
    result.current.setField("confirmPassword", "orbit-123");
  });
  await act(async () => result.current.submit());
  return result;
}

it("saves the name on the new account and hands the named user to the session", async () => {
  await signUp("  Ada Lovelace ");

  expect(rename).toHaveBeenCalledWith(user, { displayName: "Ada Lovelace" });
  expect(mockRefreshUser).toHaveBeenCalledWith(
    expect.objectContaining({ uid: "u1", displayName: "Ada Lovelace" }),
  );
});

it("creates no account without a name", async () => {
  const result = await signUp("");

  expect(result.current.errors.name).toBe("Your name cannot be empty.");
  expect(create).not.toHaveBeenCalled();
});

it("still signs up when only the name could not be saved", async () => {
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  rename.mockRejectedValue(new Error("offline"));

  const result = await signUp("Ada");

  expect(result.current.error).toBeNull();
  expect(mockRefreshUser).toHaveBeenCalledWith(expect.objectContaining({ displayName: null }));
  warn.mockRestore();
});
