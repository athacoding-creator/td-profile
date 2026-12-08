import { describe, expect, it } from "vitest";
import { calculateDiscountAmount, calculateFinalPrice } from "./shop";

describe("shop product discounts", () => {
  it("calculates percentage discounts and final price", () => {
    expect(calculateDiscountAmount(100000, true, "percentage", 90)).toBe(90000);
    expect(calculateFinalPrice(100000, true, "percentage", 90)).toBe(10000);
  });

  it("calculates fixed discounts and never goes below zero", () => {
    expect(calculateDiscountAmount(100000, true, "fixed", 25000)).toBe(25000);
    expect(calculateFinalPrice(100000, true, "fixed", 25000)).toBe(75000);
    expect(calculateDiscountAmount(100000, true, "fixed", 125000)).toBe(100000);
    expect(calculateFinalPrice(100000, true, "fixed", 125000)).toBe(0);
  });

  it("caps percentage discounts and ignores disabled discounts", () => {
    expect(calculateDiscountAmount(100000, true, "percentage", 150)).toBe(100000);
    expect(calculateFinalPrice(100000, false, "percentage", 90)).toBe(100000);
  });

  it("rounds fractional discount amounts to two decimals", () => {
    expect(calculateDiscountAmount(99999, true, "percentage", 12.5)).toBe(12499.88);
    expect(calculateFinalPrice(99999, true, "percentage", 12.5)).toBe(87499.12);
  });
});
