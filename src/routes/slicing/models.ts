export interface SlicingSettings {
  printer?: string;
  preset?: string;
  // Single legacy filament name (kept for backwards-compat with clients that
  // pre-date multi-color support).
  filament?: string;
  // Multi-color: comma- or semicolon-separated filament names. Equivalent to
  // sending multiple `filamentProfile` parts; the body form is for clients
  // that pick by-name on disk rather than uploading content.
  filaments?: string;
  bedType?: string;
  plate?: string;
  multicolorOnePlate?: boolean;
  arrange?: boolean;
  orient?: boolean;
  exportType?: "gcode" | "3mf";
  // Optional caller-provided id used to publish live progress to the
  // ProgressStore. The same id is read back via `GET /slice/progress/:id`
  // so a polling client can show "Generating G-code (75%)" while the
  // sync /slice POST is still in flight.
  requestId?: string;
  // Bundle selectors: when `bundle` is set, the slicing service materializes
  // the per-category JSONs from DATA_PATH/bundles/<id>/{printer,process,
  // filament}/<name>.json instead of from the flat presets/filaments/printers
  // dirs that `printer` / `preset` / `filament` consult. The bundle's delta
  // files still flow through the inherits-resolver before invoking the CLI,
  // same as any uploaded or disk-loaded profile. printerName/processName/
  // filamentName refer to preset names within the bundle (with or without the
  // BambuStudio "# " user-clone prefix); filamentNames is comma/semicolon-
  // separated for multi-color jobs.
  bundle?: string;
  printerName?: string;
  processName?: string;
  filamentName?: string;
  filamentNames?: string;
  // Dual-nozzle printers (H2D, X2D): which extruder each filament prints
  // from, one 1-based extruder id per filament in plate order, comma- or
  // semicolon-separated, e.g. "1,2". The CLI honours `filament_map` only
  // from its own `--filament-map` flag; the same value inside the process
  // config or the 3MF is echoed into the output and ignored. When this is
  // absent the CLI arguments are exactly what they were without it.
  filamentMap?: string;
  // Printers sold with Standard and High Flow nozzles (everything from P1P up;
  // not the A-series): the flow of the fitted nozzle, one per extruder in
  // extruder order, comma- or semicolon-separated, e.g. "High Flow" or
  // "High Flow,Standard". Sliced with --load-settings, the CLI sets every
  // extruder to Standard unless `--nozzle-volume-type` says otherwise, so a
  // High Flow printer warned "nozzle setting does not match the slicing
  // file" (bambuddy#3136). When this is absent the CLI arguments are exactly
  // what they were without it.
  nozzleVolumeType?: string;
  // Rack printers (H3C, bambuddy#3987), BambuStudio only: the hotends per
  // extruder ("9"), one type per hotend ("Standard,...,TPU285,Standard") and
  // optionally one diameter per hotend, comma- or semicolon-separated. With
  // them the CLI puts each filament on a hotend of the type it needs; without
  // them it slices for one Standard hotend. Without nozzleVolumeType the
  // extruder's flow comes from the rack: "Hybrid" when its hotends differ, as
  // Bambu Studio writes it.
  extruderNozzleCount?: string;
  extruderNozzleVolumeType?: string;
  extruderNozzleDiameter?: string;
  // Bambu Studio color mixing (bambuddy#3919): renumber the project's filament
  // slots with the CLI's own remap (`--old-to-new-filament-map`), e.g. to add a
  // physical filament before the mixed ones, which Studio keeps after every
  // physical slot. JSON of `FilamentRemap` (slicing.service.ts). The uploaded
  // filament profiles are the new physical slots; the mixes get none.
  filamentRemap?: string;
  // Export the 3MF without slicing it (only with exportType "3mf"): the
  // project as the CLI loaded it, e.g. after a filament remap.
  noSlice?: boolean | string;
}

export interface SliceResult {
  gcodes: string[];
  workdir: string;
}

export interface SliceMetaData {
  printTime: number; //print time in seconds
  filamentUsedG: number; // filament used in grams
  filamentUsedMm: number; // total length of filament used in millimeters
}

export type Category = "printers" | "presets" | "filaments";

export interface UploadedProfiles {
  printer?: Buffer;
  preset?: Buffer;
  // Multi-color: one Buffer per filament slot, in plate order. Empty / single
  // entries handled identically by the slicing service so legacy single-color
  // clients continue to work without changes.
  filaments?: Buffer[];
}
