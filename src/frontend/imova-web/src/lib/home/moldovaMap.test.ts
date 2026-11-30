import { describe, expect, it } from "vitest";
import type { ListingPlace } from "@/types/listing";
import { insideMoldova, MAP_ASPECT_RATIO, mapPlaces, placeSearch, project } from "./moldovaMap";

const CHISINAU = { lat: 47.0105, lng: 28.8638 };

describe("project", () => {
  it("places Moldova's towns where they are on a map", () => {
    const chisinau = project(CHISINAU.lng, CHISINAU.lat);
    const balti = project(27.93, 47.76);
    const cahul = project(28.19, 45.9);
    // Bălți is north-west of Chișinău, Cahul far south (only the Giurgiulești tip is further).
    expect(balti.x).toBeLessThan(chisinau.x);
    expect(balti.y).toBeLessThan(chisinau.y);
    expect(cahul.y).toBeGreaterThan(0.8);
    for (const p of [chisinau, balti, cahul]) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(1);
    }
  });

  it("keeps the country taller than wide", () => {
    expect(MAP_ASPECT_RATIO).toBeGreaterThan(0.6);
    expect(MAP_ASPECT_RATIO).toBeLessThan(0.9);
  });
});

describe("insideMoldova", () => {
  it("knows the towns are inside and the neighbours aren't", () => {
    expect(insideMoldova(project(CHISINAU.lng, CHISINAU.lat))).toBe(true);
    expect(insideMoldova(project(27.93, 47.76))).toBe(true);
    expect(insideMoldova(project(27.59, 47.16))).toBe(false); // Iași, Romania
    expect(insideMoldova(project(30.72, 46.48))).toBe(false); // Odesa, Ukraine
  });
});

const place = (over: Partial<ListingPlace>): ListingPlace => ({
  kind: "localitate",
  id: "id",
  raionId: "r",
  nameRo: "Orhei",
  nameRu: "Орхей",
  count: 1,
  latitude: null,
  longitude: null,
  ...over,
});

describe("mapPlaces", () => {
  it("names, places and weighs each place, busiest first", () => {
    const places = mapPlaces(
      [
        place({ kind: "localitate", id: "or", raionId: "r-or", nameRo: "Orhei", count: 1, latitude: 47.38, longitude: 28.82 }),
        place({ kind: "raion", id: "ch", raionId: "ch", nameRo: "Chișinău", nameRu: "Кишинэу", count: 4, latitude: CHISINAU.lat, longitude: CHISINAU.lng }),
      ],
      "ro",
    );

    expect(places.map((p) => [p.key, p.name, p.count])).toEqual([
      ["raion:ch", "Chișinău", 4],
      ["localitate:or", "Orhei", 1],
    ]);
    const chisinau = project(CHISINAU.lng, CHISINAU.lat);
    expect(places[0].position?.x).toBeCloseTo(chisinau.x, 10);
    expect(places[0].weight).toBe(1);
    expect(places[1].weight).toBeCloseTo(0.5);
  });

  it("uses the Russian name on the Russian site, trimmed, and Romanian otherwise", () => {
    const listed = [place({ nameRo: "Centru", nameRu: "Чентру " })];
    expect(mapPlaces(listed, "ru")[0].name).toBe("Чентру");
    expect(mapPlaces(listed, "en")[0].name).toBe("Centru");
    expect(mapPlaces([place({ nameRu: null })], "ru")[0].name).toBe("Orhei");
  });

  it("keeps a place without coordinates in the list, without a dot", () => {
    expect(mapPlaces([place({})], "ro")[0].position).toBeNull();
  });

  it("orders equal counts by name", () => {
    const names = mapPlaces([place({ id: "b", nameRo: "Soroca" }), place({ id: "a", nameRo: "Bălți" })], "ro").map((p) => p.name);
    expect(names).toEqual(["Bălți", "Soroca"]);
  });

  it("is empty without places", () => {
    expect(mapPlaces([], "ro")).toEqual([]);
  });
});

describe("placeSearch", () => {
  it("opens a municipality by its raion and a town by its locality", () => {
    expect(placeSearch({ kind: "raion", id: "ch", raionId: "ch" })).toEqual({ raionId: ["ch"] });
    expect(placeSearch({ kind: "localitate", id: "or", raionId: "r-or" })).toEqual({ raionId: ["r-or"], localitateId: ["or"] });
  });
});
