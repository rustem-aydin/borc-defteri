import { calculate } from "@/hooks/Usekazaform";

describe("calculate", () => {
  it("returns zero for all vakitler when regular prayer date is before puberty", () => {
    const result = calculate({
      gender: "erkek",
      birthDate: new Date(2000, 0, 1),
      pubertyAge: 15,
      regularPrayerDate: new Date(2010, 0, 1), // before puberty (2015)
      monthlyHayzDays: 0,
      totalNifasDays: 0,
    });

    expect(result).toEqual({
      sabah: 0,
      ogle: 0,
      ikindi: 0,
      aksam: 0,
      yatsi: 0,
      vitir: 0,
    });
  });

  it("returns correct days for male with no exemptions", () => {
    const result = calculate({
      gender: "erkek",
      birthDate: new Date(2000, 0, 1),
      pubertyAge: 12,
      regularPrayerDate: new Date(2020, 0, 1),
      monthlyHayzDays: 0,
      totalNifasDays: 0,
    });

    // From 2012-01-01 to 2020-01-01 = 2922 calendar days (2012 and 2016 leap)
    const expectedDays = 2922;
    expect(result.sabah).toBe(expectedDays);
    expect(result.ogle).toBe(expectedDays);
    expect(result.ikindi).toBe(expectedDays);
    expect(result.aksam).toBe(expectedDays);
    expect(result.yatsi).toBe(expectedDays);
    expect(result.vitir).toBe(expectedDays);
  });

  it("deducts hayz and nifas for female", () => {
    const result = calculate({
      gender: "kadin",
      birthDate: new Date(2000, 0, 1),
      pubertyAge: 12,
      regularPrayerDate: new Date(2020, 0, 1),
      monthlyHayzDays: 7,
      totalNifasDays: 40,
    });

    // Total days: 2922
    // Months: 2922 / 30 = 97.4
    // Hayz deduction: 97.4 * 7 = 681.8 → 682 (rounded)
    // Nifas: 40
    // Result: 2922 - 682 - 40 = 2200
    expect(result.sabah).toBe(2200);
  });

  it("excludes vitir when vitrEnabled is false", () => {
    const result = calculate({
      gender: "erkek",
      birthDate: new Date(2000, 0, 1),
      pubertyAge: 12,
      regularPrayerDate: new Date(2020, 0, 1),
      monthlyHayzDays: 0,
      totalNifasDays: 0,
      vitrEnabled: false,
    });

    expect(result.vitir).toBeUndefined();
    expect(result.sabah).toBeDefined();
  });

  it("includes vitir when vitrEnabled is true", () => {
    const result = calculate({
      gender: "erkek",
      birthDate: new Date(2000, 0, 1),
      pubertyAge: 12,
      regularPrayerDate: new Date(2020, 0, 1),
      monthlyHayzDays: 0,
      totalNifasDays: 0,
      vitrEnabled: true,
    });

    expect(result.vitir).toBeDefined();
  });
});
