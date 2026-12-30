import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useAdminDraft } from "./useAdminDraft";

describe("useAdminDraft", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("menyimpan perubahan dan memulihkan draf setelah halaman dipasang ulang", () => {
    const first = renderHook(() => useAdminDraft("user-1", "event", { title: "" }));

    act(() => {
      first.result.current[1]({ title: "Kajian Jumat" });
    });
    expect(first.result.current[0]).toEqual({ title: "Kajian Jumat" });
    first.unmount();

    const reopened = renderHook(() => useAdminDraft("user-1", "event", { title: "" }));
    expect(reopened.result.current[0]).toEqual({ title: "Kajian Jumat" });
    expect(reopened.result.current[3]).toBe(true);
  });

  it("memisahkan draf berdasarkan pengguna dan halaman", () => {
    const eventDraft = renderHook(() => useAdminDraft("user-1", "event", { title: "" }));
    act(() => eventDraft.result.current[1]({ title: "Draft event" }));
    eventDraft.unmount();

    const anotherPage = renderHook(() => useAdminDraft("user-1", "banner", { title: "" }));
    const anotherUser = renderHook(() => useAdminDraft("user-2", "event", { title: "" }));

    expect(anotherPage.result.current[0]).toEqual({ title: "" });
    expect(anotherUser.result.current[0]).toEqual({ title: "" });
  });

  it("menghapus draf ketika diminta", () => {
    const draft = renderHook(() => useAdminDraft("user-1", "event", { title: "" }));
    act(() => draft.result.current[1]({ title: "Draft event" }));
    act(() => draft.result.current[2]());

    expect(window.localStorage.getItem("td-admin-draft:v1:user-1:event")).toBeNull();
  });
});
