import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema;

const EducationPinSchema = new mongoose.Schema(
	{
		type: { type: ObjectId, ref: "EducationPlan" },
		boughtBy: { type: ObjectId, ref: "User" },
		pin: { type: String, required: true },
		isBought: { type: Boolean, default: false },
	},
	{ timestamps: true }
);

export default mongoose.model("EducationPin", EducationPinSchema);
