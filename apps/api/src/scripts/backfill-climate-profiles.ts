import "dotenv/config";
import {
  findActiveTreksWithCoordinates,
} from "../repositories/weather.repository.js";
import { recomputeClimateProfileService } from "../services/weather.service.js";

const main = async () => {
  const treks = await findActiveTreksWithCoordinates();

  if (!treks.length) {
    console.log("No active treks with coordinates to backfill");
    return;
  }

  for (const trek of treks) {
    try {
      await recomputeClimateProfileService(trek.id);
      console.log(`Climate profile updated for ${trek.name}`);
    } catch (error) {
      process.exitCode = 1;
      console.error(`Climate profile failed for ${trek.name}`, error);
    }
  }
};

await main();
