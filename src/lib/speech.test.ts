import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SPEECH_UNAVAILABLE, useSpeech } from "./speech";

type Fake = { onerror: ((e: { error: string }) => void) | null; onresult: unknown; onend: (() => void) | null; start: () => void; stop: () => void };
let last: Fake | null = null;
class FakeRecognition {
  onerror = null;
  onresult = null;
  onend = null;
  start = vi.fn();
  stop = vi.fn();
  constructor() {
    last = this as unknown as Fake;
  }
}
const w = window as unknown as Record<string, unknown>;
afterEach(() => {
  delete w.webkitSpeechRecognition;
  delete (navigator as unknown as Record<string, unknown>).brave;
});

describe("useSpeech", () => {
  it("hides the mic where there is no API, and in Brave", () => {
    expect(renderHook(() => useSpeech(() => {})).result.current.supported).toBe(false);
    w.webkitSpeechRecognition = FakeRecognition;
    Object.defineProperty(navigator, "brave", { value: {}, configurable: true });
    expect(renderHook(() => useSpeech(() => {})).result.current.supported).toBe(false);
  });
  it("a blocked microphone turns the mic off with a message; silence just stops", () => {
    w.webkitSpeechRecognition = FakeRecognition;
    const { result } = renderHook(() => useSpeech(() => {}));
    expect(result.current.supported).toBe(true);
    act(() => result.current.toggle());
    expect(result.current.listening).toBe(true);
    act(() => last!.onerror!({ error: "no-speech" }));
    expect(result.current).toMatchObject({ listening: false, supported: true, error: null });
    act(() => result.current.toggle());
    act(() => last!.onerror!({ error: "not-allowed" }));
    expect(result.current).toMatchObject({ listening: false, supported: false, error: SPEECH_UNAVAILABLE });
  });
});
