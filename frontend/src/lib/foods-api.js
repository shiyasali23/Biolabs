import { BACKEND_API_URL, failure, request } from "./http.js";
import { cacheManager } from "@/utils/cache-wroker";


export const getFoodNutrients = async () => {
  const result = await request(`${BACKEND_API_URL}/food_nutrients`);
  if (!result.ok) { console.error("Error fetching food nutrients:", failure(result)); return null; }
  return result.body?.response || null;
};

// The id the food detection model is saved under in the backend.
const FOOD_MODEL_ID = "qrtdh67fhtyrhd";

export const detectFood = async (file) => {
  try {
    // Loaded with the first photo so pages do not carry the scanner code.
    const { findFoods } = await import("./food-detector");
    const detectedFoods = await findFoods(file);
    if (!detectedFoods.length) return { detectedFoods: null, message: "No Food Detected. Try New" };
    registerPrediction(detectedFoods);
    return { detectedFoods, message: null };
  } catch (error) {
    console.error("Error detecting food:", error.message);
    return { detectedFoods: null, message: "Something went wrong" };
  }
};

// Saves the names that were found (never the photo). The result on screen does not wait for it.
const registerPrediction = async (prediction) => {
  const result = await request(`${BACKEND_API_URL}/register_prediction`, { method: "POST", json: { data: { token: cacheManager.get("token"), prediction, model_id: FOOD_MODEL_ID } } });
  if (!result.ok) console.error("Error saving food detection:", failure(result));
};
