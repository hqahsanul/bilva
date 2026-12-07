import mongoose from "mongoose";
import { FeaturePricingModel } from "./lib/models/feature-pricing.model.js";

async function run() {
  await mongoose.connect("mongodb://localhost:27019/bilwa");
  console.log("Connected to MongoDB");

  const exists = await FeaturePricingModel.findOne({ featureKey: "enterprise" });
  if (!exists) {
    await FeaturePricingModel.create({
      featureKey: "enterprise",
      name: "Enterprise",
      description: "Advanced capabilities for large organizations and professional event organizers.",
      monthlyUSD: 99,
      trialDays: 14,
      popular: true,
      ctaText: "Start Enterprise Trial",
    });
    console.log("Enterprise pricing seeded");
  } else {
    console.log("Enterprise pricing already exists");
  }

  await mongoose.disconnect();
}

run().catch(console.error);
