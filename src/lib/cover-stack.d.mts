import type { Issue } from "../data/types";

export type CoverObjectPosition = "0% 100%" | "100% 100%";

export type CoverBackSheet = {
  src: string;
  objectPosition: CoverObjectPosition;
};

export type CoverBackSheets = {
  b1: CoverBackSheet | null;
  b2: CoverBackSheet | null;
};

export function selectBackSheets(
  issue: Issue,
  sliverIsQuiet: (src: string, objectPosition: CoverObjectPosition) => boolean,
): CoverBackSheets;

export function sliverIsQuiet(src: string, objectPosition: CoverObjectPosition): boolean;
