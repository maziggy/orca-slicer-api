import { describe, expect, it } from "vitest";
import {
  buildSliceArgs,
  parseNozzleRack,
  parseNozzleVolumeType,
  rackNozzleVolumeTypes,
} from "../../src/routes/slicing/slicing.service";
import { AppError } from "../../src/middleware/error";

// bambuddy#3987: an H3C is one extruder with nine hotends, one of them for
// TPU 2.85mm. Without the rack the CLI slices for one Standard hotend, puts
// the TPU on it, and the printer refuses the file (0500-80D0).

const base = {
  printerPath: "/w/input/printer.json",
  presetPath: "/w/input/preset.json",
  filamentPaths: ["/w/input/filament_1.json"],
  outputDir: "/w/output",
  inPath: "/w/input/model.3mf",
};
const settings = { exportType: "3mf" as const };

const H3C_TYPES = "Standard,Standard,Standard,Standard,Standard,Standard,Standard,TPU285,Standard";
const H3C_DIAMETERS = "0.4,0.4,0.4,0.4,0.4,0.4,0.4,0.4,0.2";

describe("parseNozzleRack", () => {
  it("returns undefined without a rack", () => {
    expect(parseNozzleRack({}, "bambu")).toBeUndefined();
    expect(parseNozzleRack({ extruderNozzleCount: " , " }, "bambu")).toBeUndefined();
  });

  it("takes the hotends of an H3C in the CLI's spelling", () => {
    expect(
      parseNozzleRack(
        {
          extruderNozzleCount: "9",
          extruderNozzleVolumeType: H3C_TYPES.replace("TPU285", "tpu285").replace(/,/g, ";"),
          extruderNozzleDiameter: H3C_DIAMETERS,
        },
        "bambu",
      ),
    ).toEqual({
      counts: [9],
      volumeTypes: H3C_TYPES.split(","),
      diameters: H3C_DIAMETERS.split(","),
    });
  });

  it("leaves the diameters out when none are given", () => {
    const rack = parseNozzleRack(
      { extruderNozzleCount: "2", extruderNozzleVolumeType: "High Flow,TPU High Flow" },
      "bambu",
    );
    expect(rack).toEqual({ counts: [2], volumeTypes: ["High Flow", "TPU High Flow"], diameters: undefined });
  });

  it.each([
    ["a type the CLI does not know", { extruderNozzleCount: "2", extruderNozzleVolumeType: "Standard,HT01" }],
    ["fewer types than hotends", { extruderNozzleCount: "9", extruderNozzleVolumeType: "Standard,TPU285" }],
    ["types without a count", { extruderNozzleVolumeType: "Standard" }],
    ["a count that is not a whole number", { extruderNozzleCount: "1.5", extruderNozzleVolumeType: "Standard" }],
    [
      "fewer diameters than hotends",
      { extruderNozzleCount: "2", extruderNozzleVolumeType: "Standard,Standard", extruderNozzleDiameter: "0.4" },
    ],
    [
      "a diameter that is not a number",
      { extruderNozzleCount: "1", extruderNozzleVolumeType: "Standard", extruderNozzleDiameter: "0.4mm" },
    ],
  ])("refuses %s", (_label, bad) => {
    expect(() => parseNozzleRack(bad, "bambu")).toThrow(AppError);
  });

  it("refuses a rack on the OrcaSlicer image", () => {
    expect(() =>
      parseNozzleRack({ extruderNozzleCount: "1", extruderNozzleVolumeType: "Standard" }, "orca"),
    ).toThrow(AppError);
  });
});

describe("buildSliceArgs with a nozzle rack", () => {
  it("passes the rack with commas, which the CLI needs for enum lists", () => {
    const args = buildSliceArgs({
      ...base,
      settings,
      nozzleRack: { counts: [9], volumeTypes: H3C_TYPES.split(","), diameters: H3C_DIAMETERS.split(",") },
    });
    const value = (flag: string) => args[args.indexOf(flag) + 1];
    expect(value("--extruder-nozzle-count")).toBe("9");
    expect(value("--extruder-nozzle-volume-type")).toBe(H3C_TYPES);
    expect(value("--extruder-nozzle-diameter")).toBe(H3C_DIAMETERS);
    expect(args.at(-1)).toBe(base.inPath);
  });

  it("passes no diameters when the rack has none", () => {
    const args = buildSliceArgs({
      ...base,
      settings,
      nozzleRack: { counts: [1], volumeTypes: ["Standard"] },
    });
    expect(args).toContain("--extruder-nozzle-volume-type");
    expect(args).not.toContain("--extruder-nozzle-diameter");
  });

  it("adds nothing without a rack", () => {
    const args = buildSliceArgs({ ...base, settings });
    expect(args.some((a) => a.startsWith("--extruder-nozzle"))).toBe(false);
  });
});

describe("the nozzle volume type of a rack", () => {
  const H3C = { counts: [9], volumeTypes: H3C_TYPES.split(","), diameters: H3C_DIAMETERS.split(",") };

  it("is Hybrid for hotends of different types, as Bambu Studio writes it", () => {
    expect(rackNozzleVolumeTypes(H3C)).toEqual(["Hybrid"]);
  });

  it("is the hotends' own type when they all have it", () => {
    expect(rackNozzleVolumeTypes({ counts: [3], volumeTypes: ["High Flow", "High Flow", "High Flow"] })).toEqual([
      "High Flow",
    ]);
  });

  it("is passed with the rack when the caller gives none", () => {
    const args = buildSliceArgs({ ...base, settings, nozzleRack: H3C });
    expect(args[args.indexOf("--nozzle-volume-type") + 1]).toBe("Hybrid");
  });

  it("is the caller's when given", () => {
    const args = buildSliceArgs({ ...base, settings, nozzleRack: H3C, nozzleVolumeType: ["Standard"] });
    expect(args.filter((a) => a === "--nozzle-volume-type")).toHaveLength(1);
    expect(args[args.indexOf("--nozzle-volume-type") + 1]).toBe("Standard");
  });

  it("stays a refusal as a caller's own value, which an older sidecar never knew", () => {
    expect(() => parseNozzleVolumeType({ nozzleVolumeType: "Hybrid" })).toThrow(AppError);
  });
});
