import { prisma } from "../utils/prisma.js";
import type { ClimateProfile } from "../types/weather.js";

const weatherSelect = {
  id: true,
  latitude: true,
  longitude: true,
  bestSeason: true,
  climateProfile: true,
} as const;

export const findTrekWeatherBySlug = async (slug: string) =>
  prisma.masterTrek.findUnique({
    where: { slug, status: "ACTIVE" },
    select: weatherSelect,
  });

export const findTrekForClimateRecompute = async (id: string) =>
  prisma.masterTrek.findUnique({
    where: { id },
    select: {
      id: true,
      latitude: true,
      longitude: true,
      bestSeason: true,
    },
  });

export const saveClimateProfile = async (
  id: string,
  profile: ClimateProfile,
) =>
  prisma.masterTrek.update({
    where: { id },
    data: { climateProfile: profile as never },
    select: { id: true, climateProfile: true },
  });

export const findActiveTreksWithCoordinates = async () =>
  prisma.masterTrek.findMany({
    where: {
      status: "ACTIVE",
      latitude: { not: null },
      longitude: { not: null },
    },
    select: { id: true, name: true },
  });
