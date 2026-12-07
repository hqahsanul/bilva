import { Router } from "express";
import { FeaturePricingModel } from "../lib/models/feature-pricing.model.js";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const pricing = await FeaturePricingModel.find().lean();
    console.log(pricing)
    res.json({ success: true, data: pricing });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export const pricingRouter = router;
